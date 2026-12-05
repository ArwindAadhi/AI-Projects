import React from 'react';

export const WicketShatterOverlay: React.FC = () => {
  return (
    <div
      className="pointer-events-none flex flex-col items-center justify-center gap-1 py-1"
      aria-hidden="true"
    >
      <svg viewBox="0 0 120 56" className="h-14 w-28 overflow-visible">
        {/* Impact burst */}
        <circle
          cx="60"
          cy="34"
          r="14"
          fill="rgba(255,59,92,0.22)"
          className="animate-six-shockwave"
        />
        {/* Left stump */}
        <rect
          x="36"
          y="14"
          width="5"
          height="36"
          rx="2"
          fill="#fca5a5"
          className="animate-stump-left"
        />
        {/* Middle stump */}
        <rect
          x="57.5"
          y="12"
          width="5"
          height="38"
          rx="2"
          fill="#ff3b5c"
          className="animate-stump-mid"
        />
        {/* Right stump */}
        <rect
          x="79"
          y="14"
          width="5"
          height="36"
          rx="2"
          fill="#fca5a5"
          className="animate-stump-right"
        />
        {/* Flying bails */}
        <rect
          x="38"
          y="8"
          width="18"
          height="3.5"
          rx="1.5"
          fill="#fde047"
          className="animate-bail-left"
        />
        <rect
          x="64"
          y="8"
          width="18"
          height="3.5"
          rx="1.5"
          fill="#fde047"
          className="animate-bail-right"
        />
      </svg>
    </div>
  );
};
