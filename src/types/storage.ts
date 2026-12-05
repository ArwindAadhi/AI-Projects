import type { Difficulty, GestureNumber, MatchResultSummary, MatchRulesConfig } from './game';
import type { CalibrationProfile } from './vision';

export type AppTheme = 'NIGHT_STADIUM' | 'ROYAL_IPL' | 'CYBER_TURF' | 'SUNSET_DERBY';

export type HandStyleId = 'CLASSIC' | 'GOLD_PRO' | 'CYBER_NEON' | 'CRIMSON_ACE';

export type AppScreen =
  | 'HOME'
  | 'MATCH_SETUP'
  | 'PRACTICE'
  | 'MATCH'
  | 'MULTIPLAYER'
  | 'RESULTS'
  | 'STATISTICS'
  | 'SETTINGS';

export interface PlayerProfile {
  id: string;
  displayName: string;
  avatarId: string;
  isGuest: boolean;
  createdAt: number;
}

export interface PlayerSettings {
  theme: AppTheme;
  handStyle: HandStyleId;
  soundEnabled: boolean;
  soundVolume: number; // 0 to 1
  spokenCountdown: boolean;
  voiceCommentary: boolean;
  hapticsEnabled: boolean;
  autoNextBall: boolean;
  captionsEnabled: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  mirrorCamera: boolean;
  preferredCameraId: string | null;
  manualFallbackEnabled: boolean;
  defaultDifficulty: Difficulty;
  defaultRules: MatchRulesConfig;
  countdownSpeedMs: number; // ms per beat (default 800ms)
}

export interface MatchHistoryRecord {
  matchId: string;
  playedAt: number;
  difficulty: Difficulty;
  config: MatchRulesConfig;
  result: MatchResultSummary;
  playerFirstRole: 'BAT' | 'BOWL';
}

export interface PlayerStatistics {
  totalMatches: number;
  wins: number;
  losses: number;
  draws: number;
  totalRuns: number;
  totalWicketsLost: number;
  totalWicketsTaken: number;
  totalBallsFaced: number;
  totalInningsBatted: number;
  highestScore: number;
  sixes: number;
  fours: number;
  numberUsageCounts: Record<GestureNumber, number>;
  gestureLockAttempts: number;
  gestureLockSuccesses: number;
  currentWinStreak: number;
  bestWinStreak: number;
}

export interface AnalyticsEvent {
  name: string;
  timestamp: number;
  payload?: Record<string, unknown>;
}

export interface PersistedAppData {
  profile: PlayerProfile;
  settings: PlayerSettings;
  statistics: PlayerStatistics;
  matchHistory: MatchHistoryRecord[];
  calibration: CalibrationProfile;
}
