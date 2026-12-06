import type {
  BallResolution,
  CricketRole,
  GestureNumber,
  InningsState,
  MatchLifecycleState,
  MatchResultSummary,
  MatchRulesConfig,
  ParticipantId,
  TossCall,
} from '../../src/types';
import {
  DEFAULT_MATCH_RULES,
  isGestureEnabled,
  normalizeRulesConfig,
} from '../../src/engine/gameRules';
import { applyBallToInnings, createInnings } from '../../src/engine/innings';
import { resolveBall } from '../../src/engine/scoring';
import {
  createSuperOverFirstInnings,
  evaluateCompletedPair,
} from '../../src/engine/superOver';
import { sanitizeDisplayName } from '../../src/utils/sanitize';
import {
  ROOM_CONSTANTS,
  type InningsView,
  type RoomMatchResult,
  type RoomSeat,
  type RoomStatus,
  type SanitizedRoomState,
} from '../../src/multiplayer/protocol';

interface InternalPlayer {
  seat: RoomSeat;
  displayName: string;
  token: string;
  ready: boolean;
  connected: boolean;
  disconnectedAt: number | null;
}

interface InternalToss {
  callerSeat: RoomSeat;
  call: TossCall | null;
  hostMove: GestureNumber | null;
  guestMove: GestureNumber | null;
  sum: number | null;
  winnerSeat: RoomSeat | null;
  winnerChoice: CricketRole | null;
}

interface InternalBall {
  ballId: string;
  sequenceNumber: number;
  serverStartAt: number;
  lockDeadlineAt: number;
  hostMove: GestureNumber | null | undefined; // undefined = not submitted yet; null = explicit miss
  guestMove: GestureNumber | null | undefined;
}

export interface AuthoritativeRoomState {
  roomCode: string;
  status: RoomStatus;
  config: MatchRulesConfig;
  createdAt: number;
  updatedAt: number;
  startedAt: number | null;
  completedAt: number | null;
  players: Record<RoomSeat, InternalPlayer | null>;
  lifecycle: MatchLifecycleState;
  toss: InternalToss;
  innings: InningsState[];
  currentInningsIndex: number;
  superOverRound: number;
  currentBall: InternalBall | null;
  lastResolution: BallResolution | null;
  result: RoomMatchResult | null;
  reconnectGraceEndsAt: number | null;
  processedRequestIds: string[];
  rematchVotes: Record<RoomSeat, boolean>;
}

function seatToParticipant(seat: RoomSeat): ParticipantId {
  return seat === 'HOST' ? 'PLAYER' : 'AI';
}

function participantToSeat(p: ParticipantId): RoomSeat {
  return p === 'PLAYER' ? 'HOST' : 'GUEST';
}

export function createAuthoritativeRoom(params: {
  roomCode: string;
  hostName: string;
  hostToken: string;
  config?: Partial<MatchRulesConfig>;
  now?: number;
}): AuthoritativeRoomState {
  const now = params.now ?? Date.now();
  const config = normalizeRulesConfig({ ...DEFAULT_MATCH_RULES, ...params.config });
  const cleanName = sanitizeDisplayName(params.hostName, 'Host', 24);

  return {
    roomCode: params.roomCode.toUpperCase(),
    status: 'WAITING_FOR_PLAYERS',
    config,
    createdAt: now,
    updatedAt: now,
    startedAt: null,
    completedAt: null,
    players: {
      HOST: {
        seat: 'HOST',
        displayName: cleanName,
        token: params.hostToken,
        ready: false,
        connected: false,
        disconnectedAt: null,
      },
      GUEST: null,
    },
    lifecycle: 'LOBBY',
    toss: {
      callerSeat: 'HOST',
      call: null,
      hostMove: null,
      guestMove: null,
      sum: null,
      winnerSeat: null,
      winnerChoice: null,
    },
    innings: [],
    currentInningsIndex: 0,
    superOverRound: 0,
    currentBall: null,
    lastResolution: null,
    result: null,
    reconnectGraceEndsAt: null,
    processedRequestIds: [],
    rematchVotes: { HOST: false, GUEST: false },
  };
}

