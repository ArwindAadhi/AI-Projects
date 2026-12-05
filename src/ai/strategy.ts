import type {
  BallResolution,
  CricketRole,
  GestureNumber,
  InningsState,
  MatchRulesConfig,
} from '../types';
import { getActiveGestureSet } from '../engine/gameRules';

export interface AIStrategyContext {
  aiRole: CricketRole;
  config: MatchRulesConfig;
  currentInnings: InningsState;
  allInnings: InningsState[];
  rng: () => number;
}

function weightedPick(
  candidates: GestureNumber[],
  weights: number[],
  rng: () => number
): GestureNumber {
  const total = weights.reduce((sum, w) => sum + Math.max(0, w), 0);
  if (total <= 0) {
    return candidates[Math.floor(rng() * candidates.length)];
  }
  let threshold = rng() * total;
  for (let i = 0; i < candidates.length; i += 1) {
    threshold -= Math.max(0, weights[i]);
    if (threshold <= 0) {
      return candidates[i];
    }
  }
  return candidates[candidates.length - 1];
}

function getPlayerHistoryFromInnings(allInnings: InningsState[]): {
  playerNumbers: GestureNumber[];
  lastPlayerBall: BallResolution | null;
  lastBallWasWicket: boolean;
  lastBallWasHigh: boolean;
} {
  const playerNumbers: GestureNumber[] = [];
  let lastPlayerBall: BallResolution | null = null;

  for (const inn of allInnings) {
    for (const ball of inn.balls) {
      const playerVal =
        inn.battingSide === 'PLAYER' ? ball.batterChoice : ball.bowlerChoice;
      if (playerVal !== null) {
        playerNumbers.push(playerVal);
        lastPlayerBall = ball;
      }
    }
  }

  const lastBallWasWicket = Boolean(lastPlayerBall?.isWicket);
  const lastBallWasHigh = Boolean(
    lastPlayerBall && !lastPlayerBall.isWicket && lastPlayerBall.runsScored >= 4
  );

  return {
    playerNumbers,
    lastPlayerBall,
    lastBallWasWicket,
    lastBallWasHigh,
  };
}

/**
 * EASY: Mostly random with mild small-number bias.
 */
export function selectEasyNumber(ctx: AIStrategyContext): {
  number: GestureNumber;
  reason: string;
} {
  const allowed = getActiveGestureSet(ctx.config);
  const weights = allowed.map((n) => {
    if (n === 0) return 0.7;
    if (n <= 2) return 1.35;
    if (n === 3) return 1.1;
    if (n === 4) return 0.9;
    return 0.75;
  });
  const chosen = weightedPick(allowed, weights, ctx.rng);
  return {
    number: chosen,
    reason: 'easy_mild_small_number_bias',
  };
}

/**
 * MEDIUM: Tracks recent player number frequencies and avoids obvious repetition.
 */
export function selectMediumNumber(ctx: AIStrategyContext): {
  number: GestureNumber;
  reason: string;
} {
  const allowed = getActiveGestureSet(ctx.config);
  const { playerNumbers } = getPlayerHistoryFromInnings(ctx.allInnings);
  const recent = playerNumbers.slice(-8);
  const lastAIVal = getLastAIChoice(ctx.currentInnings);

  const freq: Record<number, number> = {};
  for (const n of recent) {
    freq[n] = (freq[n] ?? 0) + 1;
  }

  const weights = allowed.map((n) => {
    const playerCount = freq[n] ?? 0;
    let weight = 1.0;

    if (ctx.aiRole === 'BOWL') {
      // As bowler, AI slightly favors numbers player recently showed to take wickets
      weight += playerCount * 0.45;
    } else {
      // As batter, AI slightly avoids numbers player frequently bowls, and prefers scoring 3-5
      weight += (n >= 3 ? 0.35 : 0) - playerCount * 0.25;
      if (n === 0) weight = 0.25;
    }

    // Avoid repeating the exact same AI choice twice in a row
    if (lastAIVal === n) {
      weight *= 0.45;
    }

    return Math.max(0.15, weight);
  });

  const chosen = weightedPick(allowed, weights, ctx.rng);
  return {
    number: chosen,
    reason: `medium_freq_window_${recent.length}`,
  };
}

