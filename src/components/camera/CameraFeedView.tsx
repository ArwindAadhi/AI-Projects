import React from 'react';
import {
  AlertTriangle,
  CameraOff,
  CheckCircle2,
  Hand,
  Loader2,
  Lock,
  ScanLine,
  SunDim,
  Users,
} from 'lucide-react';
import type { GestureStateMachine, SmoothedGestureState } from '../../types';

interface CameraFeedViewProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  canvasRef: React.RefObject<HTMLCanvasElement>;
  smoothed: SmoothedGestureState;
  mirror: boolean;
  modelLoading: boolean;
  modelError?: string | null;
  fps: number;
  onStopCamera?: () => void;
  compact?: boolean;
}

const STATE_BADGE_MAP: Record<
  GestureStateMachine,
  { label: string; icon: React.ReactNode; classes: string }
> = {
  WAITING_FOR_HAND: {
    label: 'WAITING FOR HAND',
    icon: <Hand className="h-3.5 w-3.5" />,
    classes: 'bg-slate-800/90 text-slate-300 ring-slate-600/60',
  },
  HAND_DETECTED: {
    label: 'HAND DETECTED',
    icon: <ScanLine className="h-3.5 w-3.5" />,
    classes: 'bg-sky-500/20 text-sky-200 ring-sky-400/50',
  },
  CLASSIFYING: {
    label: 'CLASSIFYING...',
    icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />,
    classes: 'bg-amber-500/20 text-amber-200 ring-amber-400/50',
  },
  STABLE_GESTURE: {
    label: 'STABLE — READY TO LOCK',
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
    classes: 'bg-emerald-500/25 text-emerald-200 ring-emerald-400/60',
  },
  LOCKED: {
    label: 'LOCKED!',
    icon: <Lock className="h-3.5 w-3.5" />,
    classes: 'bg-amber-400 text-navy-950 ring-amber-300 font-bold',
  },
  NO_VALID_GESTURE: {
    label: 'NO VALID GESTURE',
    icon: <AlertTriangle className="h-3.5 w-3.5" />,
    classes: 'bg-rose-500/25 text-rose-200 ring-rose-400/60',
  },
};

export const CameraFeedView: React.FC<CameraFeedViewProps> = ({
  videoRef,
  canvasRef,
  smoothed,
  mirror,
  modelLoading,
  modelError = null,
  fps,
  onStopCamera,
  compact = false,
}) => {
  const badge = STATE_BADGE_MAP[smoothed.machineState];
  const displayNumber =
    smoothed.lockedNumber ?? smoothed.stableNumber ?? smoothed.currentNumber;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-navy-950 ring-1 ring-white/15 shadow-2xl">
      {/* Aspect ratio box */}
      <div className={`relative w-full ${compact ? 'aspect-[4/3] max-h-[300px]' : 'aspect-[4/3]'}`}>
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onLoadedMetadata={(e) => {
            void e.currentTarget.play().catch(() => {});
          }}
          className={`h-full w-full object-cover ${mirror ? '-scale-x-100' : ''}`}
        />
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />

        {/* Subtle framing corner guides */}
        <div className="pointer-events-none absolute inset-5 rounded-2xl border border-dashed border-white/15" />

        {/* Loading or model error overlay */}
        {modelLoading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-navy-950/75 backdrop-blur-sm">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
            <p className="mt-2 text-xs font-semibold tracking-wider text-slate-200 uppercase">
              Loading On-Device Hand Tracker...
            </p>
          </div>
        )}
        {!modelLoading && modelError && (
          <div className="absolute inset-x-3 top-14 rounded-xl bg-rose-500/90 px-3 py-2 text-xs font-semibold text-white shadow-lg flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{modelError}</span>
          </div>
        )}

        {/* Top bar: State machine badge + Stop Camera */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide ring-1 backdrop-blur-md ${badge.classes}`}
          >
            {badge.icon}
            <span>{badge.label}</span>
          </div>

          <div className="flex items-center gap-1.5">
            {fps > 0 && (
              <span className="rounded-full bg-black/55 px-2 py-0.5 font-mono-num text-[10px] text-slate-300 ring-1 ring-white/10">
                {fps} FPS
              </span>
            )}
            {onStopCamera && (
              <button
                type="button"
                onClick={onStopCamera}
                title="Stop Camera"
                aria-label="Stop Camera"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1 rounded-full bg-black/65 px-3 py-1.5 text-[11px] font-semibold text-rose-300 ring-1 ring-white/15 hover:bg-rose-500/25 transition"
              >
                <CameraOff className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Stop</span>
              </button>
            )}
          </div>
        </div>

        {/* Recognised Number HUD */}
        <div className="absolute bottom-3 left-3 flex items-end gap-2.5">
          <div
            className={`flex h-16 w-16 flex-col items-center justify-center rounded-2xl backdrop-blur-md ring-2 transition-all ${
              smoothed.machineState === 'LOCKED'
                ? 'bg-amber-400 text-navy-950 ring-amber-200 scale-105'
                : smoothed.machineState === 'STABLE_GESTURE'
                  ? 'bg-emerald-400/90 text-navy-950 ring-emerald-200'
                  : 'bg-black/65 text-white ring-white/20'
            }`}
          >
            <span className="font-display text-3xl font-bold leading-none">
              {displayNumber !== null ? displayNumber : '—'}
            </span>
            <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider opacity-80">
              {smoothed.isDisabledNumber
                ? 'OFF'
                : displayNumber !== null
                  ? `${Math.round(smoothed.confidence * 100)}%`
                  : 'NONE'}
            </span>
          </div>
        </div>

        {/* Framing / Warning pill */}
        <div className="absolute bottom-3 right-3 max-w-[65%]">
          {smoothed.isDisabledNumber ? (
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/90 px-2.5 py-1.5 text-[11px] font-bold text-navy-950 shadow">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{smoothed.currentNumber} is disabled in 1–5 mode</span>
            </div>
          ) : smoothed.framing.status === 'MULTIPLE_HANDS' ? (
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/90 px-2.5 py-1.5 text-[11px] font-bold text-white shadow">
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span>One hand only!</span>
            </div>
          ) : smoothed.framing.status === 'LOW_LIGHT' ? (
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/85 px-2.5 py-1.5 text-[11px] font-bold text-navy-950 shadow">
              <SunDim className="h-3.5 w-3.5 shrink-0" />
              <span>Low light detected</span>
            </div>
          ) : smoothed.framing.status !== 'GOOD' ? (
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-black/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 ring-1 ring-white/15 backdrop-blur-md">
              <span>{smoothed.framing.message}</span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Stability Progress Bar */}
      <div className="border-t border-white/10 bg-navy-900/90 px-3 py-2 flex items-center justify-between gap-3">
        <div className="flex-1">
          <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Gesture Stability</span>
            <span className="font-mono-num text-slate-200">
              {Math.round(smoothed.stabilityProgress * 100)}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full transition-all duration-100 ${
                smoothed.machineState === 'LOCKED'
                  ? 'bg-amber-400'
                  : smoothed.machineState === 'STABLE_GESTURE'
                    ? 'bg-emerald-400'
                    : 'bg-sky-400'
              }`}
              style={{ width: `${Math.round(smoothed.stabilityProgress * 100)}%` }}
            />
          </div>
        </div>
        <div className="text-right text-[10px] text-slate-400">
          {smoothed.handedness !== 'Unknown' ? `${smoothed.handedness} Hand` : 'Auto Hand'}
        </div>
      </div>
    </div>
  );
};