export function joinAuthoritativeRoom(
  room: AuthoritativeRoomState,
  guestName: string,
  guestToken: string,
  now = Date.now()
): { ok: true; room: AuthoritativeRoomState } | { ok: false; code: string; message: string } {
  if (room.status === 'EXPIRED') {
    return { ok: false, code: 'ROOM_EXPIRED', message: 'This room has expired.' };
  }
  if (room.players.GUEST) {
    return { ok: false, code: 'ROOM_FULL', message: 'This room already has two players.' };
  }
  const cleanName = sanitizeDisplayName(guestName, 'Guest', 24);

  return {
    ok: true,
    room: {
      ...room,
      status: 'READY_CHECK',
      updatedAt: now,
      players: {
        ...room.players,
        GUEST: {
          seat: 'GUEST',
          displayName: cleanName,
          token: guestToken,
          ready: false,
          connected: false,
          disconnectedAt: null,
        },
      },
    },
  };
}

export function authenticateSeat(
  room: AuthoritativeRoomState,
  token: string
): RoomSeat | null {
  if (room.players.HOST?.token === token) return 'HOST';
  if (room.players.GUEST?.token === token) return 'GUEST';
  return null;
}

export function setPlayerConnection(
  room: AuthoritativeRoomState,
  seat: RoomSeat,
  connected: boolean,
  now = Date.now()
): AuthoritativeRoomState {
  const player = room.players[seat];
  if (!player) return room;

  const updatedPlayers = {
    ...room.players,
    [seat]: {
      ...player,
      connected,
      disconnectedAt: connected ? null : now,
    },
  };

  if (!connected && room.status === 'IN_MATCH') {
    return {
      ...room,
      status: 'PAUSED_RECONNECT',
      updatedAt: now,
      players: updatedPlayers,
      reconnectGraceEndsAt: now + ROOM_CONSTANTS.RECONNECT_GRACE_MS,
    };
  }

  if (connected && room.status === 'PAUSED_RECONNECT') {
    const bothConnected =
      Boolean(updatedPlayers.HOST?.connected) && Boolean(updatedPlayers.GUEST?.connected);
    if (bothConnected) {
      // Refresh lock deadline if reconnecting mid-ball so players aren't unfairly timed out
      const refreshedBall =
        room.currentBall && room.lifecycle === 'LOCK_WINDOW'
          ? {
              ...room.currentBall,
              serverStartAt: now,
              lockDeadlineAt: now + ROOM_CONSTANTS.BALL_WINDOW_MS,
            }
          : room.currentBall;

      return {
        ...room,
        status: 'IN_MATCH',
        updatedAt: now,
        players: updatedPlayers,
        reconnectGraceEndsAt: null,
        currentBall: refreshedBall,
      };
    }
  }

  return {
    ...room,
    updatedAt: now,
    players: updatedPlayers,
  };
}

export function setPlayerReady(
  room: AuthoritativeRoomState,
  seat: RoomSeat,
  ready: boolean,
  now = Date.now()
): { room: AuthoritativeRoomState; matchStarted: boolean } {
  const player = room.players[seat];
  if (!player || (room.status !== 'WAITING_FOR_PLAYERS' && room.status !== 'READY_CHECK')) {
    return { room, matchStarted: false };
  }

  const nextPlayers: AuthoritativeRoomState['players'] = {
    ...room.players,
    [seat]: { ...player, ready },
  };

  const bothReady =
    Boolean(nextPlayers.HOST?.ready) &&
    Boolean(nextPlayers.GUEST?.ready) &&
    Boolean(nextPlayers.HOST?.connected) &&
    Boolean(nextPlayers.GUEST?.connected);

  if (bothReady) {
    return {
      matchStarted: true,
      room: {
        ...room,
        status: 'IN_MATCH',
        lifecycle: 'TOSS',
        startedAt: now,
        updatedAt: now,
        players: nextPlayers,
      },
    };
  }

  return {
    matchStarted: false,
    room: {
      ...room,
      updatedAt: now,
      players: nextPlayers,
    },
  };
}