/**
 * HARD: Analyses recent sequences (bigram transitions), post-wicket / post-six
 * tendencies, and situational match pressure with controlled randomness.
 */
export function selectHardNumber(ctx: AIStrategyContext): {
  number: GestureNumber;
  reason: string;
} {
  const allowed = getActiveGestureSet(ctx.config);
  const { playerNumbers, lastBallWasWicket, lastBallWasHigh } =
    getPlayerHistoryFromInnings(ctx.allInnings);
  const lastAIVal = getLastAIChoice(ctx.currentInnings);
  const lastPlayerNum = playerNumbers.length > 0 ? playerNumbers[playerNumbers.length - 1] : null;

  // Compute transition predictions from player's sequence
  const transitionCounts: Record<number, number> = {};
  if (lastPlayerNum !== null) {
    for (let i = 0; i < playerNumbers.length - 1; i += 1) {
      if (playerNumbers[i] === lastPlayerNum) {
        const nextVal = playerNumbers[i + 1];
        transitionCounts[nextVal] = (transitionCounts[nextVal] ?? 0) + 1;
      }
    }
  }

  // Recent overall frequency
  const recent = playerNumbers.slice(-10);
  const recentFreq: Record<number, number> = {};
  for (const n of recent) {
    recentFreq[n] = (recentFreq[n] ?? 0) + 1;
  }

  const runsNeeded =
    ctx.currentInnings.target !== null
      ? Math.max(0, ctx.currentInnings.target - ctx.currentInnings.runs)
      : null;

  const weights = allowed.map((n) => {
    let w = 1.0;
    const trans = transitionCounts[n] ?? 0;
    const freq = recentFreq[n] ?? 0;

    if (ctx.aiRole === 'BOWL') {
      // Predict what player might show next: transition + recent frequency
      w += trans * 0.9 + freq * 0.35;

      // Post-six / post-boundary tendency: batters often either ride momentum (4-6) or drop to 1-2
      if (lastBallWasHigh && n >= 4) {
        w += 0.45;
      }
      // Post-wicket tendency: new batter often starts cautiously (1-3)
      if (lastBallWasWicket && n >= 1 && n <= 3) {
        w += 0.5;
      }
      // Chase pressure: if player needs 1-3 runs to win, guard low numbers
      if (runsNeeded !== null && runsNeeded <= 3 && n <= runsNeeded && n > 0) {
        w += 0.6;
      }
    } else {
      // AI is batting: avoid predicted player bowling picks
      w += (n >= 4 ? 0.65 : n >= 2 ? 0.25 : 0.05);
      w -= trans * 0.45 + freq * 0.22;
      if (n === 0) w = 0.12;

      // Post-wicket caution
      if (lastBallWasWicket && n >= 2 && n <= 4) {
        w += 0.3;
      }
      // If chasing and needs exact small runs, prioritize finishing efficiently
      if (runsNeeded !== null && runsNeeded <= 4 && n >= runsNeeded) {
        w += 0.4;
      }
    }

    if (lastAIVal === n) {
      w *= 0.55;
    }

    // Controlled randomness floor so Hard AI never becomes 100% deterministic/omniscient
    return Math.max(0.22, w);
  });

  const chosen = weightedPick(allowed, weights, ctx.rng);
  return {
    number: chosen,
    reason: lastBallWasHigh
      ? 'hard_post_boundary_sequence'
      : lastBallWasWicket
        ? 'hard_post_wicket_sequence'
        : 'hard_markov_situational',
  };
}

function getLastAIChoice(innings: InningsState): GestureNumber | null {
  if (innings.balls.length === 0) return null;
  const last = innings.balls[innings.balls.length - 1];
  return innings.battingSide === 'AI' ? last.batterChoice : last.bowlerChoice;
}
