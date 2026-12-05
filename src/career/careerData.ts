import type {
  CareerStageId,
  CareerState,
  Difficulty,
  MatchResultSummary,
  MatchRulesConfig,
  ProgressionState,
} from '../types';
import { DEFAULT_MATCH_RULES } from '../engine/gameRules';

export interface CareerStageDef {
  id: CareerStageId;
  name: string;
  tierLabel: string;
  difficulty: Difficulty;
  rules: MatchRulesConfig;
  winsRequiredToAdvance: number;
  nextStage: CareerStageId | null;
  description: string;
  rewardCoins: number;
}

export const CAREER_STAGES: CareerStageDef[] = [
  {
    id: 'GULLY',
    name: 'Gully Circuit',
    tierLabel: 'Beginner Stage',
    difficulty: 'EASY',
    rules: { ...DEFAULT_MATCH_RULES, ballsPerInnings: 6, wicketsPerInnings: 1 },
    winsRequiredToAdvance: 2,
    nextStage: 'CLUB',
    description: 'Master hand-tracking timing against Rookie Bot. Win 2 matches to unlock Club & District.',
    rewardCoins: 40,
  },
  {
    id: 'CLUB',
    name: 'Club & District',
    tierLabel: 'Intermediate Stage',
    difficulty: 'MEDIUM',
    rules: { ...DEFAULT_MATCH_RULES, ballsPerInnings: 6, wicketsPerInnings: 1 },
    winsRequiredToAdvance: 3,
    nextStage: 'PREMIER',
    description: 'Outsmart adaptive Club Pro tactics. Win 3 matches to earn Premier League promotion.',
    rewardCoins: 75,
  },
  {
    id: 'PREMIER',
    name: 'Premier & National',
    tierLabel: 'Advanced Stage',
    difficulty: 'HARD',
    rules: { ...DEFAULT_MATCH_RULES, ballsPerInnings: 12, wicketsPerInnings: 2 },
    winsRequiredToAdvance: 3,
    nextStage: null,
    description: 'Face Apex AI across 12-ball, 2-wicket championship fixtures.',
    rewardCoins: 120,
  },
];

export interface TournamentDef {
  id: string;
  name: string;
  subtitle: string;
  minCareerStage: CareerStageId;
  rounds: Array<{
    round: 1 | 2 | 3;
    label: string;
    difficulty: Difficulty;
    rules: MatchRulesConfig;
  }>;
  championCoins: number;
  championXp: number;
}

export const GULLY_KNOCKOUT_TOURNAMENT: TournamentDef = {
  id: 'gully-knockout-cup',
  name: 'Gully Knockout Cup',
  subtitle: '3-Match Knockout Bracket (QF → SF → Final)',
  minCareerStage: 'GULLY',
  rounds: [
    {
      round: 1,
      label: 'Quarter-Final vs Rookie Bot',
      difficulty: 'EASY',
      rules: { ...DEFAULT_MATCH_RULES, ballsPerInnings: 6, wicketsPerInnings: 1 },
    },
    {
      round: 2,
      label: 'Semi-Final vs Club Pro',
      difficulty: 'MEDIUM',
      rules: { ...DEFAULT_MATCH_RULES, ballsPerInnings: 6, wicketsPerInnings: 1 },
    },
    {
      round: 3,
      label: 'Grand Final vs Apex AI',
      difficulty: 'HARD',
      rules: { ...DEFAULT_MATCH_RULES, ballsPerInnings: 6, wicketsPerInnings: 1 },
    },
  ],
  championCoins: 150,
  championXp: 200,
};

export function createDefaultCareerState(): CareerState {
  return {
    currentStage: 'GULLY',
    unlockedStages: ['GULLY'],
    stageStats: {
      GULLY: { matches: 0, wins: 0, losses: 0, runs: 0 },
      CLUB: { matches: 0, wins: 0, losses: 0, runs: 0 },
      PREMIER: { matches: 0, wins: 0, losses: 0, runs: 0 },
    },
    tournaments: {
      [GULLY_KNOCKOUT_TOURNAMENT.id]: {
        id: GULLY_KNOCKOUT_TOURNAMENT.id,
        status: 'NOT_STARTED',
        currentRound: 1,
        winsInRun: 0,
        championshipsWon: 0,
      },
    },
  };
}

