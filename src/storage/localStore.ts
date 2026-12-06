import type {
  CalibrationProfile,
  CareerStageId,
  Difficulty,
  GestureNumber,
  MatchHistoryRecord,
  MatchResultSummary,
  MatchRulesConfig,
  PersistedAppData,
  PlayerProfile,
  PlayerSettings,
  PlayerStatistics,
} from '../types';
import { DEFAULT_MATCH_RULES, normalizeRulesConfig } from '../engine/gameRules';
import {
  ensureDailyChallengesCurrent,
  generateDailyChallenges,
  updateDailyChallengesFromMatch,
} from '../challenges/dailyChallenges';
import { awardMatchProgression, createDefaultProgression } from '../career/progression';
import {
  applyCareerMatchResult,
  applyTournamentMatchResult,
  createDefaultCareerState,
} from '../career/careerData';
import {
  loadLatestSnapshotFromIndexedDb,
  loadMatchHistoryFromIndexedDb,
  saveMatchHistoryToIndexedDb,
  syncAppSnapshotToIndexedDb,
} from './indexedDbStore';
import { sanitizeDisplayName } from '../utils/sanitize';

export const CURRENT_SCHEMA_VERSION = 2;
const STORAGE_KEY = 'hand_cricket_live_v1';
const BACKUP_CORRUPT_KEY = 'hand_cricket_live_corrupt_backup_v1';

export interface LoadAppDataReport {
  data: PersistedAppData;
  migratedFromVersion: number | null;
  futureSchemaDetected: boolean;
  recoveredFromBackup: boolean;
  corruptedRawDetected: boolean;
}

export function createDefaultProfile(): PlayerProfile {
  return {
    id: `player_${Math.random().toString(36).slice(2, 10)}`,
    displayName: 'Striker',
    avatarId: 'cricket-pro',
    isGuest: true,
    createdAt: Date.now(),
  };
}

export function createDefaultSettings(): PlayerSettings {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return {
    theme: 'NIGHT_STADIUM',
    handStyle: 'CLASSIC',
    soundEnabled: true,
    soundVolume: 0.75,
    spokenCountdown: true,
    voiceCommentary: true,
    hapticsEnabled: true,
    autoNextBall: true,
    captionsEnabled: true,
    reducedMotion: prefersReducedMotion,
    highContrast: false,
    mirrorCamera: true,
    preferredCameraId: null,
    manualFallbackEnabled: false,
    defaultDifficulty: 'MEDIUM',
    defaultRules: { ...DEFAULT_MATCH_RULES },
    countdownSpeedMs: 850,
  };
}

export function createDefaultStatistics(): PlayerStatistics {
  return {
    totalMatches: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    totalRuns: 0,
    totalWicketsLost: 0,
    totalWicketsTaken: 0,
    totalBallsFaced: 0,
    totalInningsBatted: 0,
    highestScore: 0,
    sixes: 0,
    fours: 0,
    numberUsageCounts: {
      0: 0,
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
      6: 0,
    },
    gestureLockAttempts: 0,
    gestureLockSuccesses: 0,
    currentWinStreak: 0,
    bestWinStreak: 0,
  };
}

export function createDefaultCalibration(): CalibrationProfile {
  return {
    completed: false,
    skipped: false,
    calibratedAt: null,
    openPalmSpan: null,
    fistCompactness: null,
    thumbExtensionThreshold: 0.55,
    fingerExtensionThreshold: 0.62,
    testedNumbers: {},
  };
}

export function createDefaultPersistedData(): PersistedAppData {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    onboardingCompleted: false,
    profile: createDefaultProfile(),
    settings: createDefaultSettings(),
    statistics: createDefaultStatistics(),
    matchHistory: [],
    calibration: createDefaultCalibration(),
    dailyChallenges: generateDailyChallenges(),
    progression: createDefaultProgression(),
    career: createDefaultCareerState(),
  };
}

