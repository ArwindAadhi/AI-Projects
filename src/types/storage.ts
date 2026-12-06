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
  | 'CHALLENGES'
  | 'CAREER'
  | 'RESULTS'
  | 'STATISTICS'
  | 'SETTINGS';

export type CareerStageId = 'GULLY' | 'CLUB' | 'PREMIER';

export interface DailyChallengeItemState {
  id: string;
  progress: number;
  target: number;
  completed: boolean;
  claimed: boolean;
}

export interface DailyChallengesState {
  dateKey: string;
  items: DailyChallengeItemState[];
}

export interface ProgressionState {
  xp: number;
  level: number;
  coins: number;
  title: string;
  unlockedHandStyles: HandStyleId[];
  badges: string[];
  claimedRewardIds: string[];
}

export interface CareerStageStats {
  matches: number;
  wins: number;
  losses: number;
  runs: number;
}

export interface TournamentState {
  id: string;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'WON' | 'ELIMINATED';
  currentRound: 1 | 2 | 3; // 1: QF, 2: SF, 3: Final
  winsInRun: number;
  championshipsWon: number;
}

export interface CareerState {
  currentStage: CareerStageId;
  unlockedStages: CareerStageId[];
  stageStats: Record<CareerStageId, CareerStageStats>;
  tournaments: Record<string, TournamentState>;
}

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
  schemaVersion: number;
  onboardingCompleted: boolean;
  profile: PlayerProfile;
  settings: PlayerSettings;
  statistics: PlayerStatistics;
  matchHistory: MatchHistoryRecord[];
  calibration: CalibrationProfile;
  dailyChallenges: DailyChallengesState;
  progression: ProgressionState;
  career: CareerState;
}
