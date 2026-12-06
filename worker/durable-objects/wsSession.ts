import type { ClientWsMessage, RoomSeat, ServerWsMessage } from '../../src/multiplayer/protocol';
import { authenticateSeat, type AuthoritativeRoomState } from '../multiplayer/roomEngine';

export interface WsAttachment {
  authenticated: boolean;
  seat: RoomSeat | null;
  token: string | null;
  authDeadlineAt: number | null;
}

export const WS_AUTH_WINDOW_MS = 5_000;

export function buildWsUpgradeUrl(wsBase: string, roomCode: string): string {
  return `${wsBase}/ws/rooms/${encodeURIComponent(roomCode)}`;
}

export function validateWsUpgradeRequest(
  request: Request,
  room: AuthoritativeRoomState | null,
  now = Date.now()
):
  | { ok: true; initialAttachment: WsAttachment }
  | { ok: false; status: number; message: string } {
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
    return { ok: false, status: 426, message: 'Expected WebSocket upgrade' };
  }

  const url = new URL(request.url);
  if (url.searchParams.has('token')) {
    return {
      ok: false,
      status: 400,
      message: 'Token query parameter is not permitted; send an AUTH frame over WebSocket.',
    };
  }

  if (!room || room.status === 'EXPIRED') {
    return { ok: false, status: 404, message: 'Room not found or expired' };
  }

  return {
    ok: true,
    initialAttachment: {
      authenticated: false,
      seat: null,
      token: null,
      authDeadlineAt: now + WS_AUTH_WINDOW_MS,
    },
  };
}

export type PreAuthResult =
  | {
      outcome: 'AUTHENTICATED';
      seat: RoomSeat;
      attachment: WsAttachment;
    }
  | {
      outcome: 'REJECT';
      closeCode: number;
      closeReason: string;
      error: Extract<ServerWsMessage, { type: 'ERROR' }>;
    };

export function evaluatePreAuthMessage(
  attachment: WsAttachment,
  parsed: ClientWsMessage | null,
  room: AuthoritativeRoomState | null,
  now = Date.now()
): PreAuthResult {
  if (attachment.authDeadlineAt !== null && now > attachment.authDeadlineAt) {
    return {
      outcome: 'REJECT',
      closeCode: 4001,
      closeReason: 'Authentication timeout',
      error: {
        type: 'ERROR',
        code: 'AUTH_TIMEOUT',
        message: 'WebSocket authentication window expired.',
      },
    };
  }

  if (!parsed || parsed.type !== 'AUTH') {
    return {
      outcome: 'REJECT',
      closeCode: 4001,
      closeReason: 'Authentication required',
      error: {
        type: 'ERROR',
        code: 'UNAUTHORIZED',
        message: 'Send an AUTH frame before other messages.',
      },
    };
  }

  if (!room || room.status === 'EXPIRED') {
    return {
      outcome: 'REJECT',
      closeCode: 4004,
      closeReason: 'Room not found or expired',
      error: {
        type: 'ERROR',
        code: 'ROOM_NOT_FOUND',
        message: 'Room not found or expired.',
      },
    };
  }

  const seat = authenticateSeat(room, parsed.token);
  if (!seat) {
    return {
      outcome: 'REJECT',
      closeCode: 4003,
      closeReason: 'Invalid room token',
      error: {
        type: 'ERROR',
        code: 'UNAUTHORIZED',
        message: 'Invalid room token.',
      },
    };
  }

  return {
    outcome: 'AUTHENTICATED',
    seat,
    attachment: {
      authenticated: true,
      seat,
      token: parsed.token,
      authDeadlineAt: null,
    },
  };
}
