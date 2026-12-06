import React, { useCallback, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Hand,
  HelpCircle,
  Play,
  RefreshCw,
  Sliders,
  Sparkles,
} from 'lucide-react';
import type {
  CalibrationProfile,
  GestureNumber,
  MatchRulesConfig,
  NormalizedLandmark,
  PlayerSettings,
} from '../../types';
import { getActiveGestureSet } from '../../engine/gameRules';
import { useCameraGestures } from '../../hooks/useCameraGestures';
import {
  computeCalibrationProfile,
  extractCalibrationSample,
  recordPracticeGestureAttempt,
  type CalibrationSample,
} from '../../vision/calibration';
import { analyticsService } from '../../services/analyticsService';
import { CameraFeedView } from '../camera/CameraFeedView';
import { CameraPermissionCard } from '../camera/CameraPermissionCard';
import { GestureIcon, getGestureHint } from '../common/GestureIcon';
import { ManualNumberPad } from '../common/ManualNumberPad';

interface PracticeScreenProps {
  settings: PlayerSettings;
  calibration: CalibrationProfile;
  onUpdateCalibration: (cal: CalibrationProfile) => void;
  onStartMatch: () => void;
}

type CalibrationStep = 'IDLE' | 'OPEN_PALM' | 'CLOSED_FIST' | 'DONE';

const SAMPLE_TARGET = 15;

