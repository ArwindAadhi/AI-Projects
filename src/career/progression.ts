import type { HandStyleId, MatchResultSummary, ProgressionState } from '../types';

export interface HandStyleUnlockDef {
  id: HandStyleId;
  name: string;
  costCoins: number;
  minLevel: number;
  description: string;
}

export const HAND_STYLE_CATALOGUE: HandStyleUnlockDef[] = [
  {
    id: 'CLASSIC',
    name: 'Classic Turf',
    costCoins: 0,
    minLevel: 1,
    description: 'Signature emerald stadium hand style.',
  },
  {
    id: 'GOLD_PRO',
    name: 'Championship Gold',
    costCoins: 60,
    minLevel: 2,
    description: 'Gilded pro-circuit hand silhouette.',
  },
  {
    id: 'CYBER_NEON',
    name: 'Cyber Neon',
    costCoins: 100,
    minLevel: 3,
    description: 'Electric cyan hologram hand style.',
  },
  {
    id: 'CRIMSON_ACE',
    name: 'Crimson Ace',
    costCoins: 150,
    minLevel: 4,
    description: 'High-contrast crimson striker style.',
  },
];

export const BADGE_DEFINITIONS: Array<{
  id: string;
  name: string;
  description: string;
}> = [
  { id: 'FIRST_WIN', name: 'First Victory', description: 'Win your first match.' },
  { id: 'BOUNDARY_KING', name: 'Boundary King', description: 'Hit 3+ boundaries in a match.' },
  { id: 'SUPER_OVER_HERO', name: 'Super Over Hero', description: 'Win a match decided by Super Over.' },
  { id: 'CLUB_PROMOTION', name: 'Club Pro', description: 'Unlock Club & District tier in Career.' },
  { id: 'PREMIER_STAR', name: 'Premier Star', description: 'Unlock Premier League tier in Career.' },
  { id: 'CUP_CHAMPION', name: 'Gully Cup Winner', description: 'Win the Gully Knockout Cup tournament.' },
];

export function createDefaultProgression(): ProgressionState {
  return {
    xp: 0,
    level: 1,
    coins: 0,
    title: 'Gully Rookie',
    unlockedHandStyles: ['CLASSIC'],
    badges: [],
    claimedRewardIds: [],
  };
}

export function getTitleForLevel(level: number): string {
  if (level >= 8) return 'National Legend';
  if (level >= 6) return 'Premier Captain';
  if (level >= 4) return 'District Star';
  if (level >= 2) return 'Club Striker';
  return 'Gully Rookie';
}

export function awardMatchProgression(
  progression: ProgressionState,
  result: MatchResultSummary,
  matchId: string
): ProgressionState {
  const claimKey = `match_xp:${matchId}`;
  if (progression.claimedRewardIds.includes(claimKey)) {
    return progression;
  }

  const baseXp = 25;
  const runXp = result.playerRuns * 2;
  const wicketXp = result.aiWickets * 15;
  const winBonusXp = result.winner === 'PLAYER' ? 50 : 0;
  const earnedXp = baseXp + runXp + wicketXp + winBonusXp;
  const earnedCoins = result.winner === 'PLAYER' ? 30 : 10;

  const nextXp = progression.xp + earnedXp;
  const nextLevel = 1 + Math.floor(nextXp / 200);
  const nextBadges = new Set(progression.badges);

  if (result.winner === 'PLAYER') {
    nextBadges.add('FIRST_WIN');
    if (result.superOverPlayed) {
      nextBadges.add('SUPER_OVER_HERO');
    }
  }
  if (result.playerFours + result.playerSixes >= 3) {
    nextBadges.add('BOUNDARY_KING');
  }

  return {
    ...progression,
    xp: nextXp,
    level: nextLevel,
    coins: progression.coins + earnedCoins,
    title: getTitleForLevel(nextLevel),
    badges: Array.from(nextBadges),
    claimedRewardIds: [...progression.claimedRewardIds, claimKey],
  };
}

export function unlockHandStyle(
  progression: ProgressionState,
  styleId: HandStyleId
): { ok: boolean; progression: ProgressionState; error?: string } {
  if (progression.unlockedHandStyles.includes(styleId)) {
    return { ok: true, progression };
  }
  const def = HAND_STYLE_CATALOGUE.find((s) => s.id === styleId);
  if (!def) {
    return { ok: false, progression, error: 'Unknown hand style.' };
  }
  if (progression.level < def.minLevel) {
    return { ok: false, progression, error: `Requires Level ${def.minLevel}.` };
  }
  if (progression.coins < def.costCoins) {
    return { ok: false, progression, error: `Needs ${def.costCoins} coins.` };
  }

  return {
    ok: true,
    progression: {
      ...progression,
      coins: progression.coins - def.costCoins,
      unlockedHandStyles: [...progression.unlockedHandStyles, styleId],
    },
  };
}
