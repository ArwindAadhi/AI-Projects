import type {
  BallResolution,
  CricketRole,
  GestureNumber,
  InningsState,
  MatchLifecycleState,
  MatchResultSummary,
  MatchRulesConfig,
  TossCall,
  TossState,
} from '../types';

export type RoomSeat = 'HOST' | 'GUEST';

export type RoomStatus =
  | 'WAITING_FOR_PLAYERS'
  | 'READY_CHECK'
  | 'IN_MATCH'
  | 'PAUSED_RECONNECT'
  | 'COMPLETED'
  | 'EXPIRED';

export interface RoomPlayerView {
  seat: RoomSeat;
  displayName: string;
  ready: boolean;
  connected: boolean;
  disconnectedAt: number | null;
}

export interface SanitizedRoomState {
  roomCode: string;
  status: RoomStatus;
  yourSeat: RoomSeat;
  config: MatchRulesConfig;
  players: Record<RoomSeat, RoomPlayerView | null>;
  lifecycle: MatchLifecycleState;
  toss: {
    callerSeat: RoomSeat;
    call: TossCall | null;
    hostSubmitted: boolean;
    guestSubmitted: boolean;
    hostNumber: GestureNumber | null;
    guestNumber: GestureNumber | null;
    sum: number | null;
    winnerSeat: RoomSeat | null;
    winnerChoice: CricketRole | null;
  };
  currentInningsIndex: number;
  innings: InningsView[];
  superOverRound: number;
  currentBall: {
    ballId: string;
    sequenceNumber: number;
    serverStartAt: number;
    lockDeadlineAt: number;
    hostLocked: boolean;
    guestLocked: boolean;
  } | null;
  lastResolution: BallResolution | null;
  result: RoomMatchResult | null;
  reconnectGraceEndsAt: number | null;
}

export interface InningsView {
  inningsNumber: 1 | 2;
  isSuperOver: boolean;
  superOverRound: number;
  battingSeat: RoomSeat;
  bowlingSeat: RoomSeat;
  runs: number;
  wicketsLost: number;
  legalBallsBowled: number;
  allocatedBalls: number;
  maxWickets: number;
  target: number | null;
  isComplete: boolean;
  balls: BallResolution[];
  fours: number;
  sixes: number;
}

export interface RoomMatchResult {
  winnerSeat: RoomSeat | 'DRAW';
  marginText: string;
  reason: MatchResultSummary['reason'];
  hostRuns: number;
  hostWickets: number;
  hostBalls: number;
  guestRuns: number;
  guestWickets: number;
  guestBalls: number;
  superOverPlayed: boolean;
  superOverRounds: number;
  durationMs: number;
}

// === Client -> Server Messages ===
export type ClientWsMessage =
  | { type: 'AUTH'; token: string }
  | { type: 'PLAYER_READY'; ready: boolean }
  | { type: 'TOSS_CALL'; call: TossCall }
  | { type: 'TOSS_SUBMIT'; number: GestureNumber; requestId: string }
  | { type: 'TOSS_DECISION'; choice: CricketRole }
  | { type: 'MOVE_SUBMIT'; ballId: string; number: GestureNumber | null; requestId: string }
  | { type: 'REMATCH_REQUEST' }
  | { type: 'PING'; clientTime: number };

// === Server -> Client Messages ===
export type ServerWsMessage =
  | { type: 'AUTH_OK'; seat: RoomSeat }
  | { type: 'ROOM_STATE'; state: SanitizedRoomState }
  | { type: 'PLAYER_DISCONNECTED'; seat: RoomSeat; graceEndsAt: number }
  | { type: 'PLAYER_RECONNECTED'; seat: RoomSeat }
  | { type: 'MATCH_START'; state: SanitizedRoomState }
  | {
      type: 'BALL_START';
      ballId: string;
      sequenceNumber: number;
      serverStartAt: number;
      lockDeadlineAt: number;
    }
  | { type: 'MOVE_ACCEPTED'; ballId: string; seat: RoomSeat }
  | { type: 'BALL_RESULT'; resolution: BallResolution; state: SanitizedRoomState }
  | { type: 'SCORE_UPDATE'; innings: InningsView }
  | { type: 'INNINGS_END'; state: SanitizedRoomState }
  | { type: 'MATCH_END'; result: RoomMatchResult; state: SanitizedRoomState }
  | { type: 'PONG'; clientTime: number; serverTime: number }
  | { type: 'ERROR'; code: string; message: string };

export const ROOM_CONSTANTS = {
  /** Countdown + lock window duration per ball (ms) */
  BALL_WINDOW_MS: 4200,
  /** Reconnect grace period per GDD 7.3 (ms) */
  RECONNECT_GRACE_MS: 20_000,
  /** Room idle expiry (30 minutes) */
  ROOM_TTL_MS: 30 * 60_000,
} as const;

export function parseClientWsMessage(raw: string): ClientWsMessage | null {
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (!data || typeof data !== 'object' || typeof data.type !== 'string') {
      return null;
    }
    switch (data.type) {
      case 'AUTH':
        if (
          typeof data.token !== 'string' ||
          data.token.trim().length < 4 ||
          data.token.length > 128
        ) {
          return null;
        }
        return { type: 'AUTH', token: data.token.trim() };
      case 'PLAYER_READY':
        if (typeof data.ready !== 'boolean') return null;
        return { type: 'PLAYER_READY', ready: data.ready };
      case 'TOSS_CALL':
        if (data.call !== 'ODD' && data.call !== 'EVEN') return null;
        return { type: 'TOSS_CALL', call: data.call };
      case 'TOSS_SUBMIT':
        if (
          typeof data.number !== 'number' ||
          !Number.isInteger(data.number) ||
          data.number < 0 ||
          data.number > 6 ||
          typeof data.requestId !== 'string' ||
          data.requestId.length === 0
        ) {
          return null;
        }
        return {
          type: 'TOSS_SUBMIT',
          number: data.number as GestureNumber,
          requestId: data.requestId,
        };
      case 'TOSS_DECISION':
        if (data.choice !== 'BAT' && data.choice !== 'BOWL') return null;
        return { type: 'TOSS_DECISION', choice: data.choice };
      case 'MOVE_SUBMIT':
        if (
          typeof data.ballId !== 'string' ||
          data.ballId.length === 0 ||
          typeof data.requestId !== 'string' ||
          data.requestId.length === 0
        ) {
          return null;
        }
        if (
          data.number !== null &&
          (typeof data.number !== 'number' ||
            !Number.isInteger(data.number) ||
            data.number < 0 ||
            data.number > 6)
        ) {
          return null;
        }
        return {
          type: 'MOVE_SUBMIT',
          ballId: data.ballId,
          number: data.number as GestureNumber | null,
          requestId: data.requestId,
        };
      case 'REMATCH_REQUEST':
        return { type: 'REMATCH_REQUEST' };
      case 'PING':
        if (typeof data.clientTime !== 'number') return null;
        return { type: 'PING', clientTime: data.clientTime };
      default:
        return null;
    }
  } catch {
    return null;
  }
}

// Keep unused type imports referenced cleanly for strict TS
export type { InningsState, TossState };
