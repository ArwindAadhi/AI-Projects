import React, { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronRight,
  Hand,
  Keyboard,
  ShieldCheck,
  Sparkles,
  Swords,
} from 'lucide-react';
import { useModalFocusTrap } from '../../hooks/useModalFocusTrap';

interface OnboardingModalProps {
  open: boolean;
  onCalibrateNow: () => void;
  onQuickMatch: () => void;
  onDismiss: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  onCalibrateNow,
  onQuickMatch,
  onDismiss,
}) => {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useModalFocusTrap(open, dialogRef, onDismiss);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/90 px-4 py-6 backdrop-blur-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="broadcast-card relative w-full max-w-lg rounded-3xl p-6 sm:p-8 space-y-6 border border-emerald-400/25 shadow-2xl focus:outline-none my-auto"
      >
        {/* Progress Dots & Skip */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" aria-label={`Step ${step + 1} of 3`}>
            {[0, 1, 2].map((idx) => (
              <span
                key={idx}
                className={`h-2 rounded-full transition-all ${
                  step === idx ? 'w-7 bg-emerald-400' : 'w-2 bg-white/20'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[40px] rounded-lg px-3 text-xs font-semibold text-slate-400 hover:text-white transition"
          >
            Skip
          </button>
        </div>

        {step === 0 && (
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/35 uppercase">
              <Hand className="h-3.5 w-3.5" />
              Welcome to Hand Cricket Live
            </div>

            <div className="space-y-2">
              <h2 id="onboarding-title" className="font-display text-2xl sm:text-3xl font-bold text-white">
                Show a number. Outplay your rival.
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Play classic hand cricket using real hand gestures on your camera, in under 60 seconds.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
              <div className="rounded-2xl bg-white/5 p-3.5 ring-1 ring-white/10 space-y-1">
                <div className="text-xs font-bold text-emerald-300 uppercase">1. Show 1–5</div>
                <p className="text-xs text-slate-300">
                  Hold 1 to 5 fingers in frame when the ball countdown hits SHOW.
                </p>
              </div>
              <div className="rounded-2xl bg-white/5 p-3.5 ring-1 ring-white/10 space-y-1">
                <div className="text-xs font-bold text-amber-300 uppercase">2. Score Runs</div>
                <p className="text-xs text-slate-300">
                  Different numbers score the runs shown on your hand.
                </p>
              </div>
              <div className="rounded-2xl bg-white/5 p-3.5 ring-1 ring-white/10 space-y-1">
                <div className="text-xs font-bold text-rose-300 uppercase">3. Same = OUT</div>
                <p className="text-xs text-slate-300">
                  Match your opponent&apos;s number to take or lose a wicket!
                </p>
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-sky-400/15 px-3 py-1 text-xs font-bold text-sky-300 ring-1 ring-sky-400/35 uppercase">
              <ShieldCheck className="h-3.5 w-3.5" />
              Camera Privacy &amp; Controls
            </div>

            <div className="space-y-2">
              <h2 id="onboarding-title" className="font-display text-2xl font-bold text-white">
                100% On-Device Hand Tracking
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Hand Cricket Live requests camera access only when you enter Practice or a Match.
              </p>
            </div>

            <div className="space-y-2.5 text-xs text-slate-300">
              <div className="flex items-start gap-3 rounded-2xl bg-white/5 p-3.5 ring-1 ring-white/10">
                <Camera className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                <span>
                  Camera video is processed locally on your device using MediaPipe. Raw video frames are never uploaded or saved.
                </span>
              </div>
              <div className="flex items-start gap-3 rounded-2xl bg-white/5 p-3.5 ring-1 ring-white/10">
                <Keyboard className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                <span>
                  Playing in the dark or prefer tapping? Switch to <strong>Manual Input</strong> anytime during Practice or AI matches.
                </span>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-300 ring-1 ring-amber-400/35 uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              Ready for Kickoff
            </div>

            <div className="space-y-2">
              <h2 id="onboarding-title" className="font-display text-2xl font-bold text-white">
                Calibrate or Jump Straight In
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                A 20-second camera check tunes finger detection for your lighting and hand distance, or you can start an AI Quick Match immediately.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={onCalibrateNow}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-5 py-3.5 font-display text-sm font-bold text-navy-950 shadow-lg shadow-emerald-400/25 hover:bg-emerald-300 transition"
              >
                <CheckCircle2 className="h-4 w-4" />
                Calibrate Camera First (Recommended)
              </button>
              <button
                type="button"
                onClick={onQuickMatch}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-white/10 px-5 py-3.5 font-display text-sm font-bold text-white ring-1 ring-white/15 hover:bg-white/15 transition"
              >
                <Swords className="h-4 w-4 text-amber-400" />
                Jump Into AI Quick Match
              </button>
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        {step < 2 && (
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep((s) => (s > 0 ? ((s - 1) as 0 | 1 | 2) : 0))}
              disabled={step === 0}
              className="min-h-[48px] rounded-xl px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 disabled:opacity-30 transition"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep((s) => ((s + 1) as 0 | 1 | 2))}
              className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 font-display text-sm font-bold text-navy-950 hover:bg-emerald-300 transition"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
