import React from 'react';
import type { GestureNumber, HandStyleId } from '../../types';

interface HandIllustrationProps {
  number: GestureNumber | null;
  handStyle?: HandStyleId;
  side?: 'PLAYER' | 'AI';
  revealed?: boolean;
  suspense?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const STYLE_COLORS: Record<HandStyleId, { fill: string; stroke: string; glow: string }> = {
  CLASSIC: { fill: '#10b981', stroke: '#a7f3d0', glow: 'rgba(16, 185, 129, 0.28)' },
  GOLD_PRO: { fill: '#fbbf24', stroke: '#fef08a', glow: 'rgba(251, 191, 36, 0.34)' },
  CYBER_NEON: { fill: '#22d3ee', stroke: '#a5f3fc', glow: 'rgba(34, 211, 238, 0.34)' },
  CRIMSON_ACE: { fill: '#fb7185', stroke: '#fecdd3', glow: 'rgba(251, 113, 133, 0.34)' },
};

/**
 * Consistent vector hand illustration for numbers 0-6 (used for both player & AI reveal).
 */
export const HandIllustration: React.FC<HandIllustrationProps> = ({
  number,
  handStyle = 'CLASSIC',
  side = 'PLAYER',
  revealed = true,
  suspense = false,
  size = 'md',
}) => {
  const dims =
    size === 'sm' ? 'h-12 w-12' : size === 'lg' ? 'h-24 w-24' : 'h-16 w-16';
  const palette =
    side === 'AI' && handStyle === 'CLASSIC'
      ? { fill: '#fbbf24', stroke: '#fde68a', glow: 'rgba(251, 191, 36, 0.25)' }
      : STYLE_COLORS[handStyle];

  if (suspense || number === null || !revealed) {
    return (
      <div
        className={`relative mx-auto flex items-center justify-center rounded-2xl bg-white/5 ring-1 ring-white/15 ${dims} ${
          suspense ? 'animate-pulse' : ''
        }`}
        aria-label={suspense ? 'Revealing hand gesture' : 'No gesture'}
      >
        <span className="font-display text-2xl font-bold text-slate-400">
          {suspense ? '?' : '—'}
        </span>
      </div>
    );
  }

  // Finger extension map for 0..6
  const showThumb = number === 5 || number === 6;
  const showIndex = number >= 1 && number <= 5;
  const showMiddle = number >= 2 && number <= 5;
  const showRing = number >= 3 && number <= 5;
  const showPinky = number >= 4 && number <= 5;

  return (
    <div
      className={`relative mx-auto flex items-center justify-center rounded-2xl bg-white/[0.04] p-1.5 ring-1 ring-white/15 ${dims} ${
        side === 'AI' ? 'animate-hand-reveal' : 'animate-pop-score'
      }`}
      style={{ boxShadow: `0 0 22px -6px ${palette.glow}` }}
      aria-label={`Hand gesture showing ${number}`}
    >
      <svg viewBox="0 0 64 64" className="h-full w-full" fill="none">
        {/* Palm base */}
        <rect
          x="18"
          y="30"
          width="28"
          height="24"
          rx="10"
          fill={palette.fill}
          fillOpacity="0.24"
          stroke={palette.stroke}
          strokeWidth="2.4"
        />

        {/* Thumb */}
        {showThumb ? (
          <path
            d="M19 44 L9 33 C7 31 8 27 11 27 C13 27 15 29 19 34"
            fill={palette.fill}
            fillOpacity="0.32"
            stroke={palette.stroke}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M21 40 C24 37 29 38 30 42"
            stroke={palette.stroke}
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.7"
          />
        )}

        {/* Index */}
        {showIndex ? (
          <rect
            x="20"
            y="10"
            width="6"
            height="22"
            rx="3"
            fill={palette.fill}
            fillOpacity="0.34"
            stroke={palette.stroke}
            strokeWidth="2.2"
          />
        ) : (
          <rect
            x="20"
            y="26"
            width="6"
            height="8"
            rx="3"
            fill={palette.fill}
            fillOpacity="0.18"
            stroke={palette.stroke}
            strokeWidth="1.8"
            opacity="0.65"
          />
        )}

        {/* Middle */}
        {showMiddle ? (
          <rect
            x="27.5"
            y="7"
            width="6"
            height="25"
            rx="3"
            fill={palette.fill}
            fillOpacity="0.34"
            stroke={palette.stroke}
            strokeWidth="2.2"
          />
        ) : (
          <rect
            x="27.5"
            y="26"
            width="6"
            height="8"
            rx="3"
            fill={palette.fill}
            fillOpacity="0.18"
            stroke={palette.stroke}
            strokeWidth="1.8"
            opacity="0.65"
          />
        )}

        {/* Ring */}
        {showRing ? (
          <rect
            x="35"
            y="10"
            width="6"
            height="22"
            rx="3"
            fill={palette.fill}
            fillOpacity="0.34"
            stroke={palette.stroke}
            strokeWidth="2.2"
          />
        ) : (
          <rect
            x="35"
            y="26"
            width="6"
            height="8"
            rx="3"
            fill={palette.fill}
            fillOpacity="0.18"
            stroke={palette.stroke}
            strokeWidth="1.8"
            opacity="0.65"
          />
        )}

        {/* Pinky */}
        {showPinky ? (
          <rect
            x="42"
            y="15"
            width="5.5"
            height="17"
            rx="2.75"
            fill={palette.fill}
            fillOpacity="0.34"
            stroke={palette.stroke}
            strokeWidth="2.2"
          />
        ) : (
          <rect
            x="42"
            y="27"
            width="5.5"
            height="7"
            rx="2.75"
            fill={palette.fill}
            fillOpacity="0.18"
            stroke={palette.stroke}
            strokeWidth="1.8"
            opacity="0.65"
          />
        )}
      </svg>
    </div>
  );
};
