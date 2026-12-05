import type {
  AIDecisionLog,
  CricketRole,
  Difficulty,
  GestureNumber,
  InningsState,
  MatchRulesConfig,
} from '../types';
import { getActiveGestureSet } from '../engine/gameRules';
import { selectEasyNumber, selectHardNumber, selectMediumNumber } from './strategy';

/**
 * Mulberry32 deterministic PRNG for reproducible seeded debugging when a seed is provided.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Selects the AI's number BEFORE the player's gesture is locked/revealed.
 * Never accesses current camera classification or live player input.
 */
export function chooseAINumber(params: {
  difficulty: Difficulty;
  aiRole: CricketRole;
  config: MatchRulesConfig;
  currentInnings: InningsState;
  allInnings: InningsState[];
  seed?: number;
  now?: number;
}): AIDecisionLog {
  const seedValue = params.seed ?? Math.floor(Math.random() * 1_000_000_000);
  const rng = createSeededRng(seedValue);
  const ctx = {
    aiRole: params.aiRole,
    config: params.config,
    currentInnings: params.currentInnings,
    allInnings: params.allInnings,
    rng,
  };

  let decision: { number: GestureNumber; reason: string };
  if (params.difficulty === 'EASY') {
    decision = selectEasyNumber(ctx);
  } else if (params.difficulty === 'MEDIUM') {
    decision = selectMediumNumber(ctx);
  } else {
    decision = selectHardNumber(ctx);
  }

  return {
    difficulty: params.difficulty,
    role: params.aiRole,
    chosenNumber: decision.number,
    reason: decision.reason,
    chosenAt: params.now ?? Date.now(),
    seedValue,
  };
}

export function chooseAITossNumber(
  config: MatchRulesConfig,
  seed?: number
): GestureNumber {
  const allowed = getActiveGestureSet(config);
  const rng = seed !== undefined ? createSeededRng(seed) : Math.random;
  return allowed[Math.floor(rng() * allowed.length)];
}

export function chooseAITossDecision(difficulty: Difficulty, seed?: number): CricketRole {
  const rng = seed !== undefined ? createSeededRng(seed) : Math.random;
  // Hard AI tends to prefer chasing (BOWL first) slightly more often; Easy is 50/50
  const bowlChance = difficulty === 'HARD' ? 0.65 : difficulty === 'MEDIUM' ? 0.55 : 0.5;
  return rng() < bowlChance ? 'BOWL' : 'BAT';
}