export function submitTossCall(
  room: AuthoritativeRoomState,
  seat: RoomSeat,
  call: TossCall,
  now = Date.now()
): { ok: true; room: AuthoritativeRoomState } | { ok: false; code: string; message: string } {
  if (room.lifecycle !== 'TOSS' || room.status !== 'IN_MATCH') {
    return { ok: false, code: 'INVALID_STATE', message: 'Toss call is not active.' };
  }
  if (seat !== room.toss.callerSeat) {
    return { ok: false, code: 'NOT_CALLER', message: 'Only the toss caller can pick Odd or Even.' };
  }
  if (room.toss.call !== null) {
    return { ok: false, code: 'ALREADY_CALLED', message: 'Toss call already locked.' };
  }

  return {
    ok: true,
    room: {
      ...room,
      updatedAt: now,
      toss: { ...room.toss, call },
    },
  };
}

export function submitTossNumber(
  room: AuthoritativeRoomState,
  seat: RoomSeat,
  number: GestureNumber,
  requestId: string,
  now = Date.now()
): { ok: true; room: AuthoritativeRoomState; resolved: boolean } | { ok: false; code: string; message: string } {
  if (room.lifecycle !== 'TOSS' || room.status !== 'IN_MATCH') {
    return { ok: false, code: 'INVALID_STATE', message: 'Toss is not active.' };
  }
  if (room.toss.call === null) {
    return { ok: false, code: 'WAIT_FOR_CALL', message: 'Waiting for Odd/Even call first.' };
  }
  if (room.processedRequestIds.includes(requestId)) {
    return { ok: false, code: 'DUPLICATE_REQUEST', message: 'Duplicate submission rejected.' };
  }
  if (!isGestureEnabled(number, room.config)) {
    return { ok: false, code: 'DISABLED_GESTURE', message: `Number ${number} is disabled in this match.` };
  }
  if ((seat === 'HOST' && room.toss.hostMove !== null) || (seat === 'GUEST' && room.toss.guestMove !== null)) {
    return { ok: false, code: 'ALREADY_SUBMITTED', message: 'Toss move already submitted.' };
  }

  const nextToss: InternalToss = {
    ...room.toss,
    hostMove: seat === 'HOST' ? number : room.toss.hostMove,
    guestMove: seat === 'GUEST' ? number : room.toss.guestMove,
  };

  let resolved = false;
  if (nextToss.hostMove !== null && nextToss.guestMove !== null) {
    const sum = nextToss.hostMove + nextToss.guestMove;
    const parity: TossCall = sum % 2 === 0 ? 'EVEN' : 'ODD';
    const callerWon = parity === nextToss.call;
    nextToss.sum = sum;
    nextToss.winnerSeat = callerWon
      ? nextToss.callerSeat
      : nextToss.callerSeat === 'HOST'
        ? 'GUEST'
        : 'HOST';
    resolved = true;
  }

  return {
    ok: true,
    resolved,
    room: {
      ...room,
      updatedAt: now,
      toss: nextToss,
      processedRequestIds: [...room.processedRequestIds.slice(-100), requestId],
    },
  };
}

export function submitTossDecision(
  room: AuthoritativeRoomState,
  seat: RoomSeat,
  choice: CricketRole,
  now = Date.now()
): { ok: true; room: AuthoritativeRoomState } | { ok: false; code: string; message: string } {
  if (room.lifecycle !== 'TOSS' || !room.toss.winnerSeat) {
    return { ok: false, code: 'INVALID_STATE', message: 'Toss has not been resolved yet.' };
  }
  if (seat !== room.toss.winnerSeat) {
    return { ok: false, code: 'NOT_TOSS_WINNER', message: 'Only the toss winner can choose Bat or Bowl.' };
  }

  const otherSeat: RoomSeat = seat === 'HOST' ? 'GUEST' : 'HOST';
  const firstBatterSeat = choice === 'BAT' ? seat : otherSeat;
  const firstBowlerSeat = choice === 'BAT' ? otherSeat : seat;

  const firstInnings = createInnings({
    inningsNumber: 1,
    battingSide: seatToParticipant(firstBatterSeat),
    bowlingSide: seatToParticipant(firstBowlerSeat),
    config: room.config,
    target: null,
  });

  const nextRoom: AuthoritativeRoomState = {
    ...room,
    updatedAt: now,
    lifecycle: 'INNINGS_SETUP',
    toss: { ...room.toss, winnerChoice: choice },
    innings: [firstInnings],
    currentInningsIndex: 0,
  };

  return {
    ok: true,
    room: startNextRoomBall(nextRoom, now),
  };
}

