import React from 'react';
import type { GestureNumber } from '../../types';

interface GestureIconProps {
  number: GestureNumber;
  size?: 'sm' | 'md' | 'lg';
  active?: boolean;
}

const GESTURE_DESCRIPTIONS: Record<GestureNumber, { label: string; hint: string }> = {
  0: { label: '0', hint: 'Closed Fist' },
  1: { label: '1', hint: 'Index Finger' },
  2: { label: '2', hint: 'Two Fingers' },
  3: { label: '3', hint: 'Three Fingers' },
  4: { label: '4', hint: 'Four Fingers' },
  5: { label: '5', hint: 'Open Palm' },
  6: { label: '6', hint: 'Thumb Only' },
};

export const GestureIcon: React.FC<GestureIconProps> = ({
  number,
  size = 'md',
  active = false,
}) => {
  const info = GESTURE_DESCRIPTIONS[number];
  const dims =
    size === 'sm'
      ? 'h-9 w-9 text-base'
      : size === 'lg'
        ? 'h-16 w-16 text-3xl'
        : 'h-12 w-12 text-xl';

  return (
    <div className="inline-flex flex-col items-center gap-1">
      <div
        className={`flex items-center justify-center rounded-xl font-display font-bold transition-all ${dims} ${
          active
            ? 'bg-emerald-400 text-navy-950 shadow-lg shadow-emerald-400/30 ring-2 ring-emerald-300'
            : 'bg-white/5 text-white ring-1 ring-white/15'
        }`}
      >
        {info.label}
      </div>
      {size !== 'sm' && (
        <span className="text-[10px] font-medium tracking-wide text-slate-400 uppercase">
          {info.hint}
        </span>
      )}
    </div>
  );
};

export function getGestureHint(num: GestureNumber): string {
  return GESTURE_DESCRIPTIONS[num].hint;
}
