import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  compactOnMobile?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  compact = false,
  compactOnMobile = false,
}) => {
  return (
    <div className="flex items-center gap-2 sm:gap-3 select-none">
      <div className="relative flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600 shadow-lg shadow-emerald-500/25 ring-1 ring-white/20">
        <svg
          viewBox="0 0 36 36"
          className="h-6 w-6 sm:h-7 sm:w-7 text-navy-950"
          fill="none"
          aria-hidden="true"
        >
          {/* Cricket stumps + hand gesture palm motif */}
          <rect x="8" y="8" width="2.8" height="20" rx="1.4" fill="currentColor" opacity="0.35" />
          <rect x="16.6" y="7" width="2.8" height="21" rx="1.4" fill="currentColor" opacity="0.35" />
          <rect x="25.2" y="8" width="2.8" height="20" rx="1.4" fill="currentColor" opacity="0.35" />
          {/* Raised hand showing 1/victory */}
          <path
            d="M14 27V16.5a1.6 1.6 0 0 1 3.2 0V20m0-8.5a1.6 1.6 0 0 1 3.2 0V20m0-4.5a1.5 1.5 0 0 1 3 0v7.8c0 3.2-2.2 5.2-5.4 5.2h-1.8c-2.6 0-4.2-1.7-4.2-4.3V19.5a1.5 1.5 0 0 1 2 0"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="absolute -top-1 -right-1 flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-400 ring-2 ring-[#070c18]" />
        </span>
      </div>

      {!compact && (
        <div
          className={`${compactOnMobile ? 'hidden sm:block ' : ''}leading-tight min-w-0`}
        >
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="font-display text-[13px] sm:text-xl font-bold tracking-wider text-white uppercase whitespace-nowrap">
              Hand Cricket
            </span>
            <span className="rounded-md bg-emerald-400/15 px-1.5 py-0.5 font-display text-[10px] sm:text-[11px] font-bold tracking-widest text-emerald-400 ring-1 ring-emerald-400/40 shrink-0">
              LIVE
            </span>
          </div>
          <p className="hidden sm:block text-[11px] font-medium tracking-wide text-slate-400">
            SHOW IT · REVEAL · PLAY AGAIN
          </p>
        </div>
      )}
    </div>
  );
};
