import type {
  CalibrationProfile,
  FingerStates,
  FramingFeedback,
  GestureNumber,
  Handedness,
  HandOrientation,
  MatchRulesConfig,
  NormalizedLandmark,
  RawGestureClassification,
} from '../types';
import { isGestureEnabled } from '../engine/gameRules';

function dist2D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function dist3D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z ?? 0) - (b.z ?? 0);
  return Math.hypot(dx, dy, dz);
}

/**
 * Computes cosine of angle at joint B in A -> B -> C.
 * Returns 1.0 when completely straight, -1.0 when folded 180 degrees.
 */
function jointStraightnessCos(
  a: NormalizedLandmark,
  b: NormalizedLandmark,
  c: NormalizedLandmark
): number {
  const v1x = b.x - a.x;
  const v1y = b.y - a.y;
  const v1z = (b.z ?? 0) - (a.z ?? 0);

  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const v2z = (c.z ?? 0) - (b.z ?? 0);

  const m1 = Math.hypot(v1x, v1y, v1z);
  const m2 = Math.hypot(v2x, v2y, v2z);
  if (m1 < 1e-5 || m2 < 1e-5) return 0;

  return (v1x * v2x + v1y * v2y + v1z * v2z) / (m1 * m2);
}

/**
 * Measures continuous extension score [0, 1] for a non-thumb finger using
 * hand-relative geometry (joint straightness + relative MCP/PIP/TIP ratios).
 */
export function computeFingerExtensionScore(
  landmarks: NormalizedLandmark[],
  mcpIdx: number,
  pipIdx: number,
  dipIdx: number,
  tipIdx: number
): number {
  const wrist = landmarks[0];
  const mcp = landmarks[mcpIdx];
  const pip = landmarks[pipIdx];
  const dip = landmarks[dipIdx];
  const tip = landmarks[tipIdx];

  // Straightness at PIP and DIP joints
  const cosPip = jointStraightnessCos(mcp, pip, dip);
  const cosDip = jointStraightnessCos(pip, dip, tip);
  const straightScore = Math.max(0, Math.min(1, (cosPip * 0.6 + cosDip * 0.4 + 0.2) / 1.15));

  // Relative reach from wrist (scale invariant)
  const tipToWrist = dist3D(tip, wrist);
  const pipToWrist = dist3D(pip, wrist);
  const mcpToWrist = dist3D(mcp, wrist);
  const reachRatio = pipToWrist > 1e-5 ? tipToWrist / pipToWrist : 1;
  const reachScore = Math.max(0, Math.min(1, (reachRatio - 0.92) / 0.35));

  // Tip-to-MCP vs PIP-to-MCP ratio
  const tipToMcp = dist3D(tip, mcp);
  const pipToMcp = dist3D(pip, mcp);
  const mcpRatio = pipToMcp > 1e-5 ? tipToMcp / pipToMcp : 1;
  const mcpScore = Math.max(0, Math.min(1, (mcpRatio - 1.05) / 0.85));

  // Ensure finger isn't curled behind palm
  const wristBonus = tipToWrist > mcpToWrist * 1.15 ? 0.1 : -0.15;

  return Math.max(0, Math.min(1, straightScore * 0.48 + reachScore * 0.28 + mcpScore * 0.24 + wristBonus));
}

/**
 * Measures continuous thumb extension score [0, 1] relative to palm width and thumb IP angle.
 * Works regardless of left/right hand, mirroring, or rotation.
 */
export function computeThumbExtensionScore(landmarks: NormalizedLandmark[]): number {
  const wrist = landmarks[0];
  const cmc = landmarks[1];
  const mcp = landmarks[2];
  const ip = landmarks[3];
  const tip = landmarks[4];
  const indexMcp = landmarks[5];
  const middleMcp = landmarks[9];
  const pinkyMcp = landmarks[17];

  const palmWidth = Math.max(dist2D(indexMcp, pinkyMcp), dist2D(wrist, middleMcp) * 0.75, 1e-4);

  // Distance of thumb tip away from index MCP & middle MCP normalized by palm width
  const tipToIndexMcp = dist2D(tip, indexMcp) / palmWidth;
  const tipToMiddleMcp = dist2D(tip, middleMcp) / palmWidth;
  const tipToPinkyMcp = dist2D(tip, pinkyMcp) / palmWidth;

  const spreadScore = Math.max(0, Math.min(1, (tipToIndexMcp - 0.36) / 0.42));
  const acrossPalmScore = Math.max(0, Math.min(1, (tipToMiddleMcp - 0.58) / 0.45));
  const openSideScore = Math.max(0, Math.min(1, (tipToPinkyMcp - 0.85) / 0.55));

  // Thumb straightness
  const cosIp = jointStraightnessCos(mcp, ip, tip);
  const cosMcp = jointStraightnessCos(cmc, mcp, ip);
  const straightScore = Math.max(0, Math.min(1, (cosIp * 0.65 + cosMcp * 0.35 + 0.1) / 1.05));

  return Math.max(
    0,
    Math.min(1, spreadScore * 0.35 + acrossPalmScore * 0.28 + openSideScore * 0.12 + straightScore * 0.25)
  );
}

