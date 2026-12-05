import type { GestureNumber, MatchRulesConfig } from '../types';

export const RULESET_VERSION = '0.2.0';

export const DEFAULT_MATCH_RULES: MatchRulesConfig = {
  ballsPerInnings: 6,
  wicketsPerInnings: 1,
  enableZero: false,
  enableSix: false,
  maxSuperOvers: 2,
};

export const SUPER_OVER_RULES = {
  ballsPerInnings: 6 as const,
  wicketsPerInnings: 1 as const,
};

/**
 * Returns the ordered array of active gesture numbers for a given rules config.
 * Default is [1, 2, 3, 4, 5]. Optional 0 and 6 are added when enabled.
 */
export function getActiveGestureSet(config: MatchRulesConfig): GestureNumber[] {
  const numbers: GestureNumber[] = [];
  if (config.enableZero) numbers.push(0);
  numbers.push(1, 2, 3, 4, 5);
  if (config.enableSix) numbers.push(6);
  return numbers;
}

/**
 * Validates whether a number is allowed under the current match configuration.
 */
export function isGestureEnabled(
  num: GestureNumber | null | undefined,
  config: MatchRulesConfig
): num is GestureNumber {
  if (num === null || num === undefined) return false;
  if (!Number.isInteger(num) || num < 0 || num > 6) return false;
  if (num === 0) return config.enableZero;
  if (num === 6) return config.enableSix;
  return num >= 1 && num <= 5;
}

export function normalizeRulesConfig(partial?: Partial<MatchRulesConfig>): MatchRulesConfig {
  const balls = partial?.ballsPerInnings;
  const wickets = partial?.wicketsPerInnings;
  return {
    ballsPerInnings: balls === 12 || balls === 30 ? balls : 6,
    wicketsPerInnings: wickets === 2 || wickets === 3 ? wickets : 1,
    enableZero: Boolean(partial?.enableZero),
    enableSix: Boolean(partial?.enableSix),
    maxSuperOvers:
      typeof partial?.maxSuperOvers === 'number' && partial.maxSuperOvers >= 1
        ? Math.min(5, Math.floor(partial.maxSuperOvers))
        : 2,
  };
}
