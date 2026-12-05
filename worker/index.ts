import type { MatchRulesConfig } from '../src/types';
import { MatchRoomDO } from './durable-objects/MatchRoomDO';

export { MatchRoomDO };

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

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

    if (url.pathname === '/api/health') {
      return Response.json({
        ok: true,
        service: 'hand-cricket-live',
        timestamp: Date.now(),
      });
    }

    // Create private multiplayer room
    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      if (!checkRateLimit(clientIp, 20, 60_000)) {
        return Response.json(
          { error: 'RATE_LIMITED', message: 'Too many room requests. Try again shortly.' },
          { status: 429 }
        );
      }

      let body: { displayName?: string; config?: Partial<MatchRulesConfig> } = {};
      try {
        body = (await request.json()) as typeof body;
      } catch {
        return Response.json(
          { error: 'INVALID_BODY', message: 'Invalid JSON request body.' },
          { status: 400 }
        );
      }

      const hostName = typeof body.displayName === 'string' ? body.displayName : 'Host';

      for (let attempt = 0; attempt < 3; attempt += 1) {
        const roomCode = generateRoomCode();
        const stub = env.MATCH_ROOMS.getByName(roomCode);
        const created = await stub.createRoom({
          roomCode,
          hostName,
          config: body.config,
        });
        if (created.ok) {
          return Response.json(
            {
              roomCode: created.roomCode,
              playerToken: created.playerToken,
              wsPath: `/ws/rooms/${created.roomCode}`,
            },
            { status: 201 }
          );
        }
      }

      return Response.json(
        { error: 'ROOM_CREATE_FAILED', message: 'Could not allocate unique room code.' },
        { status: 503 }
      );
    }

    // Inspect room before joining
    const roomInfoMatch = url.pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{4,8})$/);
    if (roomInfoMatch && request.method === 'GET') {
      const code = normalizeRoomCode(roomInfoMatch[1]);
      if (!code) {
        return Response.json({ error: 'INVALID_CODE', message: 'Invalid room code.' }, { status: 400 });
      }
      const stub = env.MATCH_ROOMS.getByName(code);
      const summary = await stub.getRoomSummary();
      if (!summary.exists) {
        return Response.json({ error: 'ROOM_NOT_FOUND', message: 'Room not found or expired.' }, { status: 404 });
      }
      return Response.json(summary);
    }

    // Join existing room
    const joinMatch = url.pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{4,8})\/join$/);
    if (joinMatch && request.method === 'POST') {
      if (!checkRateLimit(clientIp, 30, 60_000)) {
        return Response.json(
          { error: 'RATE_LIMITED', message: 'Too many join attempts.' },
          { status: 429 }
        );
      }

      const code = normalizeRoomCode(joinMatch[1]);
      if (!code) {
        return Response.json({ error: 'INVALID_CODE', message: 'Invalid room code.' }, { status: 400 });
      }

      let body: { displayName?: string } = {};
      try {
        body = (await request.json()) as typeof body;
      } catch {
        body = {};
      }

      const stub = env.MATCH_ROOMS.getByName(code);
      const joined = await stub.joinRoom({
        guestName: typeof body.displayName === 'string' ? body.displayName : 'Guest',
      });
      if (!joined.ok) {
        const status = joined.code === 'ROOM_NOT_FOUND' || joined.code === 'ROOM_EXPIRED' ? 404 : 409;
        return Response.json({ error: joined.code, message: joined.message }, { status });
      }

      return Response.json({
        roomCode: joined.roomCode,
        playerToken: joined.playerToken,
        config: joined.config,
        wsPath: `/ws/rooms/${joined.roomCode}`,
      });
    }

    // WebSocket room upgrade
    const wsMatch = url.pathname.match(/^\/ws\/rooms\/([A-Za-z0-9]{4,8})$/);
    if (wsMatch) {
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