export function startNextRoomBall(
  room: AuthoritativeRoomState,
  now = Date.now()
): AuthoritativeRoomState {
  const activeInnings = room.innings[room.currentInningsIndex];
  if (!activeInnings || activeInnings.isComplete || room.status !== 'IN_MATCH') {
    return room;
  }

  const seq = activeInnings.balls.length + 1;
  const ballId = `ball_${room.currentInningsIndex}_${seq}_${crypto.randomUUID().slice(0, 8)}`;

  return {
    ...room,
    updatedAt: now,
    lifecycle: 'LOCK_WINDOW',
    lastResolution: null,
    currentBall: {
      ballId,
      sequenceNumber: seq,
      serverStartAt: now,
      lockDeadlineAt: now + ROOM_CONSTANTS.BALL_WINDOW_MS,
      hostMove: undefined,
      guestMove: undefined,
    },
  };
}

export function submitBallMove(
  room: AuthoritativeRoomState,
  seat: RoomSeat,
  ballId: string,
  number: GestureNumber | null,
  requestId: string,
  now = Date.now()
):
  | {
      ok: true;
      room: AuthoritativeRoomState;
      resolvedBall: BallResolution | null;
    }
  | { ok: false; code: string; message: string } {
  if (room.status !== 'IN_MATCH' || room.lifecycle !== 'LOCK_WINDOW' || !room.currentBall) {
    return { ok: false, code: 'NO_ACTIVE_BALL', message: 'No ball lock window is active.' };
  }
  if (room.currentBall.ballId !== ballId) {
    return { ok: false, code: 'WRONG_BALL_ID', message: 'Ball ID mismatch.' };
  }
  if (now > room.currentBall.lockDeadlineAt + 350) {
    return { ok: false, code: 'LATE_SUBMISSION', message: 'Submission arrived after deadline.' };
  }
  if (room.processedRequestIds.includes(requestId)) {
    return { ok: false, code: 'DUPLICATE_REQUEST', message: 'Duplicate lock rejected.' };
  }
  if (number !== null && !isGestureEnabled(number, room.config)) {
    return { ok: false, code: 'DISABLED_GESTURE', message: `Number ${number} is disabled in this match.` };
  }

  const existingMove =
    seat === 'HOST' ? room.currentBall.hostMove : room.currentBall.guestMove;
  if (existingMove !== undefined) {
    return { ok: false, code: 'ALREADY_LOCKED', message: 'You have already locked a number for this ball.' };
  }

  const updatedBall: InternalBall = {
    ...room.currentBall,
    hostMove: seat === 'HOST' ? number : room.currentBall.hostMove,
    guestMove: seat === 'GUEST' ? number : room.currentBall.guestMove,
  };

  let nextRoom: AuthoritativeRoomState = {
    ...room,
    updatedAt: now,
    currentBall: updatedBall,
    processedRequestIds: [...room.processedRequestIds.slice(-100), requestId],
  };

  if (updatedBall.hostMove !== undefined && updatedBall.guestMove !== undefined) {
    const resolved = resolveCurrentRoomBall(nextRoom, now);
    return {
      ok: true,
      room: resolved.room,
      resolvedBall: resolved.resolution,
    };
  }

  return { ok: true, room: nextRoom, resolvedBall: null };
}

export function resolveCurrentRoomBall(
  room: AuthoritativeRoomState,
  now = Date.now()
): { room: AuthoritativeRoomState; resolution: BallResolution | null } {
  if (!room.currentBall || room.lifecycle !== 'LOCK_WINDOW') {
    return { room, resolution: null };
  }

  const innings = room.innings[room.currentInningsIndex];
  if (!innings) return { room, resolution: null };

  const hostChoice = room.currentBall.hostMove ?? null;
  const guestChoice = room.currentBall.guestMove ?? null;

  const batterChoice = innings.battingSide === 'PLAYER' ? hostChoice : guestChoice;
  const bowlerChoice = innings.battingSide === 'PLAYER' ? guestChoice : hostChoice;

  const runsNeeded =
    innings.target !== null ? Math.max(0, innings.target - innings.runs) : undefined;

  const resolution = resolveBall({
    ballId: room.currentBall.ballId,
    sequenceNumber: room.currentBall.sequenceNumber,
    currentLegalBalls: innings.legalBallsBowled,
    inningsNumber: innings.inningsNumber,
    isSuperOver: innings.isSuperOver,
    superOverRound: innings.superOverRound,
    battingSide: innings.battingSide,
    bowlingSide: innings.bowlingSide,
    batterChoice,
    bowlerChoice,
    config: room.config,
    isChasing: innings.target !== null,
    runsNeededAfterThis: runsNeeded,
    timestamp: now,
  });

  const updatedInnings = applyBallToInnings(innings, resolution);
  const nextInningsList = room.innings.map((inn, i) =>
    i === room.currentInningsIndex ? updatedInnings : inn
  );

  let nextRoom: AuthoritativeRoomState = {
    ...room,
    updatedAt: now,
    lifecycle: 'BALL_RESULT',
    innings: nextInningsList,
    currentBall: null,
    lastResolution: resolution,
  };

  if (updatedInnings.isComplete) {
    nextRoom = advanceCompletedRoomInnings(nextRoom, now);
  }

  return { room: nextRoom, resolution };
}

