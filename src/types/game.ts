export type GestureNumber = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

export type ParticipantId = 'PLAYER' | 'AI';

export type CricketRole = 'BAT' | 'BOWL';

export type TossCall = 'ODD' | 'EVEN';

export type MatchLifecycleState =
  | 'LOBBY'
  | 'TOSS'
  | 'INNINGS_SETUP'
  | 'BALL_START'
  | 'LOCK_WINDOW'
  | 'RESOLVE'
  | 'BALL_RESULT'
  | 'INNINGS_BREAK'
  | 'MATCH_COMPLETE';

export interface MatchRulesConfig {
  /** Number of legal balls per innings (default 6; custom 6, 12, or 30). */
  ballsPerInnings: 6 | 12 | 30;
  /** Number of wickets per innings (default 1; custom 1..3). */
  wicketsPerInnings: 1 | 2 | 3;
  /** Default 1-5; optional 0 and 6 enabled consistently for both sides. */
  enableZero: boolean;
  enableSix: boolean;
  /** Maximum Super Over rounds before declaring a draw (default 2). */
  maxSuperOvers: number;
}

export type BallOutcomeType =
  | 'RUNS'
  | 'DOT'
  | 'WICKET'
  | 'BATTER_MISSED_DOT'
  | 'BOWLER_FORFEIT_REPLAY'
  | 'VOID_BOTH_MISSED';

export interface BallResolution {
  ballId: string;
  sequenceNumber: number;
  legalBallNumber: number | null;
  inningsNumber: number;
  isSuperOver: boolean;
  superOverRound: number;
  battingSide: ParticipantId;
  bowlingSide: ParticipantId;
  batterChoice: GestureNumber | null;
  bowlerChoice: GestureNumber | null;
  outcome: BallOutcomeType;
  runsScored: number;
  isWicket: boolean;
  consumesLegalBall: boolean;
  commentary: string;
  timestamp: number;
  aiDecisionLog?: AIDecisionLog;
}

export interface AIDecisionLog {
  difficulty: Difficulty;
  role: CricketRole;
  chosenNumber: GestureNumber;
  reason: string;
  chosenAt: number;
  seedValue: number;
}

export interface InningsState {
  inningsNumber: 1 | 2;
  isSuperOver: boolean;
  superOverRound: number;
  battingSide: ParticipantId;
  bowlingSide: ParticipantId;
  runs: number;
  wicketsLost: number;
  legalBallsBowled: number;
  allocatedBalls: number;
  maxWickets: number;
  target: number | null;
  isComplete: boolean;
  completionReason:
    | 'TARGET_CHASED'
    | 'ALL_OUT'
    | 'BALLS_COMPLETED'
    | null;
  balls: BallResolution[];
  fours: number;
  sixes: number;
  numberFrequency: Record<number, number>;
}

export interface TossState {
  caller: ParticipantId;
  call: TossCall | null;
  playerNumber: GestureNumber | null;
  aiNumber: GestureNumber | null;
  sum: number | null;
  winner: ParticipantId | null;
  winnerChoice: CricketRole | null;
  attempts: number;
}

export interface MatchResultSummary {
  winner: ParticipantId | 'DRAW';
  marginText: string;
  reason: 'CHASE_SUCCESS' | 'DEFENDED_TARGET' | 'TIE_MAX_SUPER_OVERS';
  playerRuns: number;
  playerWickets: number;
  playerBalls: number;
  aiRuns: number;
  aiWickets: number;
  aiBalls: number;
  playerFours: number;
  playerSixes: number;
  superOverPlayed: boolean;
  superOverRounds: number;
  durationMs: number;
}

export interface MatchState {
  matchId: string;
  rulesetVersion: string;
  difficulty: Difficulty;
  config: MatchRulesConfig;
  lifecycle: MatchLifecycleState;
  startedAt: number;
  completedAt: number | null;
  toss: TossState;
  currentInningsIndex: number;
  innings: InningsState[];
  superOverRound: number;
  currentBallId: string | null;
  currentBallLockedPlayer: GestureNumber | null;
  currentBallLockedAI: GestureNumber | null;
  currentBallAIDecision: AIDecisionLog | null;
  lastResolution: BallResolution | null;
  result: MatchResultSummary | null;
  consecutivePlayerMisses: number;
  consecutiveAIMisses: number;
}