export function normalizePersistedPayload(
  parsed: Partial<PersistedAppData>,
  defaults: PersistedAppData = createDefaultPersistedData()
): PersistedAppData {
  const stats = {
    ...defaults.statistics,
    ...parsed.statistics,
    numberUsageCounts: {
      ...defaults.statistics.numberUsageCounts,
      ...(parsed.statistics?.numberUsageCounts ?? {}),
    },
  };
  const matchHistory = Array.isArray(parsed.matchHistory) ? parsed.matchHistory.slice(0, 50) : [];
  const calibration = {
    ...defaults.calibration,
    ...parsed.calibration,
    testedNumbers: {
      ...defaults.calibration.testedNumbers,
      ...(parsed.calibration?.testedNumbers ?? {}),
    },
  };

  // Returning players from v1 (unversioned) with any prior activity skip onboarding automatically
  const hasExistingProgress =
    stats.totalMatches > 0 ||
    matchHistory.length > 0 ||
    calibration.completed ||
    calibration.skipped ||
    (parsed.progression?.xp ?? 0) > 0;

  const onboardingCompleted =
    typeof parsed.onboardingCompleted === 'boolean'
      ? parsed.onboardingCompleted
      : hasExistingProgress;

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    onboardingCompleted,
    profile: {
      ...defaults.profile,
      ...parsed.profile,
      displayName: sanitizeDisplayName(parsed.profile?.displayName, defaults.profile.displayName),
    },
    settings: {
      ...defaults.settings,
      ...parsed.settings,
      defaultRules: normalizeRulesConfig(parsed.settings?.defaultRules),
    },
    statistics: stats,
    matchHistory,
    calibration,
    dailyChallenges: ensureDailyChallengesCurrent(parsed.dailyChallenges),
    progression: {
      ...defaults.progression,
      ...parsed.progression,
      unlockedHandStyles: parsed.progression?.unlockedHandStyles ?? defaults.progression.unlockedHandStyles,
      badges: parsed.progression?.badges ?? defaults.progression.badges,
      claimedRewardIds: parsed.progression?.claimedRewardIds ?? defaults.progression.claimedRewardIds,
    },
    career: {
      ...defaults.career,
      ...parsed.career,
      stageStats: {
        ...defaults.career.stageStats,
        ...(parsed.career?.stageStats ?? {}),
      },
      tournaments: {
        ...defaults.career.tournaments,
        ...(parsed.career?.tournaments ?? {}),
      },
    },
  };
}

export interface StorageBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageBackend | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadAppDataWithReport(
  storage: StorageBackend | null = getDefaultStorage()
): LoadAppDataReport {
  const defaults = createDefaultPersistedData();
  if (!storage) {
    return {
      data: defaults,
      migratedFromVersion: null,
      futureSchemaDetected: false,
      recoveredFromBackup: false,
      corruptedRawDetected: false,
    };
  }

  let raw: string | null = null;
  try {
    raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        data: defaults,
        migratedFromVersion: null,
        futureSchemaDetected: false,
        recoveredFromBackup: false,
        corruptedRawDetected: false,
      };
    }

    const parsed = JSON.parse(raw) as Partial<PersistedAppData> | null;
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid persisted root payload');
    }

    const rawVersion = typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1;

    // Protect player progress against overwriting data written by a newer app build
    if (rawVersion > CURRENT_SCHEMA_VERSION) {
      return {
        data: { ...defaults, onboardingCompleted: true },
        migratedFromVersion: null,
        futureSchemaDetected: true,
        recoveredFromBackup: false,
        corruptedRawDetected: false,
      };
    }

    const normalized = normalizePersistedPayload(parsed, defaults);
    return {
      data: normalized,
      migratedFromVersion: rawVersion < CURRENT_SCHEMA_VERSION ? rawVersion : null,
      futureSchemaDetected: false,
      recoveredFromBackup: false,
      corruptedRawDetected: false,
    };
  } catch {
    if (raw) {
      try {
        storage.setItem(BACKUP_CORRUPT_KEY, raw);
      } catch {
        // Ignore quota errors
      }
    }
    return {
      data: defaults,
      migratedFromVersion: null,
      futureSchemaDetected: false,
      recoveredFromBackup: false,
      corruptedRawDetected: Boolean(raw),
    };
  }
}

export function loadAppData(storage: StorageBackend | null = getDefaultStorage()): PersistedAppData {
  return loadAppDataWithReport(storage).data;
}

export function saveAppData(
  data: PersistedAppData,
  storage: StorageBackend | null = getDefaultStorage(),
  options: { skipIfFutureSchemaLocked?: boolean } = {}
): void {
  if (!storage || options.skipIfFutureSchemaLocked) return;
  const payload: PersistedAppData = {
    ...data,
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };
  try {
    // Write to backup/primary safely without throwing
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    void syncAppSnapshotToIndexedDb(payload);
  } catch {
    // Ignore quota errors gracefully
  }
}

function scoreProgressWeight(data: PersistedAppData): number {
  return (
    data.statistics.totalMatches * 100 +
    data.matchHistory.length * 25 +
    data.progression.xp +
    (data.calibration.completed ? 10 : 0)
  );
}

/**
 * Attempts non-destructive recovery from IndexedDB when primary LocalStorage
 * was cleared or corrupted while IndexedDB still holds valid player history.
 */
export async function recoverAppDataFromIndexedDbIfNeeded(
  current: PersistedAppData
): Promise<PersistedAppData | null> {
  const currentWeight = scoreProgressWeight(current);
  if (currentWeight > 0) return null;

  const [snapshot, idbMatches] = await Promise.all([
    loadLatestSnapshotFromIndexedDb(),
    loadMatchHistoryFromIndexedDb(50),
  ]);

  if (snapshot) {
    const rawVersion = typeof snapshot.schemaVersion === 'number' ? snapshot.schemaVersion : 1;
    if (rawVersion > CURRENT_SCHEMA_VERSION) {
      return null;
    }
    const candidate = normalizePersistedPayload(snapshot);
    if (candidate.matchHistory.length === 0 && idbMatches.length > 0) {
      candidate.matchHistory = idbMatches;
    }
    if (scoreProgressWeight(candidate) > currentWeight) {
      return candidate;
    }
  } else if (idbMatches.length > 0) {
    return {
      ...current,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      onboardingCompleted: true,
      matchHistory: idbMatches,
    };
  }

  return null;
}