export function detectOrientation(landmarks: NormalizedLandmark[]): HandOrientation {
  const wrist = landmarks[0];
  const middleMcp = landmarks[9];
  const indexMcp = landmarks[5];
  const pinkyMcp = landmarks[17];

  const dy = middleMcp.y - wrist.y;
  const dx = middleMcp.x - wrist.x;
  const angleDeg = Math.abs((Math.atan2(-dy, dx) * 180) / Math.PI);

  const palmWidth = dist2D(indexMcp, pinkyMcp);
  const palmLen = dist2D(wrist, middleMcp);
  const ratio = palmLen > 1e-5 ? palmWidth / palmLen : 0;

  if (ratio < 0.32) {
    return 'SIDEWAYS';
  }
  if (angleDeg >= 50 && angleDeg <= 130) {
    return 'PALM_UPRIGHT';
  }
  return 'PALM_TILTED';
}

export function evaluateFraming(
  landmarks: NormalizedLandmark[],
  lowLight: boolean
): FramingFeedback {
  let minX = 1;
  let maxX = 0;
  let minY = 1;
  let maxY = 0;

  for (const lm of landmarks) {
    if (lm.x < minX) minX = lm.x;
    if (lm.x > maxX) maxX = lm.x;
    if (lm.y < minY) minY = lm.y;
    if (lm.y > maxY) maxY = lm.y;
  }

  const width = maxX - minX;
  const height = maxY - minY;
  const span = Math.max(width, height);

  if (minX < 0.02 || maxX > 0.98 || minY < 0.02 || maxY > 0.98) {
    return { status: 'EDGE_CLIPPED', message: 'Center your full hand inside the frame' };
  }
  if (span > 0.85) {
    return { status: 'TOO_CLOSE', message: 'Move hand slightly back from camera' };
  }
  if (span < 0.14) {
    return { status: 'TOO_FAR', message: 'Move hand closer to the camera' };
  }
  if (lowLight) {
    return { status: 'LOW_LIGHT', message: 'Low light detected — brighten your area for accuracy' };
  }
  return { status: 'GOOD', message: 'Hand framed clearly' };
}

