import React, { useState } from 'react';
import { Download, RefreshCw, Share, WifiOff, X } from 'lucide-react';
import type { PwaState } from '../../pwa/usePwaInstall';

interface PwaStatusBannerProps {
  pwa: PwaState;
}

export const PwaStatusBanner: React.FC<PwaStatusBannerProps> = ({ pwa }) => {
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (pwa.isOnline && !pwa.updateAvailable && !showIosGuide) {
    return null;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pt-3 space-y-2">
      {!pwa.isOnline && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-500/15 px-4 py-2.5 text-xs text-amber-200 ring-1 ring-amber-400/35"
        >
          <span className="flex items-center gap-2 font-semibold">
            <WifiOff className="h-4 w-4 text-amber-300 shrink-0" />
            Offline Mode — Quick Match vs AI, Practice, Camera &amp; Stats work offline. Online Multiplayer requires internet.
          </span>
        </div>
      )}

      {pwa.updateAvailable && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-400/15 px-4 py-2.5 text-xs text-emerald-100 ring-1 ring-emerald-400/40">
          <span className="font-semibold">A new version of Hand Cricket Live is ready.</span>
          <button
            type="button"
            onClick={pwa.applyUpdate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-1.5 font-bold text-navy-950 hover:bg-emerald-300 transition"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Update Now
          </button>
        </div>
      )}

      {showIosGuide && (
        <div className="flex items-start justify-between gap-3 rounded-xl bg-sky-500/15 px-4 py-3 text-xs text-sky-100 ring-1 ring-sky-400/35">
          <div className="flex items-start gap-2">
            <Share className="h-4 w-4 text-sky-300 shrink-0 mt-0.5" />
            <div>
              <strong>Install on iPhone/iPad:</strong> Tap Safari&apos;s{' '}
              <strong>Share</strong> button, then tap{' '}
              <strong>Add to Home Screen</strong> to launch Hand Cricket Live full-screen.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowIosGuide(false)}
            aria-label="Dismiss install guide"
            className="text-sky-200 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
};

interface InstallAppButtonProps {
  pwa: PwaState;
  compact?: boolean;
}

export const InstallAppButton: React.FC<InstallAppButtonProps> = ({ pwa, compact = false }) => {
  const [iosTipOpen, setIosTipOpen] = useState(false);

  if (pwa.isInstalled) {
    return compact ? null : (
      <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
        Installed as App
      </span>
    );
  }

  if (pwa.canPromptInstall) {
    return (
      <button
        type="button"
        onClick={() => {
          void pwa.promptInstall();
        }}
        className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold text-white ring-1 ring-white/20 hover:bg-white/15 transition"
      >
        <Download className="h-4 w-4 text-emerald-400" />
        Install App
      </button>
    );
  }

  if (pwa.isIOS) {
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => setIosTipOpen((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold text-white ring-1 ring-white/20 hover:bg-white/15 transition"
        >
          <Share className="h-4 w-4 text-sky-400" />
          Add to Home Screen
        </button>
        {iosTipOpen && (
          <div className="mt-2 rounded-xl bg-navy-950 p-3 text-xs text-slate-200 ring-1 ring-white/15">
            Tap Safari&apos;s <strong>Share</strong> icon and choose{' '}
            <strong>Add to Home Screen</strong>.
          </div>
        )}
      </div>
    );
  }

  return null;
};
