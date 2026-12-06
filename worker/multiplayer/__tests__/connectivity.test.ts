import { describe, expect, it, vi } from 'vitest';

vi.mock('../../durable-objects/MatchRoomDO', () => ({
  MatchRoomDO: class {},
}));

import worker, { resolveAllowedCorsOrigin } from '../../index';
import { DEFAULT_NATIVE_API_BASE, resolveMultiplayerEndpoints } from '../../../src/multiplayer/endpoints';
import { sanitizeDisplayName } from '../../../src/utils/sanitize';
import { createAuthoritativeRoom, joinAuthoritativeRoom } from '../roomEngine';

function createMockEnv() {
  let lastCreatedHostName = '';
  const stub = {
    createRoom: async (params: { roomCode: string; hostName: string }) => {
      lastCreatedHostName = params.hostName;
      return {
        ok: true,
        roomCode: params.roomCode,
        playerToken: 'tok-host',
      };
    },
    getRoomSummary: async () => ({ exists: false }),
    joinRoom: async () => ({ ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found' }),
    fetch: async () => new Response('ws-ok', { status: 200 }),
  };

  const env = {
    MATCH_ROOMS: {
      getByName: () => stub,
    },
    ASSETS: {
      fetch: async () => new Response('asset-ok', { status: 200 }),
    },
  } as unknown as Env;

  return {
    env,
    getLastCreatedHostName: () => lastCreatedHostName,
  };
}

describe('Phase 6: Multiplayer Connectivity, CORS & Sanitization', () => {
  it('resolves same-origin endpoints for web and explicit Cloudflare origin for Capacitor native', () => {
    const webEndpoints = resolveMultiplayerEndpoints({
      isNative: false,
      windowOrigin: 'https://hand-cricket-live.hand-cricket-live.workers.dev',
      windowProtocol: 'wss:',
      windowHost: 'hand-cricket-live.hand-cricket-live.workers.dev',
    });
    expect(webEndpoints.apiBase).toBe('');
    expect(webEndpoints.wsBase).toBe('wss://hand-cricket-live.hand-cricket-live.workers.dev');

    const androidEndpoints = resolveMultiplayerEndpoints({
      isNative: true,
      windowOrigin: 'https://localhost',
      windowProtocol: 'https:',
      windowHost: 'localhost',
    });
    expect(androidEndpoints.apiBase).toBe(DEFAULT_NATIVE_API_BASE);
    expect(androidEndpoints.wsBase).toBe('wss://hand-cricket-live.hand-cricket-live.workers.dev');
    expect(androidEndpoints.shareOrigin).toBe(DEFAULT_NATIVE_API_BASE);

    const customEndpoints = resolveMultiplayerEndpoints({
      isNative: true,
      configuredApiBase: 'https://staging.handcricket.example/',
    });
    expect(customEndpoints.apiBase).toBe('https://staging.handcricket.example');
    expect(customEndpoints.wsBase).toBe('wss://staging.handcricket.example');
  });

  it('enforces explicit CORS allowlist for Capacitor origins and blocks untrusted origins', async () => {
    const { env, getLastCreatedHostName } = createMockEnv();

    expect(resolveAllowedCorsOrigin('https://localhost')).toBe('https://localhost');
    expect(resolveAllowedCorsOrigin('https://evil.example')).toBeNull();
    expect(
      resolveAllowedCorsOrigin('https://preview.example.workers.dev', undefined, 'https://preview.example.workers.dev')
    ).toBe('https://preview.example.workers.dev');

    // Allowed preflight
    const preflightOk = await worker.fetch(
      new Request('https://hand-cricket-live.hand-cricket-live.workers.dev/api/rooms', {
        method: 'OPTIONS',
        headers: { Origin: 'https://localhost' },
      }),
      env
    );
    expect(preflightOk.status).toBe(204);
    expect(preflightOk.headers.get('Access-Control-Allow-Origin')).toBe('https://localhost');

    // Disallowed preflight
    const preflightBlocked = await worker.fetch(
      new Request('https://hand-cricket-live.hand-cricket-live.workers.dev/api/rooms', {
        method: 'OPTIONS',
        headers: { Origin: 'https://evil.example' },
      }),
      env
    );
    expect(preflightBlocked.status).toBe(403);
    expect(preflightBlocked.headers.get('Access-Control-Allow-Origin')).toBeNull();

    // POST /api/rooms sanitizes display name & includes CORS header
    const createRes = await worker.fetch(
      new Request('https://hand-cricket-live.hand-cricket-live.workers.dev/api/rooms', {
        method: 'POST',
        headers: {
          Origin: 'https://localhost',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ displayName: '  Arwind\u0007\u202EPro  ', config: {} }),
      }),
      env
    );
    expect(createRes.status).toBe(201);
    expect(createRes.headers.get('Access-Control-Allow-Origin')).toBe('https://localhost');
    expect(getLastCreatedHostName()).toBe('ArwindPro');

    // WebSocket origin guard
    const wsBlocked = await worker.fetch(
      new Request('https://hand-cricket-live.hand-cricket-live.workers.dev/ws/rooms/ABCD23', {
        headers: { Origin: 'https://evil.example', Upgrade: 'websocket' },
      }),
      env
    );
    expect(wsBlocked.status).toBe(403);

    const wsAllowed = await worker.fetch(
      new Request('https://hand-cricket-live.hand-cricket-live.workers.dev/ws/rooms/ABCD23', {
        headers: { Origin: 'https://localhost', Upgrade: 'websocket' },
      }),
      env
    );
    expect(wsAllowed.status).toBe(200);
  });

  it('sanitizes control and bidi characters in room player display names', () => {
    expect(sanitizeDisplayName('  \u0000\u202E  ', 'Striker')).toBe('Striker');
    expect(sanitizeDisplayName('Virat\u200F  Kohli\n18', 'Host')).toBe('Virat Kohli 18');

    const room = createAuthoritativeRoom({
      roomCode: 'HCL999',
      hostName: '\u0001Host\u202EName',
      hostToken: 't1',
    });
    expect(room.players.HOST?.displayName).toBe('HostName');

    const joined = joinAuthoritativeRoom(room, '  Guest\t\tAce ', 't2');
    expect(joined.ok).toBe(true);
    if (joined.ok) {
      expect(joined.room.players.GUEST?.displayName).toBe('Guest Ace');
    }
  });
});
