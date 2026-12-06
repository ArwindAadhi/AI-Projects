import { DurableObject } from 'cloudflare:workers';
import type { MatchRulesConfig } from '../../src/types';
import {
  ROOM_CONSTANTS,
  parseClientWsMessage,
  type RoomSeat,
  type ServerWsMessage,
} from '../../src/multiplayer/protocol';
import {
  createAuthoritativeRoom,
  expireReconnectGrace,
  joinAuthoritativeRoom,
  requestRoomRematch,
  resolveCurrentRoomBall,
  sanitizeRoomState,
  setPlayerConnection,
  setPlayerReady,
  startNextRoomBall,
  submitBallMove,
  submitTossCall,
  submitTossDecision,
  submitTossNumber,
  type AuthoritativeRoomState,
} from '../multiplayer/roomEngine';
import {
  evaluatePreAuthMessage,
  validateWsUpgradeRequest,
  type WsAttachment,
} from './wsSession';

export class MatchRoomDO extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS room_state (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          state_json TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        )
      `);
    });
  }

  private loadRoom(): AuthoritativeRoomState | null {
    const rows = this.ctx.storage.sql
      .exec<{ state_json: string }>('SELECT state_json FROM room_state WHERE id = 1')
      .toArray();
    if (rows.length === 0) return null;
    try {
      return JSON.parse(rows[0].state_json) as AuthoritativeRoomState;
    } catch {
      return null;
    }
  }

  private saveRoom(room: AuthoritativeRoomState): void {
    this.ctx.storage.sql.exec(
      `INSERT INTO room_state (id, state_json, updated_at)
       VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`,
      JSON.stringify(room),
      room.updatedAt
    );
  }

  private async scheduleNextAlarm(room: AuthoritativeRoomState): Promise<void> {
    if (room.status === 'EXPIRED') {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    if (room.status === 'PAUSED_RECONNECT' && room.reconnectGraceEndsAt) {
      await this.ctx.storage.setAlarm(room.reconnectGraceEndsAt);
      return;
    }
    if (room.status === 'IN_MATCH') {
      if (room.lifecycle === 'LOCK_WINDOW' && room.currentBall) {
        await this.ctx.storage.setAlarm(room.currentBall.lockDeadlineAt + 200);
        return;
      }
      if (room.lifecycle === 'BALL_RESULT' || room.lifecycle === 'INNINGS_BREAK') {
        const delayMs = room.lifecycle === 'INNINGS_BREAK' ? 2800 : 2100;
        await this.ctx.storage.setAlarm(Date.now() + delayMs);
        return;
      }
    }
    await this.ctx.storage.setAlarm(Date.now() + ROOM_CONSTANTS.ROOM_TTL_MS);
  }

  private sendToSeat(seat: RoomSeat, message: ServerWsMessage): void {
    const payload = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as WsAttachment | null;
      if (att?.authenticated && att.seat === seat) {
        try {
          ws.send(payload);
        } catch {
          // Ignore broken socket
        }
      }
    }
  }

  private broadcastRoomState(room: AuthoritativeRoomState): void {
    for (const seat of ['HOST', 'GUEST'] as RoomSeat[]) {
      if (room.players[seat]) {
        this.sendToSeat(seat, {
          type: 'ROOM_STATE',
          state: sanitizeRoomState(room, seat),
        });
      }
    }
  }

  private broadcastBallResolution(
    room: AuthoritativeRoomState,
    resolution: NonNullable<AuthoritativeRoomState['lastResolution']>
  ): void {
    for (const seat of ['HOST', 'GUEST'] as RoomSeat[]) {
      if (!room.players[seat]) continue;
      const sanitized = sanitizeRoomState(room, seat);
      this.sendToSeat(seat, {
        type: 'BALL_RESULT',
        resolution,
        state: sanitized,
      });
      const currentInn = sanitized.innings[sanitized.currentInningsIndex];
      if (currentInn) {
        this.sendToSeat(seat, { type: 'SCORE_UPDATE', innings: currentInn });
      }
      if (room.lifecycle === 'INNINGS_BREAK') {
        this.sendToSeat(seat, { type: 'INNINGS_END', state: sanitized });
      }
      if (room.lifecycle === 'MATCH_COMPLETE' && room.result) {
        this.sendToSeat(seat, {
          type: 'MATCH_END',
          result: room.result,
          state: sanitized,
        });
      }
    }
  }

  // === RPC methods called by Worker HTTP routes ===

  async createRoom(params: {
    roomCode: string;
    hostName: string;
    config?: Partial<MatchRulesConfig>;
  }): Promise<{ ok: true; roomCode: string; playerToken: string } | { ok: false; code: string; message: string }> {
    const existing = this.loadRoom();
    if (existing && existing.status !== 'EXPIRED' && Date.now() - existing.updatedAt < ROOM_CONSTANTS.ROOM_TTL_MS) {
      return { ok: false, code: 'ROOM_EXISTS', message: 'Room code collision, retry.' };
    }

    const hostToken = crypto.randomUUID();
    const room = createAuthoritativeRoom({
      roomCode: params.roomCode,
      hostName: params.hostName,
      hostToken,
      config: params.config,
    });
    this.saveRoom(room);
    await this.scheduleNextAlarm(room);

    return { ok: true, roomCode: room.roomCode, playerToken: hostToken };
  }

  async joinRoom(params: {
    guestName: string;
  }): Promise<
    | { ok: true; roomCode: string; playerToken: string; config: MatchRulesConfig }
    | { ok: false; code: string; message: string }
  > {
    const room = this.loadRoom();
    if (!room || room.status === 'EXPIRED') {
      return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found or expired.' };
    }

    const guestToken = crypto.randomUUID();
    const joined = joinAuthoritativeRoom(room, params.guestName, guestToken);
    if (!joined.ok) {
      return joined;
    }

    this.saveRoom(joined.room);
    this.broadcastRoomState(joined.room);
    await this.scheduleNextAlarm(joined.room);

    return {
      ok: true,
      roomCode: joined.room.roomCode,
      playerToken: guestToken,
      config: joined.room.config,
    };
  }

  async getRoomSummary(): Promise<{
    exists: boolean;
    roomCode?: string;
    status?: string;
    hasGuest?: boolean;
    config?: MatchRulesConfig;
  }> {
    const room = this.loadRoom();
    if (!room || room.status === 'EXPIRED') {
      return { exists: false };
    }
    return {
      exists: true,
      roomCode: room.roomCode,
      status: room.status,
      hasGuest: Boolean(room.players.GUEST),
      config: room.config,
    };
  }

  // === WebSocket Upgrade ===

  async fetch(request: Request): Promise<Response> {
    const room = this.loadRoom();
    const validation = validateWsUpgradeRequest(request, room);
    if (!validation.ok) {
      return new Response(validation.message, { status: validation.status });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(validation.initialAttachment satisfies WsAttachment);

    return new Response(null, { status: 101, webSocket: client });
  }

  // === Hibernatable WebSocket Message Handler ===

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') {
      ws.send(
        JSON.stringify({
          type: 'ERROR',
          code: 'INVALID_FORMAT',
          message: 'Text JSON messages required.',
        } satisfies ServerWsMessage)
      );
      return;
    }

    const att = ws.deserializeAttachment() as WsAttachment | null;
    if (!att) {
      ws.close(1008, 'Missing session attachment');
      return;
    }

    const parsed = parseClientWsMessage(message);
    const room = this.loadRoom();

    if (!att.authenticated || !att.seat) {
      const authRes = evaluatePreAuthMessage(att, parsed, room);
      if (authRes.outcome === 'REJECT') {
        try {
          ws.send(JSON.stringify(authRes.error satisfies ServerWsMessage));
        } catch {
          // Ignore closed socket
        }
        ws.close(authRes.closeCode, authRes.closeReason);
        return;
      }

      if (!room) return;
      const seat = authRes.seat;

      // Close older authenticated sockets for the same seat
      for (const existingWs of this.ctx.getWebSockets()) {
        if (existingWs === ws) continue;
        const existingAtt = existingWs.deserializeAttachment() as WsAttachment | null;
        if (existingAtt?.authenticated && existingAtt.seat === seat) {
          try {
            existingWs.close(1000, 'Replaced by new connection');
          } catch {
            // Ignore
          }
        }
      }

      ws.serializeAttachment(authRes.attachment satisfies WsAttachment);

      const wasPaused = room.status === 'PAUSED_RECONNECT';
      const updated = setPlayerConnection(room, seat, true);
      this.saveRoom(updated);
      await this.scheduleNextAlarm(updated);

      ws.send(JSON.stringify({ type: 'AUTH_OK', seat } satisfies ServerWsMessage));

      if (wasPaused && updated.status === 'IN_MATCH') {
        const otherSeat: RoomSeat = seat === 'HOST' ? 'GUEST' : 'HOST';
        this.sendToSeat(otherSeat, { type: 'PLAYER_RECONNECTED', seat });
      }

      ws.send(
        JSON.stringify({
          type: 'ROOM_STATE',
          state: sanitizeRoomState(updated, seat),
        } satisfies ServerWsMessage)
      );

      const peerSeat: RoomSeat = seat === 'HOST' ? 'GUEST' : 'HOST';
      if (updated.players[peerSeat]) {
        this.sendToSeat(peerSeat, {
          type: 'ROOM_STATE',
          state: sanitizeRoomState(updated, peerSeat),
        });
      }
      return;
    }

    if (!parsed) {
      ws.send(
        JSON.stringify({
          type: 'ERROR',
          code: 'INVALID_MESSAGE',
          message: 'Malformed protocol message.',
        } satisfies ServerWsMessage)
      );
      return;
    }

    if (parsed.type === 'AUTH') {
      ws.send(JSON.stringify({ type: 'AUTH_OK', seat: att.seat } satisfies ServerWsMessage));
      return;
    }

    if (parsed.type === 'PING') {
      ws.send(
        JSON.stringify({
          type: 'PONG',
          clientTime: parsed.clientTime,
          serverTime: Date.now(),
        } satisfies ServerWsMessage)
      );
      return;
    }

    if (!room) {
      ws.send(
        JSON.stringify({
          type: 'ERROR',
          code: 'ROOM_NOT_FOUND',
          message: 'Room no longer exists.',
        } satisfies ServerWsMessage)
      );
      return;
    }

    if (parsed.type === 'PLAYER_READY') {
      const res = setPlayerReady(room, att.seat, parsed.ready);
      this.saveRoom(res.room);
      this.broadcastRoomState(res.room);
      if (res.matchStarted) {
        for (const s of ['HOST', 'GUEST'] as RoomSeat[]) {
          this.sendToSeat(s, {
            type: 'MATCH_START',
            state: sanitizeRoomState(res.room, s),
          });
        }
      }
      await this.scheduleNextAlarm(res.room);
      return;
    }

    if (parsed.type === 'TOSS_CALL') {
      const res = submitTossCall(room, att.seat, parsed.call);
      if (!res.ok) {
        ws.send(JSON.stringify({ type: 'ERROR', code: res.code, message: res.message } satisfies ServerWsMessage));
        return;
      }
      this.saveRoom(res.room);
      this.broadcastRoomState(res.room);
      return;
    }

    if (parsed.type === 'TOSS_SUBMIT') {
      const res = submitTossNumber(room, att.seat, parsed.number, parsed.requestId);
      if (!res.ok) {
        ws.send(JSON.stringify({ type: 'ERROR', code: res.code, message: res.message } satisfies ServerWsMessage));
        return;
      }
      this.saveRoom(res.room);
      this.broadcastRoomState(res.room);
      return;
    }

    if (parsed.type === 'TOSS_DECISION') {
      const res = submitTossDecision(room, att.seat, parsed.choice);
      if (!res.ok) {
        ws.send(JSON.stringify({ type: 'ERROR', code: res.code, message: res.message } satisfies ServerWsMessage));
        return;
      }
      this.saveRoom(res.room);
      this.broadcastRoomState(res.room);
      if (res.room.currentBall) {
        for (const s of ['HOST', 'GUEST'] as RoomSeat[]) {
          this.sendToSeat(s, {
            type: 'BALL_START',
            ballId: res.room.currentBall.ballId,
            sequenceNumber: res.room.currentBall.sequenceNumber,
            serverStartAt: res.room.currentBall.serverStartAt,
            lockDeadlineAt: res.room.currentBall.lockDeadlineAt,
          });
        }
      }
      await this.scheduleNextAlarm(res.room);
      return;
    }

    if (parsed.type === 'MOVE_SUBMIT') {
      const res = submitBallMove(room, att.seat, parsed.ballId, parsed.number, parsed.requestId);
      if (!res.ok) {
        ws.send(JSON.stringify({ type: 'ERROR', code: res.code, message: res.message } satisfies ServerWsMessage));
        return;
      }
      this.saveRoom(res.room);

      for (const s of ['HOST', 'GUEST'] as RoomSeat[]) {
        this.sendToSeat(s, {
          type: 'MOVE_ACCEPTED',
          ballId: parsed.ballId,
          seat: att.seat,
        });
      }

      if (res.resolvedBall) {
        this.broadcastBallResolution(res.room, res.resolvedBall);
      } else {
        this.broadcastRoomState(res.room);
      }

      await this.scheduleNextAlarm(res.room);
      return;
    }

    if (parsed.type === 'REMATCH_REQUEST') {
      const res = requestRoomRematch(room, att.seat);
      this.saveRoom(res.room);
      this.broadcastRoomState(res.room);
      if (res.restarted) {
        for (const s of ['HOST', 'GUEST'] as RoomSeat[]) {
          this.sendToSeat(s, {
            type: 'MATCH_START',
            state: sanitizeRoomState(res.room, s),
          });
        }
      }
      await this.scheduleNextAlarm(res.room);
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const att = ws.deserializeAttachment() as WsAttachment | null;
    if (!att?.authenticated || !att.seat) return;

    // Only mark disconnected if no other active authenticated socket exists for this seat
    const stillOpen = this.ctx.getWebSockets().some((other) => {
      if (other === ws) return false;
      const otherAtt = other.deserializeAttachment() as WsAttachment | null;
      return Boolean(otherAtt?.authenticated && otherAtt.seat === att.seat);
    });
    if (stillOpen) return;

    const room = this.loadRoom();
    if (!room) return;

    const updated = setPlayerConnection(room, att.seat, false);
    this.saveRoom(updated);
    await this.scheduleNextAlarm(updated);

    if (updated.status === 'PAUSED_RECONNECT' && updated.reconnectGraceEndsAt) {
      const peerSeat: RoomSeat = att.seat === 'HOST' ? 'GUEST' : 'HOST';
      this.sendToSeat(peerSeat, {
        type: 'PLAYER_DISCONNECTED',
        seat: att.seat,
        graceEndsAt: updated.reconnectGraceEndsAt,
      });
    }
    this.broadcastRoomState(updated);
  }

  async alarm(): Promise<void> {
    const room = this.loadRoom();
    if (!room) return;
    const now = Date.now();

    if (
      room.status === 'PAUSED_RECONNECT' &&
      room.reconnectGraceEndsAt &&
      now >= room.reconnectGraceEndsAt
    ) {
      const expired = expireReconnectGrace(room, now);
      this.saveRoom(expired);
      if (expired.result) {
        for (const s of ['HOST', 'GUEST'] as RoomSeat[]) {
          if (expired.players[s]) {
            this.sendToSeat(s, {
              type: 'MATCH_END',
              result: expired.result,
              state: sanitizeRoomState(expired, s),
            });
          }
        }
      }
      await this.scheduleNextAlarm(expired);
      return;
    }

    if (room.status === 'IN_MATCH' && room.lifecycle === 'LOCK_WINDOW' && room.currentBall) {
      if (now >= room.currentBall.lockDeadlineAt) {
        const resolved = resolveCurrentRoomBall(room, now);
        this.saveRoom(resolved.room);
        if (resolved.resolution) {
          this.broadcastBallResolution(resolved.room, resolved.resolution);
        }
        await this.scheduleNextAlarm(resolved.room);
        return;
      }
    }

    if (
      room.status === 'IN_MATCH' &&
      (room.lifecycle === 'BALL_RESULT' || room.lifecycle === 'INNINGS_BREAK')
    ) {
      const next = startNextRoomBall(room, now);
      this.saveRoom(next);
      this.broadcastRoomState(next);
      if (next.currentBall) {
        for (const s of ['HOST', 'GUEST'] as RoomSeat[]) {
          this.sendToSeat(s, {
            type: 'BALL_START',
            ballId: next.currentBall.ballId,
            sequenceNumber: next.currentBall.sequenceNumber,
            serverStartAt: next.currentBall.serverStartAt,
            lockDeadlineAt: next.currentBall.lockDeadlineAt,
          });
        }
      }
      await this.scheduleNextAlarm(next);
      return;
    }

    // Idle room cleanup
    if (now - room.updatedAt >= ROOM_CONSTANTS.ROOM_TTL_MS) {
      for (const ws of this.ctx.getWebSockets()) {
        try {
          ws.close(1000, 'Room expired');
        } catch {
          // Ignore
        }
      }
      await this.ctx.storage.deleteAll();
    } else {
      await this.scheduleNextAlarm(room);
    }
  }
}
