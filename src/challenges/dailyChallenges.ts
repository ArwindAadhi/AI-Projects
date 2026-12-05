import type {
  DailyChallengeItemState,
  DailyChallengesState,
  MatchResultSummary,
  ProgressionState,
} from '../types';

export interface ChallengeDefinition {
  id: string;
  title: string;
  description: string;
  target: number;
  mode: 'SINGLE_MATCH' | 'CUMULATIVE';
  xpReward: number;
  coinReward: number;
}

export const CHALLENGE_CATALOGUE: ChallengeDefinition[] = [
  {
    id: 'SCORE_20_MATCH',
    title: 'Quickfire Twenty',
    description: 'Score 20 or more runs in a single match.',
    target: 20,
    mode: 'SINGLE_MATCH',
    xpReward: 75,
    coinReward: 40,
  },
  {
    id: 'HIT_3_BOUNDARIES',
    title: 'Boundary Hunter',
    description: 'Hit 3 fours or sixes across matches today.',
    target: 3,
    mode: 'CUMULATIVE',
    xpReward: 65,
    coinReward: 35,
  },
  {
    id: 'WIN_ONE_MATCH',
    title: 'Match Winner',
    description: 'Win 1 match against any AI opponent today.',
    target: 1,
    mode: 'CUMULATIVE',
    xpReward: 80,
    coinReward: 50,
  },
  {
    id: 'TAKE_2_WICKETS',
    title: 'Strike Bowler',
    description: 'Take 2 wickets today.',
    target: 2,
    mode: 'CUMULATIVE',
    xpReward: 70,
    coinReward: 35,
  },
  {
    id: 'UNBEATEN_WIN',
    title: 'Untouchable',
    description: 'Win a match without losing a wicket.',
    target: 1,
    mode: 'SINGLE_MATCH',
    xpReward: 120,
    coinReward: 80,
  },
];

export function getDailyDateKey(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function generateDailyChallenges(dateKey = getDailyDateKey()): DailyChallengesState {
  const seed = hashString(dateKey);
  const pool = [...CHALLENGE_CATALOGUE];
  const picked: ChallengeDefinition[] = [];

  for (let i = 0; i < 3 && pool.length > 0; i += 1) {
    const idx = (seed + i * 7) % pool.length;
    picked.push(pool.splice(idx, 1)[0]);
  }

  return {
    dateKey,
    items: picked.map((def) => ({
      id: def.id,
      progress: 0,
      target: def.target,
      completed: false,
      claimed: false,
    })),
  };
}

export function ensureDailyChallengesCurrent(
  state: DailyChallengesState | undefined,
  now = Date.now()
): DailyChallengesState {
  const today = getDailyDateKey(now);
  if (!state || state.dateKey !== today || !Array.isArray(state.items) || state.items.length === 0) {
    return generateDailyChallenges(today);
  }
  return state;
}

export function getChallengeDefinition(id: string): ChallengeDefinition | undefined {
  return CHALLENGE_CATALOGUE.find((c) => c.id === id);
}

export function updateDailyChallengesFromMatch(
  state: DailyChallengesState,
  result: MatchResultSummary,
  now = Date.now()
): DailyChallengesState {
  const current = ensureDailyChallengesCurrent(state, now);

  const items: DailyChallengeItemState[] = current.items.map((item) => {
    if (item.completed) return item;

    let nextProgress = item.progress;
    const boundaries = result.playerFours + result.playerSixes;

    switch (item.id) {
      case 'SCORE_20_MATCH':
        nextProgress = Math.max(item.progress, Math.min(item.target, result.playerRuns));
        break;
      case 'HIT_3_BOUNDARIES':
        nextProgress = Math.min(item.target, item.progress + boundaries);
        break;
      case 'WIN_ONE_MATCH':
        if (result.winner === 'PLAYER') {
          nextProgress = Math.min(item.target, item.progress + 1);
        }
        break;
      case 'TAKE_2_WICKETS':
        nextProgress = Math.min(item.target, item.progress + result.aiWickets);
        break;
      case 'UNBEATEN_WIN':
        if (result.winner === 'PLAYER' && result.playerWickets === 0) {
          nextProgress = 1;
        }
        break;
      default:
        break;
    }

    return {
      ...item,
      progress: nextProgress,
      completed: nextProgress >= item.target,
    };
  });

  return {
    ...current,
    items,
  };
}

export function claimDailyChallengeReward(params: {
  challenges: DailyChallengesState;
  progression: ProgressionState;
  challengeId: string;
}): {
  claimed: boolean;
  challenges: DailyChallengesState;
  progression: ProgressionState;
} {
  const { challenges, progression, challengeId } = params;
  const claimKey = `daily:${challenges.dateKey}:${challengeId}`;

  // Prevent duplicate claims
  if (progression.claimedRewardIds.includes(claimKey)) {
    return { claimed: false, challenges, progression };
  }

  const targetItem = challenges.items.find((i) => i.id === challengeId);
  const def = getChallengeDefinition(challengeId);
  if (!targetItem || !targetItem.completed || targetItem.claimed || !def) {
    return { claimed: false, challenges, progression };
  }

  const nextItems = challenges.items.map((i) =>
    i.id === challengeId ? { ...i, claimed: true } : i
  );
  const nextXp = progression.xp + def.xpReward;
  const nextLevel = 1 + Math.floor(nextXp / 200);

  return {
    claimed: true,
    challenges: { ...challenges, items: nextItems },
    progression: {
      ...progression,
      xp: nextXp,
      level: nextLevel,
      coins: progression.coins + def.coinReward,
      claimedRewardIds: [...progression.claimedRewardIds, claimKey],
    },
  };
}
