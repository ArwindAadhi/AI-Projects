import type {
  BallResolution,
  InningsState,
  MatchRulesConfig,
  ParticipantId,
} from '../types';
import { SUPER_OVER_RULES } from './gameRules';

export function createInnings(params: {
  inningsNumber: 1 | 2;
  battingSide: ParticipantId;
  bowlingSide: ParticipantId;
  config: MatchRulesConfig;
  target: number | null;
  isSuperOver?: boolean;
  superOverRound?: number;
}): InningsState {
  const isSuperOver = Boolean(params.isSuperOver);
  const allocatedBalls = isSuperOver
    ? SUPER_OVER_RULES.ballsPerInnings
    : params.config.ballsPerInnings;
  const maxWickets = isSuperOver
    ? SUPER_OVER_RULES.wicketsPerInnings
    : params.config.wicketsPerInnings;

  return {
    inningsNumber: params.inningsNumber,
    isSuperOver,
    superOverRound: params.superOverRound ?? 0,
    battingSide: params.battingSide,
    bowlingSide: params.bowlingSide,
    runs: 0,
    wicketsLost: 0,
    legalBallsBowled: 0,
    allocatedBalls,
    maxWickets,
    target: params.target,
    isComplete: false,
    completionReason: null,
    balls: [],
    fours: 0,
    sixes: 0,
    numberFrequency: {},
  };
}

/**
 * Applies a resolved ball to an innings immutably and evaluates chase / wicket / ball completion rules.
 */
export function applyBallToInnings(
  innings: InningsState,
  resolution: BallResolution
): InningsState {
  if (innings.isComplete) {
    return innings;
  }

  // Idempotency guard: never apply the same ballId twice
  if (innings.balls.some((b) => b.ballId === resolution.ballId)) {
    return innings;
  }

  const runs = innings.runs + resolution.runsScored;
  const wicketsLost = innings.wicketsLost + (resolution.isWicket ? 1 : 0);
  const legalBallsBowled =
    innings.legalBallsBowled + (resolution.consumesLegalBall ? 1 : 0);

  const fours = innings.fours + (resolution.outcome === 'RUNS' && resolution.runsScored === 4 ? 1 : 0);
  const sixes = innings.sixes + (resolution.outcome === 'RUNS' && resolution.runsScored === 6 ? 1 : 0);

  const numberFrequency = { ...innings.numberFrequency };
  if (resolution.batterChoice !== null && resolution.outcome !== 'VOID_BOTH_MISSED' && resolution.outcome !== 'BOWLER_FORFEIT_REPLAY') {
    numberFrequency[resolution.batterChoice] = (numberFrequency[resolution.batterChoice] ?? 0) + 1;
  }

  let isComplete = false;
  let completionReason: InningsState['completionReason'] = null;

  // Chase rule (GDD 4.2): ends immediately when target is exceeded (>= target because target = firstInningsRuns + 1)
  if (innings.target !== null && runs >= innings.target) {
    isComplete = true;
    completionReason = 'TARGET_CHASED';
  } else if (wicketsLost >= innings.maxWickets) {
    isComplete = true;
    completionReason = 'ALL_OUT';
  } else if (legalBallsBowled >= innings.allocatedBalls) {
    isComplete = true;
    completionReason = 'BALLS_COMPLETED';
  }

  return {
    ...innings,
    runs,
    wicketsLost,
    legalBallsBowled,
    balls: [...innings.balls, resolution],
    fours,
    sixes,
    numberFrequency,
    isComplete,
    completionReason,
  };
}

export function getBallsRemaining(innings: InningsState): number {
  return Math.max(0, innings.allocatedBalls - innings.legalBallsBowled);
}

export function getRunsRequired(innings: InningsState): number | null {
  if (innings.target === null) return null;
  return Math.max(0, innings.target - innings.runs);
}