export const PracticeScreen: React.FC<PracticeScreenProps> = ({
  settings,
  calibration,
  onUpdateCalibration,
  onStartMatch,
}) => {
  const [includeZero, setIncludeZero] = useState(true);
  const [includeSix, setIncludeSix] = useState(true);
  const [calStep, setCalStep] = useState<CalibrationStep>('IDLE');
  const [openPalmSamples, setOpenPalmSamples] = useState<CalibrationSample[]>([]);
  const [fistSamples, setFistSamples] = useState<CalibrationSample[]>([]);
  const [targetGesture, setTargetGesture] = useState<GestureNumber>(1);
  const [manualFallback, setManualFallback] = useState(false);

  const practiceConfig: MatchRulesConfig = useMemo(
    () => ({
      ...settings.defaultRules,
      enableZero: includeZero,
      enableSix: includeSix,
    }),
    [settings.defaultRules, includeZero, includeSix]
  );

  const activeNumbers = useMemo(() => getActiveGestureSet(practiceConfig), [practiceConfig]);

  const handleLandmarksFrame = useCallback(
    (hands: NormalizedLandmark[][]) => {
      if (hands.length !== 1) return;
      const sample = extractCalibrationSample(hands[0]);
      if (!sample) return;

      if (calStep === 'OPEN_PALM') {
        setOpenPalmSamples((prev) => {
          if (prev.length >= SAMPLE_TARGET) return prev;
          const next = [...prev, sample];
          if (next.length >= SAMPLE_TARGET) {
            setCalStep('CLOSED_FIST');
          }
          return next;
        });
      } else if (calStep === 'CLOSED_FIST') {
        setFistSamples((prev) => {
          if (prev.length >= SAMPLE_TARGET) return prev;
          const next = [...prev, sample];
          if (next.length >= SAMPLE_TARGET) {
            const updated = computeCalibrationProfile(openPalmSamples, next, calibration);
            onUpdateCalibration(updated);
            setCalStep('DONE');
            analyticsService.track('calibration_completed');
          }
          return next;
        });
      }
    },
    [calStep, calibration, onUpdateCalibration, openPalmSamples]
  );

  const {
    videoRef,
    canvasRef,
    permissionStatus,
    errorMessage,
    modelLoading,
    smoothed,
    fps,
    startCamera,
    stopCamera,
  } = useCameraGestures({
    config: practiceConfig,
    calibration,
    mirror: settings.mirrorCamera,
    preferredDeviceId: settings.preferredCameraId,
    active: !manualFallback,
    onLandmarksFrame: handleLandmarksFrame,
  });

  const beginCalibration = () => {
    setOpenPalmSamples([]);
    setFistSamples([]);
    setCalStep('OPEN_PALM');
    analyticsService.track('calibration_started');
  };

  const skipCalibration = () => {
    setCalStep('IDLE');
    onUpdateCalibration({ ...calibration, skipped: true });
  };

  const checkTargetMatch = () => {
    const detected = smoothed.stableNumber ?? smoothed.currentNumber;
    const isMatch = detected === targetGesture && smoothed.confidence >= 0.65;
    const updated = recordPracticeGestureAttempt(
      calibration,
      targetGesture,
      isMatch,
      smoothed.confidence
    );
    onUpdateCalibration(updated);

    if (isMatch) {
      const idx = activeNumbers.indexOf(targetGesture);
      const nextNum = activeNumbers[(idx + 1) % activeNumbers.length];
      setTargetGesture(nextNum);
    }
  };

  const testedEntries = activeNumbers.map((num) => {
    const stat = calibration.testedNumbers[num];
    return {
      num,
      attempts: stat?.attempts ?? 0,
      successes: stat?.successes ?? 0,
      avgConf: stat?.avgConfidence ?? 0,
    };
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Practice &amp; Camera Calibration
          </h1>
          <p className="text-sm text-slate-300">
            Calibrate open-palm &amp; closed-fist thresholds and test every number before your match.
          </p>
        </div>

        <button
          type="button"
          onClick={onStartMatch}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 font-display text-sm font-bold text-navy-950 shadow-lg shadow-emerald-400/20 hover:bg-emerald-300 transition"
        >
          <Play className="h-4 w-4 fill-current" />
          Ready to Play Match
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Live Camera / Permission */}
        <div className="lg:col-span-7 space-y-4">
          {manualFallback ? (
            <div className="space-y-4">
              <div className="broadcast-card rounded-2xl p-5 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    Manual Practice Mode Active
                  </h3>
                  <p className="text-xs text-slate-400">
                    Test number buttons or switch back to camera tracking anytime.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setManualFallback(false)}
                  className="rounded-xl bg-emerald-400/15 px-3.5 py-2 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/40 hover:bg-emerald-400/25"
                >
                  Use Camera
                </button>
              </div>
              <ManualNumberPad
                config={practiceConfig}
                selectedNumber={targetGesture}
                onSelect={(n) => setTargetGesture(n)}
              />
            </div>
          ) : permissionStatus !== 'GRANTED' ? (
            <CameraPermissionCard
              status={permissionStatus}
              errorMessage={errorMessage}
              onRequestCamera={() => {
                void startCamera();
              }}
              onUseManualFallback={() => setManualFallback(true)}
            />
          ) : (
            <CameraFeedView
              videoRef={videoRef}
              canvasRef={canvasRef}
              smoothed={smoothed}
              mirror={settings.mirrorCamera}
              modelLoading={modelLoading}
              modelError={errorMessage}
              fps={fps}
              onStopCamera={stopCamera}
            />
          )}

          {/* Camera positioning guide */}
          <div className="broadcast-card rounded-2xl p-4">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
              <HelpCircle className="h-4 w-4" />
              Camera Positioning Tips
            </h3>
            <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
              <li>• Hold one hand 30–60 cm from the lens inside the dashed guide.</li>
              <li>• Face your palm toward the camera with fingers clearly separated.</li>
              <li>• Avoid bright backlighting behind your hand.</li>
              <li>• For <strong>6 (Thumb)</strong>, tuck your other 4 fingers into a fist.</li>
            </ul>
          </div>
        </div>

        {/* Right: Calibration & Gesture Tester */}
        <div className="lg:col-span-5 space-y-5">
          {/* Step-by-Step Calibration */}
          <section className="broadcast-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
                <Sliders className="h-5 w-5 text-emerald-400" />
                Hand Calibration
              </h2>
              {calibration.completed && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/30">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Calibrated
                </span>
              )}
            </div>

            {calStep === 'IDLE' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-300 leading-relaxed">
                  Quick 2-step calibration tunes finger &amp; thumb thresholds to your hand size and lighting.
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={permissionStatus !== 'GRANTED'}
                    onClick={beginCalibration}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-bold text-navy-950 hover:bg-emerald-300 disabled:opacity-40 transition"
                  >
                    <Sparkles className="h-4 w-4" />
                    {calibration.completed ? 'Recalibrate Hand' : 'Start Calibration'}
                  </button>
                  {!calibration.completed && (
                    <button
                      type="button"
                      onClick={skipCalibration}
                      className="rounded-xl bg-white/8 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-white/15"
                    >
                      Skip (Use Default)
                    </button>
                  )}
                </div>
              </div>
            )}

            {calStep === 'OPEN_PALM' && (
              <div className="rounded-xl bg-emerald-400/10 p-4 ring-1 ring-emerald-400/35 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
                  <span>STEP 1 OF 2: SHOW OPEN PALM (5)</span>
                  <span className="font-mono-num">
                    {openPalmSamples.length}/{SAMPLE_TARGET}
                  </span>
                </div>
                <p className="text-xs text-slate-200">
                  Spread all 5 fingers wide and hold steady in front of the camera.
                </p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-black/40">
                  <div
                    className="h-full bg-emerald-400 transition-all"
                    style={{ width: `${(openPalmSamples.length / SAMPLE_TARGET) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {calStep === 'CLOSED_FIST' && (
              <div className="rounded-xl bg-amber-400/10 p-4 ring-1 ring-amber-400/35 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                  <span>STEP 2 OF 2: SHOW CLOSED FIST (0)</span>
                  <span className="font-mono-num">
                    {fistSamples.length}/{SAMPLE_TARGET}
                  </span>
                </div>
                <p className="text-xs text-slate-200">
                  Close all fingers and thumb into a relaxed fist.
                </p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-black/40">
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{ width: `${(fistSamples.length / SAMPLE_TARGET) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {calStep === 'DONE' && (
              <div className="rounded-xl bg-emerald-500/15 p-4 ring-1 ring-emerald-400/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-300">
                    Calibration Complete!
                  </span>
                  <button
                    type="button"
                    onClick={beginCalibration}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-200 hover:text-white"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry
                  </button>
                </div>
                <p className="text-xs text-slate-300">
                  Finger threshold: <span className="font-mono-num text-white">{calibration.fingerExtensionThreshold}</span> · Thumb threshold: <span className="font-mono-num text-white">{calibration.thumbExtensionThreshold}</span>
                </p>
              </div>
            )}
          </section>

          {/* Gesture Drill & Accuracy Summary */}
          <section className="broadcast-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
                <Hand className="h-5 w-5 text-emerald-400" />
                Gesture Tester
              </h2>
              <div className="flex items-center gap-2 text-[11px]">
                <label className="inline-flex items-center gap-1 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={includeZero}
                    onChange={(e) => setIncludeZero(e.target.checked)}
                    className="accent-emerald-400"
                  />
                  0 (Fist)
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={includeSix}
                    onChange={(e) => setIncludeSix(e.target.checked)}
                    className="accent-emerald-400"
                  />
                  6 (Thumb)
                </label>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {activeNumbers.map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setTargetGesture(num)}
                  className="focus:outline-none"
                >
                  <GestureIcon number={num} size="sm" active={targetGesture === num} />
                </button>
              ))}
            </div>

            <div className="rounded-xl bg-navy-950/70 p-4 ring-1 ring-white/10 flex items-center justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Show Target Gesture
                </div>
                <div className="mt-0.5 font-display text-xl font-bold text-white">
                  {targetGesture} — {getGestureHint(targetGesture)}
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  Live detected:{' '}
                  <strong className="text-emerald-300">
                    {smoothed.stableNumber ?? smoothed.currentNumber ?? 'None'}
                  </strong>{' '}
                  · {smoothed.framing.message}
                </div>
              </div>

              <button
                type="button"
                disabled={permissionStatus !== 'GRANTED'}
                onClick={checkTargetMatch}
                className="min-h-[48px] shrink-0 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-bold text-navy-950 hover:bg-emerald-300 disabled:opacity-40 transition"
              >
                Verify &amp; Next
              </button>
            </div>

            {/* Session Verification Summary */}
            <div>
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Session Verification Rate
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 text-center">
                {testedEntries.map((e) => {
                  const pct =
                    e.attempts > 0 ? Math.round((e.successes / e.attempts) * 100) : null;
                  return (
                    <div
                      key={e.num}
                      className="rounded-lg bg-white/5 p-2 ring-1 ring-white/10"
                    >
                      <div className="font-display text-sm font-bold text-white">{e.num}</div>
                      <div
                        className={`font-mono-num text-[11px] font-bold ${
                          pct === null
                            ? 'text-slate-500'
                            : pct >= 80
                              ? 'text-emerald-400'
                              : 'text-amber-300'
                        }`}
                      >
                        {pct === null ? '—' : `${pct}%`}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
