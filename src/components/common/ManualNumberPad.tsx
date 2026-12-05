import React, { useEffect } from 'react';
import { Keyboard } from 'lucide-react';
import type { GestureNumber, MatchRulesConfig } from '../../types';
import { getActiveGestureSet } from '../../engine/gameRules';
import { getGestureHint } from './GestureIcon';

interface ManualNumberPadProps {
  config: MatchRulesConfig;
  selectedNumber: GestureNumber | null;
  disabled?: boolean;
  onSelect: (num: GestureNumber) => void;
  title?: string;
}

export const ManualNumberPad: React.FC<ManualNumberPadProps> = ({
  config,
  selectedNumber,
  disabled = false,
  onSelect,
  title = 'Manual Fallback Input (Tap or Press Keys)',
}) => {
  const numbers = getActiveGestureSet(config);

  useEffect(() => {
    if (disabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const parsed = Number(e.key);
      if (Number.isInteger(parsed) && numbers.includes(parsed as GestureNumber)) {
        onSelect(parsed as GestureNumber);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled, numbers, onSelect]);

  return (
    <div className="broadcast-card rounded-2xl p-3.5 sm:p-4">
      <div className="mb-2.5 flex items-center justify-between text-xs text-slate-300">
        <span className="inline-flex items-center gap-1.5 font-semibold tracking-wide uppercase">
          <Keyboard className="h-3.5 w-3.5 text-emerald-400" />
          {title}
        </span>
        <span className="text-[11px] text-slate-400">Keys: {numbers.join(', ')}</span>
      </div>

      <div className="grid grid-cols-5 sm:grid-cols-7 gap-2">
        {numbers.map((num) => {
          const isSelected = selectedNumber === num;
          return (
            <button
              key={num}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(num)}
              aria-label={`Select number ${num} (${getGestureHint(num)})`}
              aria-pressed={isSelected}
              className={`group flex flex-col items-center justify-center rounded-xl py-2.5 px-2 min-h-[54px] font-display transition-all focus:outline-none focus:ring-2 focus:ring-emerald-400 ${
                disabled
                  ? 'cursor-not-allowed opacity-45 bg-white/5 text-slate-400'
                  : isSelected
                    ? 'bg-emerald-400 text-navy-950 shadow-lg shadow-emerald-400/25 scale-[1.03]'
                    : 'bg-white/8 text-white hover:bg-white/15 active:scale-95 ring-1 ring-white/12'
              }`}
            >
              <span className="text-2xl font-bold leading-none">{num}</span>
              <span
                className={`mt-1 text-[9px] uppercase tracking-wider ${
                  isSelected ? 'text-navy-950/80 font-bold' : 'text-slate-400'
                }`}
              >
                {num === 0 ? 'Fist' : num === 6 ? 'Thumb' : `${num}F`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
