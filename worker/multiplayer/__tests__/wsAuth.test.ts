import { describe, expect, it } from 'vitest';
import { parseClientWsMessage } from '../../../src/multiplayer/protocol';
import { createAuthoritativeRoom, joinAuthoritativeRoom } from '../roomEngine';
import {
  WS_AUTH_WINDOW_MS,
  buildWsUpgradeUrl,
  evaluatePreAuthMessage,
  validateWsUpgradeRequest,
} from '../../durable-objects/wsSession';

describe('SEC-001: TLS WebSocket AUTH-frame authentication', () => {
  it('omits tokens from WebSocket upgrade URLs and rejects query-param tokens', () => {
    const wsUrl = buildWsUpgradeUrl('wss://staging.example.workers.dev', 'ABC123');
    expect(wsUrl).toBe('wss://staging.example.workers.dev/ws/rooms/ABC123');
    expect(wsUrl).not.toContain('token=');

    const room = createAuthoritativeRoom({
      roomCode: 'ABC123',
      hostName: 'Arwind',
      hostToken: 'host-secret-uuid-1234',
    });

    const queryReq = new Request(
      'https://staging.example.workers.dev/ws/rooms/ABC123?token=host-secret-uuid-1234',
      { headers: { Upgrade: 'websocket' } }
    );
    const rejected = validateWsUpgradeRequest(queryReq, room, 1000);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) {
      expect(rejected.status).toBe(400);
    }

    const cleanReq = new Request('https://staging.example.workers.dev/ws/rooms/ABC123', {
      headers: { Upgrade: 'websocket' },
    });
    const accepted = validateWsUpgradeRequest(cleanReq, room, 1000);
    expect(accepted.ok).toBe(true);
    if (accepted.ok) {
      expect(accepted.initialAttachment.authenticated).toBe(false);
      expect(accepted.initialAttachment.seat).toBeNull();
      expect(accepted.initialAttachment.authDeadlineAt).toBe(1000 + WS_AUTH_WINDOW_MS);
    }
  });

  it('rejects unauthenticated commands, expired auth windows, and invalid tokens before authenticating valid seats', () => {
    let room = createAuthoritativeRoom({
      roomCode: 'HCL777',
      hostName: 'HostOne',
      hostToken: 'host-valid-token-123',
      now: 1000,
    });
    const joined = joinAuthoritativeRoom(room, 'GuestTwo', 'guest-valid-token-456', 1100);
    if (!joined.ok) throw new Error('join failed');
    room = joined.room;

    const cleanReq = new Request('https://staging.example.workers.dev/ws/rooms/HCL777', {
      headers: { Upgrade: 'websocket' },
    });
    const up = validateWsUpgradeRequest(cleanReq, room, 2000);
    if (!up.ok) throw new Error('upgrade failed');

    // Non-AUTH command before authentication
    const readyMsg = parseClientWsMessage(JSON.stringify({ type: 'PLAYER_READY', ready: true }));
    const unauthRes = evaluatePreAuthMessage(up.initialAttachment, readyMsg, room, 2100);
    expect(unauthRes.outcome).toBe('REJECT');
    if (unauthRes.outcome === 'REJECT') {
      expect(unauthRes.closeCode).toBe(4001);
      expect(unauthRes.error.code).toBe('UNAUTHORIZED');
    }

    // Expired AUTH window
    const validHostAuth = parseClientWsMessage(
      JSON.stringify({ type: 'AUTH', token: 'host-valid-token-123' })
    );
    const expiredRes = evaluatePreAuthMessage(
      up.initialAttachment,
      validHostAuth,
      room,
      2000 + WS_AUTH_WINDOW_MS + 50
    );
    expect(expiredRes.outcome).toBe('REJECT');
    if (expiredRes.outcome === 'REJECT') {
      expect(expiredRes.closeCode).toBe(4001);
      expect(expiredRes.error.code).toBe('AUTH_TIMEOUT');
    }

    // Invalid token
    const badAuth = parseClientWsMessage(JSON.stringify({ type: 'AUTH', token: 'wrong-token-999' }));
    const badRes = evaluatePreAuthMessage(up.initialAttachment, badAuth, room, 2200);
    expect(badRes.outcome).toBe('REJECT');
    if (badRes.outcome === 'REJECT') {
      expect(badRes.closeCode).toBe(4003);
      expect(badRes.error.code).toBe('UNAUTHORIZED');
    }

    // Valid host AUTH binds HOST seat
    const hostOk = evaluatePreAuthMessage(up.initialAttachment, validHostAuth, room, 2300);
    expect(hostOk.outcome).toBe('AUTHENTICATED');
    if (hostOk.outcome === 'AUTHENTICATED') {
      expect(hostOk.seat).toBe('HOST');
      expect(hostOk.attachment.authenticated).toBe(true);
    }

    // Valid guest AUTH (reconnect) binds GUEST seat
    const validGuestAuth = parseClientWsMessage(
      JSON.stringify({ type: 'AUTH', token: 'guest-valid-token-456' })
    );
    const guestOk = evaluatePreAuthMessage(up.initialAttachment, validGuestAuth, room, 2400);
    expect(guestOk.outcome).toBe('AUTHENTICATED');
    if (guestOk.outcome === 'AUTHENTICATED') {
      expect(guestOk.seat).toBe('GUEST');
      expect(guestOk.attachment.authenticated).toBe(true);
    }
  });
});
