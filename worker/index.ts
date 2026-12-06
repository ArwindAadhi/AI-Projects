import type { MatchRulesConfig } from '../src/types';
import { sanitizeDisplayName } from '../src/utils/sanitize';
import { MatchRoomDO } from './durable-objects/MatchRoomDO';

export { MatchRoomDO };

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const DEFAULT_ALLOWED_ORIGINS = new Set<string>([
  'https://hand-cricket-live.hand-cricket-live.workers.dev',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

export function resolveAllowedCorsOrigin(
  requestOrigin: string | null,
  extraOriginsCsv?: string,
  selfOrigin?: string
): string | null {
  if (!requestOrigin) return null;
  const normalized = requestOrigin.trim().replace(/\/+$/, '');
  if (selfOrigin && normalized === selfOrigin.replace(/\/+$/, '')) {
    return normalized;
  }
  if (DEFAULT_ALLOWED_ORIGINS.has(normalized)) {
    return normalized;
  }
  if (extraOriginsCsv) {
    const extras = extraOriginsCsv
      .split(',')
      .map((s) => s.trim().replace(/\/+$/, ''))
      .filter(Boolean);
    if (extras.includes(normalized)) {
      return normalized;
    }
  }
  return null;
}

function applyCorsHeaders(
  response: Response,
  allowedOrigin: string | null
): Response {
  if (!allowedOrigin) return response;
  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', allowedOrigin);
  headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type');
  headers.set('Access-Control-Max-Age', '86400');
  headers.set('Vary', 'Origin');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function generateRoomCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += ROOM_CODE_CHARS[bytes[i] % ROOM_CODE_CHARS.length];
  }
  return code;
}

function normalizeRoomCode(raw: string): string | null {
  const clean = raw.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,8}$/.test(clean)) return null;
  return clean;
}

// Per-isolate lightweight rate limiter for room creation/joining
const ipRateLimits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string, limit = 25, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = ipRateLimits.get(ip);
  if (!entry || now > entry.resetAt) {
    ipRateLimits.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const clientIp = request.headers.get('CF-Connecting-IP') ?? 'local';
    const requestOrigin = request.headers.get('Origin');
    const envWithOrigins = env as Env & { ALLOWED_ORIGINS?: string };
    const allowedOrigin = resolveAllowedCorsOrigin(
      requestOrigin,
      envWithOrigins.ALLOWED_ORIGINS,
      url.origin
    );

    if (url.pathname.startsWith('/api/') && request.method === 'OPTIONS') {
      if (requestOrigin && !allowedOrigin) {
        return new Response('Forbidden origin', { status: 403 });
      }
      return applyCorsHeaders(new Response(null, { status: 204 }), allowedOrigin);
    }

    if (url.pathname === '/api/health') {
      return applyCorsHeaders(
        Response.json({
          ok: true,
          service: 'hand-cricket-live',
          timestamp: Date.now(),
        }),
        allowedOrigin
      );
    }

    // Create private multiplayer room
    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      if (!checkRateLimit(clientIp, 20, 60_000)) {
        return applyCorsHeaders(
          Response.json(
            { error: 'RATE_LIMITED', message: 'Too many room requests. Try again shortly.' },
            { status: 429 }
          ),
          allowedOrigin
        );
      }

      let body: { displayName?: string; config?: Partial<MatchRulesConfig> } = {};
      try {
        body = (await request.json()) as typeof body;
      } catch {
        return applyCorsHeaders(
          Response.json(
            { error: 'INVALID_BODY', message: 'Invalid JSON request body.' },
            { status: 400 }
          ),
          allowedOrigin
        );
      }

      const hostName = sanitizeDisplayName(body.displayName, 'Host', 24);

      for (let attempt = 0; attempt < 3; attempt += 1) {
        const roomCode = generateRoomCode();
        const stub = env.MATCH_ROOMS.getByName(roomCode);
        const created = await stub.createRoom({
          roomCode,
          hostName,
          config: body.config,
        });
        if (created.ok) {
          return applyCorsHeaders(
            Response.json(
              {
                roomCode: created.roomCode,
                playerToken: created.playerToken,
                wsPath: `/ws/rooms/${created.roomCode}`,
              },
              { status: 201 }
            ),
            allowedOrigin
          );
        }
      }

      return applyCorsHeaders(
        Response.json(
          { error: 'ROOM_CREATE_FAILED', message: 'Could not allocate unique room code.' },
          { status: 503 }
        ),
        allowedOrigin
      );
    }

    // Inspect room before joining
    const roomInfoMatch = url.pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{4,8})$/);
    if (roomInfoMatch && request.method === 'GET') {
      const code = normalizeRoomCode(roomInfoMatch[1]);
      if (!code) {
        return applyCorsHeaders(
          Response.json({ error: 'INVALID_CODE', message: 'Invalid room code.' }, { status: 400 }),
          allowedOrigin
        );
      }
      const stub = env.MATCH_ROOMS.getByName(code);
      const summary = await stub.getRoomSummary();
      if (!summary.exists) {
        return applyCorsHeaders(
          Response.json({ error: 'ROOM_NOT_FOUND', message: 'Room not found or expired.' }, { status: 404 }),
          allowedOrigin
        );
      }
      return applyCorsHeaders(Response.json(summary), allowedOrigin);
    }

    // Join existing room
    const joinMatch = url.pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{4,8})\/join$/);
    if (joinMatch && request.method === 'POST') {
      if (!checkRateLimit(clientIp, 30, 60_000)) {
        return applyCorsHeaders(
          Response.json(
            { error: 'RATE_LIMITED', message: 'Too many join attempts.' },
            { status: 429 }
          ),
          allowedOrigin
        );
      }

      const code = normalizeRoomCode(joinMatch[1]);
      if (!code) {
        return applyCorsHeaders(
          Response.json({ error: 'INVALID_CODE', message: 'Invalid room code.' }, { status: 400 }),
          allowedOrigin
        );
      }

      let body: { displayName?: string } = {};
      try {
        body = (await request.json()) as typeof body;
      } catch {
        body = {};
      }

      const stub = env.MATCH_ROOMS.getByName(code);
      const joined = await stub.joinRoom({
        guestName: sanitizeDisplayName(body.displayName, 'Guest', 24),
      });
      if (!joined.ok) {
        const status = joined.code === 'ROOM_NOT_FOUND' || joined.code === 'ROOM_EXPIRED' ? 404 : 409;
        return applyCorsHeaders(
          Response.json({ error: joined.code, message: joined.message }, { status }),
          allowedOrigin
        );
      }

      return applyCorsHeaders(
        Response.json({
          roomCode: joined.roomCode,
          playerToken: joined.playerToken,
          config: joined.config,
          wsPath: `/ws/rooms/${joined.roomCode}`,
        }),
        allowedOrigin
      );
    }

    // WebSocket room upgrade
    const wsMatch = url.pathname.match(/^\/ws\/rooms\/([A-Za-z0-9]{4,8})$/);
    if (wsMatch) {
      if (requestOrigin && !allowedOrigin) {
        return new Response('Forbidden origin', { status: 403 });
      }
      const code = normalizeRoomCode(wsMatch[1]);
      if (!code) {
        return new Response('Invalid room code', { status: 400 });
      }
      const stub = env.MATCH_ROOMS.getByName(code);
      return stub.fetch(request);
    }

    // Static assets + SPA fallback
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
