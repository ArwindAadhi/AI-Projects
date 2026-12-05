import type { AppTheme } from '../types';

export interface ThemeOption {
  id: AppTheme;
  name: string;
  tagline: string;
  swatches: [string, string, string];
}

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'NIGHT_STADIUM',
    name: 'Night Stadium',
    tagline: 'Navy & Electric Turf',
    swatches: ['#070c18', '#00e676', '#fbbf24'],
  },
  {
    id: 'ROYAL_IPL',
    name: 'Royal Floodlights',
    tagline: 'Deep Violet & Gold',
    swatches: ['#0c071c', '#fbbf24', '#e879f9'],
  },
  {
    id: 'CYBER_TURF',
    name: 'Cyber Turf',
    tagline: 'Obsidian & Neon Cyan',
    swatches: ['#040b10', '#22d3ee', '#a3e635'],
  },
  {
    id: 'SUNSET_DERBY',
    name: 'Sunset Derby',
    tagline: 'Crimson & Blaze Orange',
    swatches: ['#15080d', '#fb923c', '#f43f5e'],
  },
];