export function classifyHandLandmarks(params: {
  hands: NormalizedLandmark[][];
  handednessList?: Handedness[];
  config: MatchRulesConfig;
  calibration?: CalibrationProfile;
  lowLight?: boolean;
  latencyMs?: number;
}): RawGestureClassification {
  const {
    hands,
    handednessList = [],
    config,
    calibration,
    lowLight = false,
    latencyMs = 0,
  } = params;

  if (!hands || hands.length === 0) {
    return {
      handPresent: false,
      handCount: 0,
      handedness: 'Unknown',
      orientation: 'UNKNOWN',
      fingerStates: null,
      detectedNumber: null,
      confidence: 0,
      framing: lowLight
        ? { status: 'LOW_LIGHT', message: 'Low light — show your hand clearly in frame' }
        : { status: 'NO_HAND', message: 'Show one hand inside the camera frame' },
      isDisabledNumber: false,
      latencyMs,
    };
  }

  // GDD 5.2: Reject ambiguous multi-hand input in MVP
  if (hands.length > 1) {
    return {
      handPresent: true,
      handCount: hands.length,
      handedness: 'Unknown',
      orientation: 'UNKNOWN',
      fingerStates: null,
      detectedNumber: null,
      confidence: 0,
      framing: {
        status: 'MULTIPLE_HANDS',
        message: 'Multiple hands detected — show only one hand',
      },
      isDisabledNumber: false,
      latencyMs,
    };
  }

  const lm = hands[0];
  if (!lm || lm.length < 21) {
    return {
      handPresent: false,
      handCount: 0,
      handedness: 'Unknown',
      orientation: 'UNKNOWN',
      fingerStates: null,
      detectedNumber: null,
      confidence: 0,
      framing: { status: 'NO_HAND', message: 'Hand partially obscured — keep all fingers visible' },
      isDisabledNumber: false,
      latencyMs,
    };
  }

  const handedness = handednessList[0] ?? 'Unknown';
  const orientation = detectOrientation(lm);
  const framing = evaluateFraming(lm, lowLight);

  const fingerThresh = calibration?.fingerExtensionThreshold ?? 0.6;
  const thumbThresh = calibration?.thumbExtensionThreshold ?? 0.56;

  const scores = {
    thumb: computeThumbExtensionScore(lm),
    index: computeFingerExtensionScore(lm, 5, 6, 7, 8),
    middle: computeFingerExtensionScore(lm, 9, 10, 11, 12),
    ring: computeFingerExtensionScore(lm, 13, 14, 15, 16),
    pinky: computeFingerExtensionScore(lm, 17, 18, 19, 20),
  };

  const fingerStates: FingerStates = {
    thumb: scores.thumb >= thumbThresh,
    index: scores.index >= fingerThresh,
    middle: scores.middle >= fingerThresh,
    ring: scores.ring >= fingerThresh,
    pinky: scores.pinky >= fingerThresh,
  };

  const mainCount =
    (fingerStates.index ? 1 : 0) +
    (fingerStates.middle ? 1 : 0) +
    (fingerStates.ring ? 1 : 0) +
    (fingerStates.pinky ? 1 : 0);

  let detectedNumber: GestureNumber | null = null;
  let baseConfidence = 0;

  // Margin confidence: how decisively each finger is above/below threshold
  const margins = [
    Math.abs(scores.index - fingerThresh),
    Math.abs(scores.middle - fingerThresh),
    Math.abs(scores.ring - fingerThresh),
    Math.abs(scores.pinky - fingerThresh),
  ];
  const avgMainMargin = margins.reduce((s, v) => s + v, 0) / margins.length;
  const thumbMargin = Math.abs(scores.thumb - thumbThresh);

  if (mainCount === 0 && !fingerStates.thumb) {
    // Closed fist -> 0
    detectedNumber = 0;
    baseConfidence = Math.min(0.99, 0.72 + avgMainMargin * 0.7 + thumbMargin * 0.3);
  } else if (mainCount === 0 && fingerStates.thumb) {
    // Thumb-only -> 6
    detectedNumber = 6;
    baseConfidence = Math.min(0.99, 0.7 + avgMainMargin * 0.55 + thumbMargin * 0.5);
  } else if (mainCount === 1 && !fingerStates.thumb) {
    // 1 finger (usually index, also allow pinky-only if clear)
    detectedNumber = 1;
    baseConfidence = Math.min(0.99, (fingerStates.index ? 0.78 : 0.68) + avgMainMargin * 0.6);
  } else if (mainCount === 1 && fingerStates.thumb) {
    // Thumb + Index: in hand cricket if 6 is disabled or thumb is slightly out, evaluate
    // If index is very strong and thumb is borderline, treat as 1; if both strong, 2 (L-shape)
    if (scores.thumb < thumbThresh + 0.14) {
      detectedNumber = 1;
      baseConfidence = 0.68;
    } else {
      detectedNumber = 2;
      baseConfidence = 0.74;
    }
  } else if (mainCount === 2 && !fingerStates.thumb) {
    // 2 fingers (index + middle)
    const canonicalTwo = fingerStates.index && fingerStates.middle;
    detectedNumber = 2;
    baseConfidence = Math.min(0.99, (canonicalTwo ? 0.8 : 0.67) + avgMainMargin * 0.55);
  } else if (mainCount === 2 && fingerStates.thumb) {
    // Thumb + Index + Middle = 3 (common three-finger variant) or 2 with relaxed thumb
    if (scores.thumb > thumbThresh + 0.12 && fingerStates.index && fingerStates.middle) {
      detectedNumber = 3;
      baseConfidence = 0.75;
    } else {
      detectedNumber = 2;
      baseConfidence = 0.68;
    }
  } else if (mainCount === 3 && !fingerStates.thumb) {
    // 3 fingers (index+middle+ring or middle+ring+pinky)
    const canonicalThree =
      (fingerStates.index && fingerStates.middle && fingerStates.ring) ||
      (fingerStates.middle && fingerStates.ring && fingerStates.pinky);
    detectedNumber = 3;
    baseConfidence = Math.min(0.99, (canonicalThree ? 0.8 : 0.68) + avgMainMargin * 0.55);
  } else if (mainCount === 3 && fingerStates.thumb) {
    // Thumb + 3 fingers -> could be 4 or relaxed thumb 3
    if (scores.thumb > thumbThresh + 0.15) {
      detectedNumber = 4;
      baseConfidence = 0.72;
    } else {
      detectedNumber = 3;
      baseConfidence = 0.68;
    }
  } else if (mainCount === 4 && !fingerStates.thumb) {
    // 4 fingers (all four main fingers extended, thumb folded)
    detectedNumber = 4;
    baseConfidence = Math.min(0.99, 0.78 + avgMainMargin * 0.55 + thumbMargin * 0.25);
  } else if (mainCount === 4 && fingerStates.thumb) {
    // All 5 fingers extended -> 5
    detectedNumber = 5;
    baseConfidence = Math.min(0.99, 0.78 + avgMainMargin * 0.5 + thumbMargin * 0.35);
  }

  // Slight penalty if framing is suboptimal
  if (framing.status === 'EDGE_CLIPPED' || framing.status === 'TOO_FAR') {
    baseConfidence *= 0.82;
  } else if (framing.status === 'LOW_LIGHT') {
    baseConfidence *= 0.9;
  }

  const isDisabledNumber =
    detectedNumber !== null && !isGestureEnabled(detectedNumber, config);

  return {
    handPresent: true,
    handCount: 1,
    handedness,
    orientation,
    fingerStates,
    detectedNumber,
    confidence: Number(Math.max(0, Math.min(1, baseConfidence)).toFixed(3)),
    framing,
    isDisabledNumber,
    latencyMs,
  };
}