export function applyCareerMatchResult(params: {
  career: CareerState;
  progression: ProgressionState;
  stageId: CareerStageId;
  result: MatchResultSummary;
}): { career: CareerState; progression: ProgressionState } {
  const { career, progression, stageId, result } = params;
  const prevStage = career.stageStats[stageId];
  const isWin = result.winner === 'PLAYER';
  const isLoss = result.winner === 'AI';

  const nextStats = {
    ...career.stageStats,
    [stageId]: {
      matches: prevStage.matches + 1,
      wins: prevStage.wins + (isWin ? 1 : 0),
      losses: prevStage.losses + (isLoss ? 1 : 0),
      runs: prevStage.runs + result.playerRuns,
    },
  };

  let currentStage = career.currentStage;
  const unlocked = new Set<CareerStageId>(career.unlockedStages);
  const badges = new Set<string>(progression.badges);
  let coins = progression.coins;
  const claimed = new Set<string>(progression.claimedRewardIds);

  const stageDef = CAREER_STAGES.find((s) => s.id === stageId);
  if (stageDef && stageDef.nextStage && nextStats[stageId].wins >= stageDef.winsRequiredToAdvance) {
    unlocked.add(stageDef.nextStage);
    currentStage = stageDef.nextStage;

    const unlockRewardKey = `career_unlock:${stageDef.nextStage}`;
    if (!claimed.has(unlockRewardKey)) {
      claimed.add(unlockRewardKey);
      coins += stageDef.rewardCoins;
      if (stageDef.nextStage === 'CLUB') badges.add('CLUB_PROMOTION');
      if (stageDef.nextStage === 'PREMIER') badges.add('PREMIER_STAR');
    }
  }

  return {
    career: {
      ...career,
      currentStage,
      unlockedStages: Array.from(unlocked),
      stageStats: nextStats,
    },
    progression: {
      ...progression,
      coins,
      badges: Array.from(badges),
      claimedRewardIds: Array.from(claimed),
    },
  };
}

export function applyTournamentMatchResult(params: {
  career: CareerState;
  progression: ProgressionState;
  tournamentId: string;
  result: MatchResultSummary;
  matchId: string;
}): { career: CareerState; progression: ProgressionState } {
  const { career, progression, tournamentId, result, matchId } = params;
  const existing = career.tournaments[tournamentId] ?? createDefaultCareerState().tournaments[GULLY_KNOCKOUT_TOURNAMENT.id];

  if (result.winner === 'PLAYER') {
    const nextWins = existing.winsInRun + 1;
    if (existing.currentRound >= 3) {
      // Won Grand Final!
      const claimKey = `tournament_win:${tournamentId}:${matchId}`;
      const alreadyClaimed = progression.claimedRewardIds.includes(claimKey);
      const nextXp = alreadyClaimed
        ? progression.xp
        : progression.xp + GULLY_KNOCKOUT_TOURNAMENT.championXp;
      return {
        career: {
          ...career,
          tournaments: {
            ...career.tournaments,
            [tournamentId]: {
              ...existing,
              status: 'WON',
              currentRound: 3,
              winsInRun: 3,
              championshipsWon: existing.championshipsWon + 1,
            },
          },
        },
        progression: {
          ...progression,
          xp: nextXp,
          level: 1 + Math.floor(nextXp / 200),
          coins: alreadyClaimed
            ? progression.coins
            : progression.coins + GULLY_KNOCKOUT_TOURNAMENT.championCoins,
          badges: Array.from(new Set([...progression.badges, 'CUP_CHAMPION'])),
          claimedRewardIds: alreadyClaimed
            ? progression.claimedRewardIds
            : [...progression.claimedRewardIds, claimKey],
        },
      };
    }

    return {
      career: {
        ...career,
        tournaments: {
          ...career.tournaments,
          [tournamentId]: {
            ...existing,
            status: 'IN_PROGRESS',
            currentRound: (existing.currentRound + 1) as 1 | 2 | 3,
            winsInRun: nextWins,
          },
        },
      },
      progression,
    };
  }

  // Draw keeps round; loss eliminates
  if (result.winner === 'DRAW') {
    return { career, progression };
  }

  return {
    career: {
      ...career,
      tournaments: {
        ...career.tournaments,
        [tournamentId]: {
          ...existing,
          status: 'ELIMINATED',
        },
      },
    },
    progression,
  };
}

export function restartTournament(career: CareerState, tournamentId: string): CareerState {
  const existing = career.tournaments[tournamentId] ?? createDefaultCareerState().tournaments[GULLY_KNOCKOUT_TOURNAMENT.id];
  return {
    ...career,
    tournaments: {
      ...career.tournaments,
      [tournamentId]: {
        ...existing,
        status: 'IN_PROGRESS',
        currentRound: 1,
        winsInRun: 0,
      },
    },
  };
}
