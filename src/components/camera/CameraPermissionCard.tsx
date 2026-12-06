import React from 'react';
import { Camera, Keyboard, Lock, RefreshCw, Settings, ShieldCheck, TriangleAlert } from 'lucide-react';
import type { CameraPermissionStatus } from '../../types';
import { isNativeAndroid, openAppSystemSettings } from '../../platform/androidPlatform';

interface CameraPermissionCardProps {
  status: CameraPermissionStatus;
  errorMessage: string | null;
  onRequestCamera: () => void;
  onUseManualFallback?: () => void;
}

export const CameraPermissionCard: React.FC<CameraPermissionCardProps> = ({
  status,
  errorMessage,
  onRequestCamera,
  onUseManualFallback,
}) => {
  const isDeniedOrError =
    status === 'DENIED' || status === 'UNAVAILABLE' || status === 'ERROR';

  return (
    <div className="broadcast-card rounded-2xl p-6 text-center max-w-lg mx-auto">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-400 ring-1 ring-emerald-400/35">
        {isDeniedOrError ? (
          <TriangleAlert className="h-7 w-7 text-amber-400" />
        ) : (
          <Camera className="h-7 w-7" />
        )}
      </div>

      <h3 className="font-display text-xl font-bold text-white">
        {status === 'REQUESTING'
          ? 'Waiting for Camera Permission...'
          : isDeniedOrError
            ? 'Camera Unavailable'
            : 'Enable Camera to Play with Your Hand'}
      </h3>

      <p className="mt-2 text-sm text-slate-300 leading-relaxed">
        {errorMessage ??
          'Hand Cricket Live uses your webcam or front camera to recognise numbers 1–5 (and optional 0 or 6) in real time.'}
      </p>

      <div className="mt-4 rounded-xl bg-white/5 px-4 py-3 text-left text-xs text-slate-300 ring-1 ring-white/10 space-y-1.5">
        <div className="flex items-center gap-2 font-semibold text-emerald-300">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>100% On-Device Processing & Privacy</span>
        </div>
        <p className="text-slate-400 flex items-start gap-2">
          <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5 text-slate-500" />
          <span>
            All hand tracking runs locally in your browser using MediaPipe. Raw video frames are never uploaded, stored, or shared.
          </span>
        </p>
      </div>

      {status === 'DENIED' && (
        <div className="mt-3 rounded-xl bg-amber-500/10 px-4 py-2.5 text-left text-xs text-amber-200 ring-1 ring-amber-400/30">
          {isNativeAndroid()
            ? 'Camera access is blocked. Open App Settings → Permissions → Camera to allow it, then return and tap Retry Camera — or play using Manual Input below.'
            : 'To re-enable camera access, click the camera/lock icon in your browser\'s address bar, set Camera to Allow, then click Retry Camera below.'}
        </div>
      )}

      <div className="mt-5 flex flex-col sm:flex-row gap-3 justify-center">
        {status === 'DENIED' && isNativeAndroid() && (
          <button
            type="button"
            onClick={() => {
              void openAppSystemSettings();
            }}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-navy-950 shadow-lg hover:bg-amber-300 active:scale-[0.98] transition"
          >
            <Settings className="h-4 w-4" />
            Open App Settings
          </button>
        )}
        <button
          type="button"
          onClick={onRequestCamera}
          disabled={status === 'REQUESTING'}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-bold text-navy-950 shadow-lg shadow-emerald-400/20 hover:bg-emerald-300 active:scale-[0.98] disabled:opacity-50 transition"
        >
          {isDeniedOrError ? (
            <>
              <RefreshCw className="h-4 w-4" />
              Retry Camera
            </>
          ) : (
            <>
              <Camera className="h-4 w-4" />
              {status === 'REQUESTING' ? 'Requesting Access...' : 'Allow Camera & Start'}
            </>
          )}
        </button>

        {onUseManualFallback && (
          <button
            type="button"
            onClick={onUseManualFallback}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/8 px-5 py-3 text-sm font-semibold text-white ring-1 ring-white/15 hover:bg-white/15 transition"
          >
            <Keyboard className="h-4 w-4 text-slate-300" />
            Use Manual Input
          </button>
        )}
      </div>
    </div>
  );
};
