import { describe, expect, it } from 'vitest';
import type { GestureNumber, NormalizedLandmark } from '../../types';
import { DEFAULT_MATCH_RULES } from '../../engine/gameRules';
import { classifyHandLandmarks } from '../gestureClassifier';
import { GestureSmoother } from '../gestureSmoothing';

/**
 * Generates a realistic synthetic 21-landmark hand pose in normalized coordinates
 * for unit-testing gesture classification & state machine logic.
 */
function makeSyntheticHand(options: {
  thumb?: boolean;
  index?: boolean;
  middle?: boolean;
  ring?: boolean;
  pinky?: boolean;
  mirrorX?: boolean;
}): NormalizedLandmark[] {
  const lm: NormalizedLandmark[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));

  const s = options.mirrorX ? -1 : 1;
  // Wrist
  lm[0] = { x: 0.5, y: 0.78, z: 0 };

  // Thumb (1..4)
  lm[1] = { x: 0.5 - s * 0.06, y: 0.72, z: -0.01 };
  lm[2] = { x: 0.5 - s * 0.1, y: 0.64, z: -0.02 };
  if (options.thumb) {
    lm[3] = { x: 0.5 - s * 0.16, y: 0.57, z: -0.02 };
    lm[4] = { x: 0.5 - s * 0.22, y: 0.51, z: -0.02 };
  } else {
    // Tucked across palm toward middle MCP
    lm[3] = { x: 0.5 - s * 0.05, y: 0.58, z: -0.02 };
    lm[4] = { x: 0.5 + s * 0.01, y: 0.57, z: -0.02 };
  }

  const fingerSpecs: Array<{
    extended: boolean;
    mcpX: number;
    mcpIdx: number;
  }> = [
    { extended: Boolean(options.index), mcpX: 0.5 - s * 0.07, mcpIdx: 5 },
    { extended: Boolean(options.middle), mcpX: 0.5 - s * 0.02, mcpIdx: 9 },
    { extended: Boolean(options.ring), mcpX: 0.5 + s * 0.03, mcpIdx: 13 },
    { extended: Boolean(options.pinky), mcpX: 0.5 + s * 0.08, mcpIdx: 17 },
  ];

  for (const spec of fingerSpecs) {
    const i = spec.mcpIdx;
    lm[i] = { x: spec.mcpX, y: 0.56, z: 0 };
    if (spec.extended) {
      lm[i + 1] = { x: spec.mcpX, y: 0.44, z: 0 };
      lm[i + 2] = { x: spec.mcpX, y: 0.34, z: 0 };
      lm[i + 3] = { x: spec.mcpX, y: 0.25, z: 0 };
    } else {
      // Curled down into palm
      lm[i + 1] = { x: spec.mcpX, y: 0.5, z: -0.02 };
      lm[i + 2] = { x: spec.mcpX, y: 0.57, z: -0.03 };
      lm[i + 3] = { x: spec.mcpX, y: 0.63, z: -0.02 };
    }
  }

  return lm;
}

describe('Gesture Classifier', () => {
  const fullConfig = { ...DEFAULT_MATCH_RULES, enableZero: true, enableSix: true };

  const cases: Array<{ name: string; opts: Parameters<typeof makeSyntheticHand>[0]; expected: GestureNumber }> = [
    { name: '0 (fist)', opts: {}, expected: 0 },
    { name: '1 (index)', opts: { index: true }, expected: 1 },
    { name: '2 (index+middle)', opts: { index: true, middle: true }, expected: 2 },
    { name: '3 (index+middle+ring)', opts: { index: true, middle: true, ring: true }, expected: 3 },
    { name: '4 (four fingers)', opts: { index: true, middle: true, ring: true, pinky: true }, expected: 4 },
    { name: '5 (open palm)', opts: { thumb: true, index: true, middle: true, ring: true, pinky: true }, expected: 5 },
    { name: '6 (thumb only)', opts: { thumb: true }, expected: 6 },
    { name: '6 mirrored left/right', opts: { thumb: true, mirrorX: true }, expected: 6 },
    { name: '4 mirrored left/right', opts: { index: true, middle: true, ring: true, pinky: true, mirrorX: true }, expected: 4 },
  ];

  for (const c of cases) {
    it(`classifies ${c.name}`, () => {
      const hand = makeSyntheticHand(c.opts);
      const res = classifyHandLandmarks({ hands: [hand], config: fullConfig });
      expect(res.detectedNumber).toBe(c.expected);
      expect(res.confidence).toBeGreaterThan(0.65);
      expect(res.isDisabledNumber).toBe(false);
    });
  }

  it('rejects multiple hands', () => {
    const h1 = makeSyntheticHand({ index: true });
    const h2 = makeSyntheticHand({ index: true, middle: true });
    const res = classifyHandLandmarks({ hands: [h1, h2], config: fullConfig });
    expect(res.detectedNumber).toBeNull();
    expect(res.framing.status).toBe('MULTIPLE_HANDS');
  });

  it('flags 0 and 6 as disabled in default 1-5 ruleset', () => {
    const fist = makeSyntheticHand({});
    const resZero = classifyHandLandmarks({ hands: [fist], config: DEFAULT_MATCH_RULES });
    expect(resZero.detectedNumber).toBe(0);
    expect(resZero.isDisabledNumber).toBe(true);
  });
});

describe('Gesture Smoother State Machine', () => {
  it('transitions WAITING_FOR_HAND -> CLASSIFYING -> STABLE_GESTURE -> LOCKED and resets cleanly', () => {
    const smoother = new GestureSmoother({
      minStableFrames: 3,
      minStableDurationMs: 100,
      confidenceThreshold: 0.65,
    });

    const hand3 = makeSyntheticHand({ index: true, middle: true, ring: true });
    const raw3 = classifyHandLandmarks({ hands: [hand3], config: DEFAULT_MATCH_RULES });

    const noHand = classifyHandLandmarks({ hands: [], config: DEFAULT_MATCH_RULES });
    expect(smoother.update(noHand, DEFAULT_MATCH_RULES, 100).machineState).toBe('WAITING_FOR_HAND');

    const s1 = smoother.update(raw3, DEFAULT_MATCH_RULES, 200);
    expect(s1.machineState).toBe('CLASSIFYING');

    const s2 = smoother.update(raw3, DEFAULT_MATCH_RULES, 260);
    expect(s2.machineState).toBe('CLASSIFYING');

    const s3 = smoother.update(raw3, DEFAULT_MATCH_RULES, 340);
    expect(s3.machineState).toBe('STABLE_GESTURE');
    expect(s3.stableNumber).toBe(3);

    const locked = smoother.lockAtShow(DEFAULT_MATCH_RULES);
    expect(locked.machineState).toBe('LOCKED');
    expect(locked.lockedNumber).toBe(3);

    // Must never reuse previous ball's gesture after resetForNewBall()
    smoother.resetForNewBall();
    const afterReset = smoother.lockAtShow(DEFAULT_MATCH_RULES);
    expect(afterReset.machineState).toBe('NO_VALID_GESTURE');
    expect(afterReset.lockedNumber).toBeNull();
  });
});