function buildRoomMatchResult(
  innings: InningsState[],
  winner: ParticipantId | 'DRAW',
  reason: MatchResultSummary['reason'],
  startedAt: number,
  completedAt: number,
  superOverRounds: number,
  players: AuthoritativeRoomState['players']
): RoomMatchResult {
  const regFirst = innings[0];
  const regSecond = innings[1];
  const hostInns = [regFirst, regSecond].filter((i) => i && i.battingSide === 'PLAYER');
  const guestInns = [regFirst, regSecond].filter((i) => i && i.battingSide === 'AI');

  const hostRuns = hostInns.reduce((s, i) => s + i.runs, 0);
  const hostWickets = hostInns.reduce((s, i) => s + i.wicketsLost, 0);
  const hostBalls = hostInns.reduce((s, i) => s + i.legalBallsBowled, 0);

  const guestRuns = guestInns.reduce((s, i) => s + i.runs, 0);
  const guestWickets = guestInns.reduce((s, i) => s + i.wicketsLost, 0);
  const guestBalls = guestInns.reduce((s, i) => s + i.legalBallsBowled, 0);

  const winnerSeat = winner === 'DRAW' ? 'DRAW' : participantToSeat(winner);
  const lastFirst = innings[innings.length - 2];
  const lastSecond = innings[innings.length - 1];

  let marginText = 'Match Drawn';
  if (winnerSeat !== 'DRAW' && lastFirst && lastSecond) {
    const winnerName = players[winnerSeat]?.displayName ?? winnerSeat;
    if (superOverRounds > 0) {
      if (winner === lastSecond.battingSide) {
        const wLeft = lastSecond.maxWickets - lastSecond.wicketsLost;
        marginText = `${winnerName} won in Super Over by ${wLeft} wicket${wLeft === 1 ? '' : 's'}`;
      } else {
        const margin = lastFirst.runs - lastSecond.runs;
        marginText = `${winnerName} won in Super Over by ${margin} run${margin === 1 ? '' : 's'}`;
      }
    } else if (reason === 'CHASE_SUCCESS') {
      const wLeft = lastSecond.maxWickets - lastSecond.wicketsLost;
      marginText = `${winnerName} won by ${wLeft} wicket${wLeft === 1 ? '' : 's'}`;
    } else {
      const margin = lastFirst.runs - lastSecond.runs;
      marginText = `${winnerName} won by ${margin} run${margin === 1 ? '' : 's'}`;
    }
  } else if (winnerSeat === 'DRAW') {
    marginText = `Match Drawn after ${superOverRounds} Super Over${superOverRounds === 1 ? '' : 's'}`;
  }

  return {
    winnerSeat,
    marginText,
    reason,
    hostRuns,
    hostWickets,
    hostBalls,
    guestRuns,
    guestWickets,
    guestBalls,
    superOverPlayed: superOverRounds > 0,
    superOverRounds,
    durationMs: Math.max(0, completedAt - startedAt),
  };
}

