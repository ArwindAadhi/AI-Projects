import type {
  AIDecisionLog,
  CricketRole,
  Difficulty,
  GestureNumber,
  InningsState,
  MatchResultSummary,
  MatchRulesConfig,
  MatchState,
  ParticipantId,
  TossCall,
} from '../types';
import { DEFAULT_MATCH_RULES, RULESET_VERSION, isGestureEnabled, normalizeRulesConfig } from './gameRules';
import { applyBallToInnings, createInnings } from './innings';
import { resolveBall } from './scoring';
import { createSuperOverFirstInnings, evaluateCompletedPair } from './superOver';
import { applyTossDecision, createInitialTossState, resolveToss } from './toss';

let ballCounter = 0;

export function generateId(prefix: string): string {
  ballCounter += 1;
  return `${prefix}_${Date.now()}_${ballCounter}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createMatch(params: {
  difficulty: Difficulty;
  config?: Partial<MatchRulesConfig>;
  matchId?: string;
  now?: number;
}): MatchState {
  const config = normalizeRulesConfig({ ...DEFAULT_MATCH_RULES, ...params.config });
  return {
    matchId: params.matchId ?? generateId('match'),
    rulesetVersion: RULESET_VERSION,
    difficulty: params.difficulty,
    config,
    lifecycle: 'LOBBY',
    startedAt: params.now ?? Date.now(),
    completedAt: null,
    toss: createInitialTossState('PLAYER'),
    currentInningsIndex: 0,
    innings: [],
    superOverRound: 0,
    currentBallId: null,
    currentBallLockedPlayer: null,
    currentBallLockedAI: null,
    currentBallAIDecision: null,
    lastResolution: null,
    result: null,
    consecutivePlayerMisses: 0,
    consecutiveAIMisses: 0,
  };
}

export function startTossPhase(state: MatchState): MatchState {
  return {
    ...state,
    lifecycle: 'TOSS',
  };
}

export function submitTossNumbers(
  state: MatchState,
  call: TossCall,
  playerNumber: GestureNumber,
  aiNumber: GestureNumber
): MatchState {
  if (state.lifecycle !== 'TOSS') {
    throw new Error(`Cannot submit toss in lifecycle ${state.lifecycle}`);
  }
  const resolvedToss = resolveToss(state.toss, call, playerNumber, aiNumber, state.config);
  return {
    ...state,
    toss: resolvedToss,
  };
}

export function chooseTossRole(
  state: MatchState,
  choice: CricketRole
): MatchState {
  if (state.lifecycle !== 'TOSS' || !state.toss.winner) {
    throw new Error('Toss must be resolved before choosing bat or bowl');
  }
  const { toss, firstBatter, firstBowler } = applyTossDecision(state.toss, choice);
  const firstInnings = createInnings({
    inningsNumber: 1,
    battingSide: firstBatter,
    bowlingSide: firstBowler,
    config: state.config,
    target: null,
    isSuperOver: false,
    superOverRound: 0,
  });

  return {
    ...state,
    toss,
    lifecycle: 'INNINGS_SETUP',
    innings: [firstInnings],
    currentInningsIndex: 0,
  };
}

export function startBall(
  state: MatchState,
  aiChoice: GestureNumber,
  aiDecisionLog?: AIDecisionLog,
  ballId?: string
): MatchState {
  if (
    state.lifecycle !== 'INNINGS_SETUP' &&
    state.lifecycle !== 'BALL_RESULT' &&
    state.lifecycle !== 'INNINGS_BREAK'
  ) {
    throw new Error(`Cannot start ball in lifecycle ${state.lifecycle}`);
  }

  const activeInnings = state.innings[state.currentInningsIndex];
  if (!activeInnings || activeInnings.isComplete) {
    throw new Error('No incomplete innings active');
  }

  if (!isGestureEnabled(aiChoice, state.config)) {
    throw new Error(`AI choice ${aiChoice} is not enabled in rules config`);
  }

  return {
    ...state,
    lifecycle: 'LOCK_WINDOW',
    currentBallId: ballId ?? generateId('ball'),
    currentBallLockedPlayer: null,
    currentBallLockedAI: aiChoice,
    currentBallAIDecision: aiDecisionLog ?? null,
    lastResolution: null,
  };
}

export function lockPlayerGestureAndResolve(
  state: MatchState,
  ballId: string,
  playerChoice: GestureNumber | null,
  now = Date.now()
): MatchState {
  if (state.lifecycle !== 'LOCK_WINDOW') {
    throw new Error(`Cannot lock gesture in lifecycle ${state.lifecycle}`);
  }
  if (state.currentBallId !== ballId) {
    throw new Error(`Ball ID mismatch: expected ${state.currentBallId}, got ${ballId}`);
  }

  // Validate player choice against enabled numbers; invalid -> null (treated as missed/no valid lock)
  const sanitizedPlayerChoice = isGestureEnabled(playerChoice, state.config)
    ? playerChoice
    : null;

  const currentInnings = state.innings[state.currentInningsIndex];
  const isPlayerBatting = currentInnings.battingSide === 'PLAYER';

  const batterChoice = isPlayerBatting ? sanitizedPlayerChoice : state.currentBallLockedAI;
  const bowlerChoice = isPlayerBatting ? state.currentBallLockedAI : sanitizedPlayerChoice;

  const runsNeededAfterThis =
    currentInnings.target !== null
      ? Math.max(0, currentInnings.target - currentInnings.runs)
      : undefined;

  const resolution = resolveBall({
    ballId,
    sequenceNumber: currentInnings.balls.length + 1,
    currentLegalBalls: currentInnings.legalBallsBowled,
    inningsNumber: currentInnings.inningsNumber,
    isSuperOver: currentInnings.isSuperOver,
    superOverRound: currentInnings.superOverRound,
    battingSide: currentInnings.battingSide,
    bowlingSide: currentInnings.bowlingSide,
    batterChoice,
    bowlerChoice,
    config: state.config,
    isChasing: currentInnings.target !== null,
    runsNeededAfterThis,
    timestamp: now,
    aiDecisionLog: state.currentBallAIDecision ?? undefined,
  });

  const updatedInnings = applyBallToInnings(currentInnings, resolution);
  const inningsList = state.innings.map((inn, idx) =>
    idx === state.currentInningsIndex ? updatedInnings : inn
  );

  const playerMissed = sanitizedPlayerChoice === null;
  const aiMissed = state.currentBallLockedAI === null;

  return {
    ...state,
    lifecycle: 'BALL_RESULT',
    innings: inningsList,
    currentBallLockedPlayer: sanitizedPlayerChoice,
    lastResolution: resolution,
    consecutivePlayerMisses: playerMissed ? state.consecutivePlayerMisses + 1 : 0,
    consecutiveAIMisses: aiMissed ? state.consecutiveAIMisses + 1 : 0,
  };
}

function buildResultSummary(params: {
  innings: InningsState[];
  winner: ParticipantId | 'DRAW';
  reason: MatchResultSummary['reason'];
  startedAt: number;
  completedAt: number;
  superOverRounds: number;
}): MatchResultSummary {
  const { innings, winner, reason, startedAt, completedAt, superOverRounds } = params;

  // Main match innings (0 and 1) for cumulative match totals; include super over stats separately or in totals
  const regFirst = innings[0];
  const regSecond = innings[1];

  const playerInnings = [regFirst, regSecond].filter((i) => i && i.battingSide === 'PLAYER');
  const aiInnings = [regFirst, regSecond].filter((i) => i && i.battingSide === 'AI');

  const playerRuns = playerInnings.reduce((s, i) => s + i.runs, 0);
  const playerWickets = playerInnings.reduce((s, i) => s + i.wicketsLost, 0);
  const playerBalls = playerInnings.reduce((s, i) => s + i.legalBallsBowled, 0);
  const playerFours = innings
    .filter((i) => i.battingSide === 'PLAYER')
    .reduce((s, i) => s + i.fours, 0);
  const playerSixes = innings
    .filter((i) => i.battingSide === 'PLAYER')
    .reduce((s, i) => s + i.sixes, 0);

  const aiRuns = aiInnings.reduce((s, i) => s + i.runs, 0);
  const aiWickets = aiInnings.reduce((s, i) => s + i.wicketsLost, 0);
  const aiBalls = aiInnings.reduce((s, i) => s + i.legalBallsBowled, 0);

  const lastPairFirst = innings[innings.length - 2];
  const lastPairSecond = innings[innings.length - 1];

  let marginText = 'Match Drawn';
  if (winner !== 'DRAW' && lastPairFirst && lastPairSecond) {
    const winnerLabel = winner === 'PLAYER' ? 'You' : 'Computer';
    if (superOverRounds > 0) {
      if (winner === lastPairSecond.battingSide) {
        const wktsLeft = lastPairSecond.maxWickets - lastPairSecond.wicketsLost;
        marginText = `${winnerLabel} won in Super Over${superOverRounds > 1 ? ` #${superOverRounds}` : ''} by ${wktsLeft} wicket${wktsLeft === 1 ? '' : 's'}`;
      } else {
        const runMargin = lastPairFirst.runs - lastPairSecond.runs;
        marginText = `${winnerLabel} won in Super Over${superOverRounds > 1 ? ` #${superOverRounds}` : ''} by ${runMargin} run${runMargin === 1 ? '' : 's'}`;
      }
    } else if (reason === 'CHASE_SUCCESS') {
      const wktsLeft = lastPairSecond.maxWickets - lastPairSecond.wicketsLost;
      marginText = `${winnerLabel} won by ${wktsLeft} wicket${wktsLeft === 1 ? '' : 's'}`;
    } else {
      const runMargin = lastPairFirst.runs - lastPairSecond.runs;
      marginText = `${winnerLabel} won by ${runMargin} run${runMargin === 1 ? '' : 's'}`;
    }
  } else if (winner === 'DRAW') {
    marginText = `Match Drawn after ${superOverRounds} Super Over${superOverRounds === 1 ? '' : 's'}`;
  }

  return {
    winner,
    marginText,
    reason,
    playerRuns,
    playerWickets,
    playerBalls,
    aiRuns,
    aiWickets,
    aiBalls,
    playerFours,
    playerSixes,
    superOverPlayed: superOverRounds > 0,
    superOverRounds,
    durationMs: Math.max(0, completedAt - startedAt),
  };
}

/**
 * Advances the match after BALL_RESULT display completes:
 * - If current innings isn't complete -> stays ready for next BALL_START (we transition to INNINGS_SETUP or keep BALL_RESULT until next startBall).
 * - If first innings of a pair is complete -> moves to INNINGS_BREAK and sets up second innings with target = runs + 1.
 * - If second innings of a pair is complete -> resolves winner, or triggers Super Over if tied, or declares Draw if max Super Overs reached.
 */
export function advanceAfterBallResult(state: MatchState, now = Date.now()): MatchState {
  if (state.lifecycle !== 'BALL_RESULT') {
    return state;
  }

  const current = state.innings[state.currentInningsIndex];
  if (!current.isComplete) {
    return state;
  }

  // First innings of the pair (index 0, 2, 4, ...)
  if (current.inningsNumber === 1) {
    const secondInnings = createInnings({
      inningsNumber: 2,
      battingSide: current.bowlingSide,
      bowlingSide: current.battingSide,
      config: state.config,
      target: current.runs + 1,
      isSuperOver: current.isSuperOver,
      superOverRound: current.superOverRound,
    });

    return {
      ...state,
      lifecycle: 'INNINGS_BREAK',
      innings: [...state.innings, secondInnings],
      currentInningsIndex: state.currentInningsIndex + 1,
      currentBallId: null,
      currentBallLockedPlayer: null,
      currentBallLockedAI: null,
    };
  }

  // Second innings of the pair completed -> compare with preceding innings
  const firstOfPair = state.innings[state.currentInningsIndex - 1];
  const evalResult = evaluateCompletedPair(
    firstOfPair,
    current,
    state.superOverRound,
    state.config
  );

  if (evalResult.winner && evalResult.winner !== 'DRAW') {
    const reason: MatchResultSummary['reason'] =
      evalResult.winner === current.battingSide ? 'CHASE_SUCCESS' : 'DEFENDED_TARGET';
    return {
      ...state,
      lifecycle: 'MATCH_COMPLETE',
      completedAt: now,
      currentBallId: null,
      result: buildResultSummary({
        innings: state.innings,
        winner: evalResult.winner,
        reason,
        startedAt: state.startedAt,
        completedAt: now,
        superOverRounds: state.superOverRound,
      }),
    };
  }

  if (evalResult.canPlayAnotherSuperOver) {
    const nextRound = state.superOverRound + 1;
    const superOverFirst = createSuperOverFirstInnings(
      current.battingSide,
      nextRound,
      state.config
    );
    return {
      ...state,
      lifecycle: 'INNINGS_BREAK',
      superOverRound: nextRound,
      innings: [...state.innings, superOverFirst],
      currentInningsIndex: state.currentInningsIndex + 1,
      currentBallId: null,
      currentBallLockedPlayer: null,
      currentBallLockedAI: null,
    };
  }

  // Max super overs tied -> Draw
  return {
    ...state,
    lifecycle: 'MATCH_COMPLETE',
    completedAt: now,
    currentBallId: null,
    result: buildResultSummary({
      innings: state.innings,
      winner: 'DRAW',
      reason: 'TIE_MAX_SUPER_OVERS',
      startedAt: state.startedAt,
      completedAt: now,
      superOverRounds: state.superOverRound,
    }),
  };
}

export function beginNextInningsFromBreak(state: MatchState): MatchState {
  if (state.lifecycle !== 'INNINGS_BREAK') {
    return state;
  }
  return {
    ...state,
    lifecycle: 'INNINGS_SETUP',
  };
}
