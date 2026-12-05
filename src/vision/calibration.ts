import type { CalibrationProfile, GestureNumber, NormalizedLandmark } from '../types';
import { computeFingerExtensionScore, computeThumbExtensionScore } from './gestureClassifier';

export interface CalibrationSample {
  palmSpan: number;
  avgFingerScore: number;
  thumbScore: number;
}

export function extractCalibrationSample(landmarks: NormalizedLandmark[]): CalibrationSample | null {
  if (!landmarks || landmarks.length < 21) return null;
  const wrist = landmarks[0];
  const middleMcp = landmarks[9];
  const palmSpan = Math.hypot(middleMcp.x - wrist.x, middleMcp.y - wrist.y);

  const fScores = [
    computeFingerExtensionScore(landmarks, 5, 6, 7, 8),
    computeFingerExtensionScore(landmarks, 9, 10, 11, 12),
    computeFingerExtensionScore(landmarks, 13, 14, 15, 16),
    computeFingerExtensionScore(landmarks, 17, 18, 19, 20),
  ];
  const avgFingerScore = fScores.reduce((s, v) => s + v, 0) / 4;
  const thumbScore = computeThumbExtensionScore(landmarks);

  return { palmSpan, avgFingerScore, thumbScore };
}

export function computeCalibrationProfile(
  openPalmSamples: CalibrationSample[],
  fistSamples: CalibrationSample[],
  existing?: CalibrationProfile
): CalibrationProfile {
  const avg = (arr: number[], fallback: number) =>
    arr.length > 0 ? arr.reduce((s, v) => s + v, 0) / arr.length : fallback;

  const openFingerAvg = avg(openPalmSamples.map((s) => s.avgFingerScore), 0.85);
  const fistFingerAvg = avg(fistSamples.map((s) => s.avgFingerScore), 0.25);

  const openThumbAvg = avg(openPalmSamples.map((s) => s.thumbScore), 0.78);
  const fistThumbAvg = avg(fistSamples.map((s) => s.thumbScore), 0.28);

  // Midpoint threshold clamped safely
  const fingerExtensionThreshold = Number(
    Math.max(0.48, Math.min(0.72, (openFingerAvg + fistFingerAvg) / 2)).toFixed(3)
  );
  const thumbExtensionThreshold = Number(
    Math.max(0.45, Math.min(0.68, (openThumbAvg + fistThumbAvg) / 2)).toFixed(3)
  );

  return {
    completed: true,
    skipped: false,
    calibratedAt: Date.now(),
    openPalmSpan: Number(avg(openPalmSamples.map((s) => s.palmSpan), 0.25).toFixed(4)),
    fistCompactness: Number(fistFingerAvg.toFixed(3)),
    fingerExtensionThreshold,
    thumbExtensionThreshold,
    testedNumbers: existing?.testedNumbers ?? {},
  };
}

export function recordPracticeGestureAttempt(
  profile: CalibrationProfile,
  targetNumber: GestureNumber,
  success: boolean,
  confidence: number
): CalibrationProfile {
  const prev = profile.testedNumbers[targetNumber] ?? {
    attempts: 0,
    successes: 0,
    avgConfidence: 0,
  };
  const nextAttempts = prev.attempts + 1;
  const nextSuccesses = prev.successes + (success ? 1 : 0);
  const nextAvgConf = Number(
    ((prev.avgConfidence * prev.attempts + confidence) / nextAttempts).toFixed(3)
  );

  return {
    ...profile,
    testedNumbers: {
      ...profile.testedNumbers,
      [targetNumber]: {
        attempts: nextAttempts,
        successes: nextSuccesses,
        avgConfidence: nextAvgConf,
      },
    },
  };
}
