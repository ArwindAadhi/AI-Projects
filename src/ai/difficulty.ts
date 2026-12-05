import type { Difficulty } from '../types';

export interface DifficultyProfile {
  id: Difficulty;
  name: string;
  tagline: string;
  avatarLabel: string;
  description: string;
}

export const DIFFICULTY_PROFILES: Record<Difficulty, DifficultyProfile> = {
  EASY: {
    id: 'EASY',
    name: 'Rookie Bot',
    tagline: 'Casual Gully Bowler',
    avatarLabel: 'RB',
    description: 'Mostly random picks with a gentle bias toward smaller numbers. Great for warming up.',
  },
  MEDIUM: {
    id: 'MEDIUM',
    name: 'Club Pro',
    tagline: 'Adaptive Tactician',
    avatarLabel: 'CP',
    description: 'Tracks your recent favourite numbers and avoids obvious patterns while keeping fair variety.',
  },
  HARD: {
    id: 'HARD',
    name: 'Apex AI',
    tagline: 'Championship Strategist',
    avatarLabel: 'AX',
    description: 'Reads sequences, post-six/post-wicket habits, and match pressure with smart unpredictability.',
  },
};