function advanceCompletedRoomInnings(
  room: AuthoritativeRoomState,
  now: number
): AuthoritativeRoomState {
  const current = room.innings[room.currentInningsIndex];
  if (!current || !current.isComplete) return room;

  if (current.inningsNumber === 1) {
    const second = createInnings({
      inningsNumber: 2,
      battingSide: current.bowlingSide,
      bowlingSide: current.battingSide,
      config: room.config,
      target: current.runs + 1,
      isSuperOver: current.isSuperOver,
      superOverRound: current.superOverRound,
    });

    return {
      ...room,
      lifecycle: 'INNINGS_BREAK',
      innings: [...room.innings, second],
      currentInningsIndex: room.currentInningsIndex + 1,
    };
  }

  const firstOfPair = room.innings[room.currentInningsIndex - 1];
  const evalResult = evaluateCompletedPair(
    firstOfPair,
    current,
    room.superOverRound,
    room.config
  );

  if (evalResult.winner && evalResult.winner !== 'DRAW') {
    const reason: MatchResultSummary['reason'] =
      evalResult.winner === current.battingSide ? 'CHASE_SUCCESS' : 'DEFENDED_TARGET';
    return {
      ...room,
      status: 'COMPLETED',
      lifecycle: 'MATCH_COMPLETE',
      completedAt: now,
      result: buildRoomMatchResult(
        room.innings,
        evalResult.winner,
        reason,
        room.startedAt ?? room.createdAt,
        now,
        room.superOverRound,
        room.players
      ),
    };
  }

  if (evalResult.canPlayAnotherSuperOver) {
    const nextRound = room.superOverRound + 1;
    const superFirst = createSuperOverFirstInnings(
      current.battingSide,
      nextRound,
      room.config
    );
    return {
      ...room,
      lifecycle: 'INNINGS_BREAK',
      superOverRound: nextRound,
      innings: [...room.innings, superFirst],
      currentInningsIndex: room.currentInningsIndex + 1,
    };
  }

  return {
    ...room,
    status: 'COMPLETED',
    lifecycle: 'MATCH_COMPLETE',
    completedAt: now,
    result: buildRoomMatchResult(
      room.innings,
      'DRAW',
      'TIE_MAX_SUPER_OVERS',
      room.startedAt ?? room.createdAt,
      now,
      room.superOverRound,
      room.players
    ),
  };
}

export function expireReconnectGrace(
  room: AuthoritativeRoomState,
  now = Date.now()
): AuthoritativeRoomState {
  if (room.status !== 'PAUSED_RECONNECT') return room;

  const hostConn = Boolean(room.players.HOST?.connected);
  const guestConn = Boolean(room.players.GUEST?.connected);

  if (hostConn && guestConn) {
    return { ...room, status: 'IN_MATCH', reconnectGraceEndsAt: null };
  }

  const winnerSeat: RoomSeat | 'DRAW' = hostConn
    ? 'HOST'
    : guestConn
      ? 'GUEST'
      : 'DRAW';
  const winnerName = winnerSeat === 'DRAW' ? 'Draw' : room.players[winnerSeat]?.displayName ?? winnerSeat;

  return {
    ...room,
    status: 'COMPLETED',
    lifecycle: 'MATCH_COMPLETE',
    completedAt: now,
    reconnectGraceEndsAt: null,
    currentBall: null,
    result: {
      winnerSeat,
      marginText:
        winnerSeat === 'DRAW'
          ? 'Match abandoned (both disconnected)'
          : `${winnerName} won (opponent disconnected)`,
      reason: 'DEFENDED_TARGET',
      hostRuns: room.innings
        .filter((i) => i.battingSide === 'PLAYER')
        .reduce((s, i) => s + i.runs, 0),
      hostWickets: room.innings
        .filter((i) => i.battingSide === 'PLAYER')
        .reduce((s, i) => s + i.wicketsLost, 0),
      hostBalls: room.innings
        .filter((i) => i.battingSide === 'PLAYER')
        .reduce((s, i) => s + i.legalBallsBowled, 0),
      guestRuns: room.innings
        .filter((i) => i.battingSide === 'AI')
        .reduce((s, i) => s + i.runs, 0),
      guestWickets: room.innings
        .filter((i) => i.battingSide === 'AI')
        .reduce((s, i) => s + i.wicketsLost, 0),
      guestBalls: room.innings
        .filter((i) => i.battingSide === 'AI')
        .reduce((s, i) => s + i.legalBallsBowled, 0),
      superOverPlayed: room.superOverRound > 0,
      superOverRounds: room.superOverRound,
      durationMs: Math.max(0, now - (room.startedAt ?? room.createdAt)),
    },
  };
}

