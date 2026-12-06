import { describe, expect, it } from 'vitest';
import { DEFAULT_MATCH_RULES } from '../../engine/gameRules';
import {
  CURRENT_SCHEMA_VERSION,
  applyCompletedMatchToData,
  createDefaultPersistedData,
  getAverageRunsPerInnings,
  getFavouriteScoringNumbers,
  loadAppData,
  loadAppDataWithReport,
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
    expect(reloaded.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
  });

  it('migrates legacy v1 payloads cleanly without wiping existing stats', () => {
    const mem = createMemoryStorage();
    const legacyV1 = {
      profile: { id: 'legacy_1', displayName: 'Legacy\u202EHero', avatarId: 'pro', isGuest: true, createdAt: 1000 },
      statistics: { totalMatches: 5, wins: 3, totalRuns: 45 },
      matchHistory: [],
    };
    mem.setItem('hand_cricket_live_v1', JSON.stringify(legacyV1));

    const report = loadAppDataWithReport(mem);
    expect(report.migratedFromVersion).toBe(1);
    expect(report.futureSchemaDetected).toBe(false);
    expect(report.data.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(report.data.statistics.totalMatches).toBe(5);
    expect(report.data.statistics.wins).toBe(3);
    expect(report.data.onboardingCompleted).toBe(true);
    expect(report.data.profile.displayName).toBe('LegacyHero');
  });

  it('protects newer future-schema storage from being overwritten', () => {
    const mem = createMemoryStorage();
    const futureRaw = JSON.stringify({
      schemaVersion: 999,
      profile: { displayName: 'FuturePlayer' },
    });
    mem.setItem('hand_cricket_live_v1', futureRaw);

    const report = loadAppDataWithReport(mem);
    expect(report.futureSchemaDetected).toBe(true);

    saveAppData(report.data, mem, { skipIfFutureSchemaLocked: report.futureSchemaDetected });
    expect(mem.getItem('hand_cricket_live_v1')).toBe(futureRaw);
  });

  it('backs up corrupted JSON instead of throwing', () => {
    const mem = createMemoryStorage();
    mem.setItem('hand_cricket_live_v1', '{broken-json');

    const report = loadAppDataWithReport(mem);
    expect(report.corruptedRawDetected).toBe(true);
    expect(mem.getItem('hand_cricket_live_corrupt_backup_v1')).toBe('{broken-json');
  });
});
