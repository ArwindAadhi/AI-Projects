import { describe, expect, it } from 'vitest';
import { DEFAULT_MATCH_RULES } from '../../engine/gameRules';
import {
  applyCompletedMatchToData,
  createDefaultPersistedData,
  getAverageRunsPerInnings,
  getFavouriteScoringNumbers,
  loadAppData,
  saveAppData,
  type StorageBackend,
} from '../localStore';

function createMemoryStorage(): StorageBackend {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}

describe('Local Persistence & Statistics', () => {
  it('persists and reloads profile, settings, and stats', () => {
    const mem = createMemoryStorage();
    let data = createDefaultPersistedData();
    data.profile.displayName = 'ViratTest';

    data = applyCompletedMatchToData(data, {
      matchId: 'm1',
      difficulty: 'MEDIUM',
      config: DEFAULT_MATCH_RULES,
      playerFirstRole: 'BAT',
      playerScoringNumberCounts: { 4: 2, 2: 1 },
      gestureAttempts: 4,
      gestureSuccesses: 4,
      result: {
        winner: 'PLAYER',
        marginText: 'You won by 4 runs',
        reason: 'DEFENDED_TARGET',
        playerRuns: 10,
        playerWickets: 1,
        playerBalls: 4,
        aiRuns: 6,
        aiWickets: 1,
        aiBalls: 5,
        playerFours: 2,
        playerSixes: 0,
        superOverPlayed: false,
        superOverRounds: 0,
        durationMs: 25000,
      },
    });

    // Idempotent duplicate protection
    data = applyCompletedMatchToData(data, {
      matchId: 'm1',
      difficulty: 'MEDIUM',
      config: DEFAULT_MATCH_RULES,
      playerFirstRole: 'BAT',
      playerScoringNumberCounts: { 4: 2 },
      gestureAttempts: 4,
      gestureSuccesses: 4,
      result: data.matchHistory[0].result,
    });

    saveAppData(data, mem);
    const reloaded = loadAppData(mem);

    expect(reloaded.profile.displayName).toBe('ViratTest');
    expect(reloaded.statistics.totalMatches).toBe(1);
    expect(reloaded.statistics.wins).toBe(1);
    expect(reloaded.statistics.highestScore).toBe(10);
    expect(reloaded.statistics.fours).toBe(2);
    expect(getAverageRunsPerInnings(reloaded.statistics)).toBe(10);
    expect(getFavouriteScoringNumbers(reloaded.statistics)[0]).toEqual({ number: 4, count: 2 });
  });
});