export function requestRoomRematch(
  room: AuthoritativeRoomState,
  seat: RoomSeat,
  now = Date.now()
): { room: AuthoritativeRoomState; restarted: boolean } {
  if (room.status !== 'COMPLETED') return { room, restarted: false };

  const votes = { ...room.rematchVotes, [seat]: true };
  if (votes.HOST && votes.GUEST) {
    const nextCaller: RoomSeat = room.toss.callerSeat === 'HOST' ? 'GUEST' : 'HOST';
    return {
      restarted: true,
      room: {
        ...room,
        status: 'IN_MATCH',
        lifecycle: 'TOSS',
        startedAt: now,
        completedAt: null,
        updatedAt: now,
        toss: {
          callerSeat: nextCaller,
          call: null,
          hostMove: null,
          guestMove: null,
          sum: null,
          winnerSeat: null,
          winnerChoice: null,
        },
        innings: [],
        currentInningsIndex: 0,
        superOverRound: 0,
        currentBall: null,
        lastResolution: null,
        result: null,
        rematchVotes: { HOST: false, GUEST: false },
      },
    };
  }

  return {
    restarted: false,
    room: {
      ...room,
      updatedAt: now,
      rematchVotes: votes,
    },
  };
}

export function sanitizeRoomState(
  room: AuthoritativeRoomState,
  yourSeat: RoomSeat
): SanitizedRoomState {
  const tossResolved = room.toss.winnerSeat !== null;

  return {
    roomCode: room.roomCode,
    status: room.status,
    yourSeat,
    config: room.config,
    players: {
      HOST: room.players.HOST
        ? {
            seat: 'HOST',
            displayName: room.players.HOST.displayName,
            ready: room.players.HOST.ready,
            connected: room.players.HOST.connected,
            disconnectedAt: room.players.HOST.disconnectedAt,
          }
        : null,
      GUEST: room.players.GUEST
        ? {
            seat: 'GUEST',
            displayName: room.players.GUEST.displayName,
            ready: room.players.GUEST.ready,
            connected: room.players.GUEST.connected,
            disconnectedAt: room.players.GUEST.disconnectedAt,
          }
        : null,
    },
    lifecycle: room.lifecycle,
    toss: {
      callerSeat: room.toss.callerSeat,
      call: room.toss.call,
      hostSubmitted: room.toss.hostMove !== null,
      guestSubmitted: room.toss.guestMove !== null,
      // Never expose uncommitted toss choices before both submit
      hostNumber: tossResolved ? room.toss.hostMove : yourSeat === 'HOST' ? room.toss.hostMove : null,
      guestNumber: tossResolved ? room.toss.guestMove : yourSeat === 'GUEST' ? room.toss.guestMove : null,
      sum: room.toss.sum,
      winnerSeat: room.toss.winnerSeat,
      winnerChoice: room.toss.winnerChoice,
    },
    currentInningsIndex: room.currentInningsIndex,
    innings: room.innings.map(
      (inn): InningsView => ({
        inningsNumber: inn.inningsNumber,
        isSuperOver: inn.isSuperOver,
        superOverRound: inn.superOverRound,
        battingSeat: participantToSeat(inn.battingSide),
        bowlingSeat: participantToSeat(inn.bowlingSide),
        runs: inn.runs,
        wicketsLost: inn.wicketsLost,
        legalBallsBowled: inn.legalBallsBowled,
        allocatedBalls: inn.allocatedBalls,
        maxWickets: inn.maxWickets,
        target: inn.target,
        isComplete: inn.isComplete,
        balls: inn.balls,
        fours: inn.fours,
        sixes: inn.sixes,
      })
    ),
    superOverRound: room.superOverRound,
    currentBall: room.currentBall
      ? {
          ballId: room.currentBall.ballId,
          sequenceNumber: room.currentBall.sequenceNumber,
          serverStartAt: room.currentBall.serverStartAt,
          lockDeadlineAt: room.currentBall.lockDeadlineAt,
          hostLocked: room.currentBall.hostMove !== undefined,
          guestLocked: room.currentBall.guestMove !== undefined,
        }
      : null,
    lastResolution: room.lastResolution,
    result: room.result,
    reconnectGraceEndsAt: room.reconnectGraceEndsAt,
  };
}