export interface RecordMatchStatsInput {
  matchId: string;
  difficulty: Difficulty;
  config: MatchRulesConfig;
  result: MatchResultSummary;
  playerFirstRole: 'BAT' | 'BOWL';
  playerScoringNumberCounts: Partial<Record<GestureNumber, number>>;
  gestureAttempts: number;
  gestureSuccesses: number;
  playedAt?: number;
  careerStageId?: CareerStageId | null;
  tournamentId?: string | null;
}

export function applyCompletedMatchToData(
  current: PersistedAppData,
  input: RecordMatchStatsInput
): PersistedAppData {
  // Prevent duplicate match recording
  if (current.matchHistory.some((m) => m.matchId === input.matchId)) {
    return current;
  }

  const prev = current.statistics;
  const isWin = input.result.winner === 'PLAYER';
  const isLoss = input.result.winner === 'AI';
  const isDraw = input.result.winner === 'DRAW';

  const nextStreak = isWin ? prev.currentWinStreak + 1 : isLoss ? 0 : prev.currentWinStreak;

  const nextNumberCounts = { ...prev.numberUsageCounts };
  for (const key of [0, 1, 2, 3, 4, 5, 6] as GestureNumber[]) {
    nextNumberCounts[key] =
      (nextNumberCounts[key] ?? 0) + (input.playerScoringNumberCounts[key] ?? 0);
  }

  const nextStats: PlayerStatistics = {
    totalMatches: prev.totalMatches + 1,
    wins: prev.wins + (isWin ? 1 : 0),
    losses: prev.losses + (isLoss ? 1 : 0),
    draws: prev.draws + (isDraw ? 1 : 0),
    totalRuns: prev.totalRuns + input.result.playerRuns,
    totalWicketsLost: prev.totalWicketsLost + input.result.playerWickets,
    totalWicketsTaken: prev.totalWicketsTaken + input.result.aiWickets,
    totalBallsFaced: prev.totalBallsFaced + input.result.playerBalls,
    totalInningsBatted: prev.totalInningsBatted + (input.result.playerBalls > 0 || input.result.playerWickets > 0 ? 1 : 0),
    highestScore: Math.max(prev.highestScore, input.result.playerRuns),
    sixes: prev.sixes + input.result.playerSixes,
    fours: prev.fours + input.result.playerFours,
    numberUsageCounts: nextNumberCounts,
    gestureLockAttempts: prev.gestureLockAttempts + input.gestureAttempts,
    gestureLockSuccesses: prev.gestureLockSuccesses + input.gestureSuccesses,
    currentWinStreak: nextStreak,
    bestWinStreak: Math.max(prev.bestWinStreak, nextStreak),
  };

  const record: MatchHistoryRecord = {
    matchId: input.matchId,
    playedAt: input.playedAt ?? Date.now(),
    difficulty: input.difficulty,
    config: input.config,
    result: input.result,
    playerFirstRole: input.playerFirstRole,
  };

  void saveMatchHistoryToIndexedDb(record);

  const nextChallenges = updateDailyChallengesFromMatch(
    current.dailyChallenges,
    input.result,
    input.playedAt ?? Date.now()
  );

  let nextProgression = awardMatchProgression(
    current.progression,
    input.result,
    input.matchId
  );
  let nextCareer = current.career;

  if (input.careerStageId) {
    const careerRes = applyCareerMatchResult({
      career: nextCareer,
      progression: nextProgression,
      stageId: input.careerStageId,
      result: input.result,
    });
    nextCareer = careerRes.career;
    nextProgression = careerRes.progression;
  }

  if (input.tournamentId) {
    const tournRes = applyTournamentMatchResult({
      career: nextCareer,
      progression: nextProgression,
      tournamentId: input.tournamentId,
      result: input.result,
      matchId: input.matchId,
    });
    nextCareer = tournRes.career;
    nextProgression = tournRes.progression;
  }

  return {
    ...current,
    statistics: nextStats,
    matchHistory: [record, ...current.matchHistory].slice(0, 50),
    dailyChallenges: nextChallenges,
    progression: nextProgression,
    career: nextCareer,
  };
}

export function getAverageRunsPerInnings(stats: PlayerStatistics): number {
  if (stats.totalInningsBatted === 0) return 0;
  return Number((stats.totalRuns / stats.totalInningsBatted).toFixed(1));
}

export function getFavouriteScoringNumbers(
  stats: PlayerStatistics
): Array<{ number: GestureNumber; count: number }> {
  return ([1, 2, 3, 4, 5, 6, 0] as GestureNumber[])
    .map((num) => ({ number: num, count: stats.numberUsageCounts[num] ?? 0 }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count);
}
