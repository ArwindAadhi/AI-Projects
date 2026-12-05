import type {
  GestureNumber,
  GestureStateMachine,
  MatchRulesConfig,
  RawGestureClassification,
  SmoothedGestureState,
} from '../types';
import { isGestureEnabled } from '../engine/gameRules';

export interface SmootherOptions {
  windowSize?: number;
  minStableFrames?: number;
  minStableDurationMs?: number;
  confidenceThreshold?: number;
}

interface FrameSample {
  number: GestureNumber | null;
  confidence: number;
  timestamp: number;
}

/**
 * Temporal smoother implementing GDD Section 5.3 state machine:
 * WAITING_FOR_HAND -> HAND_DETECTED -> CLASSIFYING -> STABLE_GESTURE -> LOCKED
 * Returns to CLASSIFYING if confidence drops before lock.
 * Never reuses a previous ball's gesture across balls.
 */
export class GestureSmoother {
  private readonly windowSize: number;
  private readonly minStableFrames: number;
  private readonly minStableDurationMs: number;
  private readonly confidenceThreshold: number;

  private samples: FrameSample[] = [];
  private machineState: GestureStateMachine = 'WAITING_FOR_HAND';
  private candidateNumber: GestureNumber | null = null;
  private candidateSinceMs = 0;
  private lockedNumber: GestureNumber | null = null;
  private lastValidStableNumber: GestureNumber | null = null;

  constructor(options: SmootherOptions = {}) {
    this.windowSize = options.windowSize ?? 7;
    this.minStableFrames = options.minStableFrames ?? 4;
    this.minStableDurationMs = options.minStableDurationMs ?? 200;
    this.confidenceThreshold = options.confidenceThreshold ?? 0.65;
  }

  public resetForNewBall(): void {
    this.samples = [];
    this.machineState = 'WAITING_FOR_HAND';
    this.candidateNumber = null;
    this.candidateSinceMs = 0;
    this.lockedNumber = null;
    this.lastValidStableNumber = null;
  }

  public update(
    raw: RawGestureClassification,
    config: MatchRulesConfig,
    now = Date.now()
  ): SmoothedGestureState {
    // Once locked for this ball, stay locked until resetForNewBall()
    if (this.machineState === 'LOCKED' && this.lockedNumber !== null) {
      return {
        machineState: 'LOCKED',
        currentNumber: this.lockedNumber,
        stableNumber: this.lockedNumber,
        lockedNumber: this.lockedNumber,
        confidence: raw.confidence,
        stabilityProgress: 1,
        handedness: raw.handedness,
        framing: raw.framing,
        handCount: raw.handCount,
        isDisabledNumber: false,
        latencyMs: raw.latencyMs,
      };
    }

    if (!raw.handPresent || raw.handCount !== 1) {
      this.samples = [];
      this.candidateNumber = null;
      this.candidateSinceMs = 0;
      this.lastValidStableNumber = null;
      this.machineState = 'WAITING_FOR_HAND';

      return {
        machineState: 'WAITING_FOR_HAND',
        currentNumber: null,
        stableNumber: null,
        lockedNumber: null,
        confidence: 0,
        stabilityProgress: 0,
        handedness: raw.handedness,
        framing: raw.framing,
        handCount: raw.handCount,
        isDisabledNumber: false,
        latencyMs: raw.latencyMs,
      };
    }

    const validEnabled =
      raw.detectedNumber !== null &&
      !raw.isDisabledNumber &&
      isGestureEnabled(raw.detectedNumber, config) &&
      raw.confidence >= this.confidenceThreshold;

    const frameNumber = validEnabled ? raw.detectedNumber : null;
    this.samples.push({
      number: frameNumber,
      confidence: raw.confidence,
      timestamp: now,
    });
    if (this.samples.length > this.windowSize) {
      this.samples.shift();
    }

    if (this.samples.length === 1 && frameNumber === null) {
      this.machineState = 'HAND_DETECTED';
      return {
        machineState: 'HAND_DETECTED',
        currentNumber: raw.detectedNumber,
        stableNumber: null,
        lockedNumber: null,
        confidence: raw.confidence,
        stabilityProgress: 0,
        handedness: raw.handedness,
        framing: raw.framing,
        handCount: raw.handCount,
        isDisabledNumber: raw.isDisabledNumber,
        latencyMs: raw.latencyMs,
      };
    }

    // Majority vote in window
    const counts = new Map<GestureNumber, number>();
    for (const s of this.samples) {
      if (s.number !== null) {
        counts.set(s.number, (counts.get(s.number) ?? 0) + 1);
      }
    }

    let bestNum: GestureNumber | null = null;
    let bestCount = 0;
    for (const [num, count] of counts.entries()) {
      if (count > bestCount) {
        bestNum = num;
        bestCount = count;
      }
    }

    // Also count trailing consecutive matches of bestNum
    let consecutive = 0;
    if (bestNum !== null) {
      for (let i = this.samples.length - 1; i >= 0; i -= 1) {
        if (this.samples[i].number === bestNum) {
          consecutive += 1;
        } else {
          break;
        }
      }
    }

    if (bestNum === null || raw.confidence < this.confidenceThreshold * 0.85) {
      // Confidence dropped -> revert to CLASSIFYING
      this.candidateNumber = null;
      this.candidateSinceMs = 0;
      this.machineState = 'CLASSIFYING';
      return {
        machineState: 'CLASSIFYING',
        currentNumber: raw.detectedNumber,
        stableNumber: null,
        lockedNumber: null,
        confidence: raw.confidence,
        stabilityProgress: 0.15,
        handedness: raw.handedness,
        framing: raw.framing,
        handCount: raw.handCount,
        isDisabledNumber: raw.isDisabledNumber,
        latencyMs: raw.latencyMs,
      };
    }

    if (this.candidateNumber !== bestNum) {
      this.candidateNumber = bestNum;
      this.candidateSinceMs = now;
    }

    const elapsedMs = now - this.candidateSinceMs;
    const frameProgress = Math.min(1, Math.max(consecutive, bestCount) / this.minStableFrames);
    const timeProgress =
      this.minStableDurationMs > 0 ? Math.min(1, elapsedMs / this.minStableDurationMs) : 1;
    const stabilityProgress = Number(Math.min(frameProgress, timeProgress).toFixed(2));

    const isStable =
      (consecutive >= this.minStableFrames || bestCount >= this.minStableFrames) &&
      elapsedMs >= this.minStableDurationMs &&
      raw.confidence >= this.confidenceThreshold;

    if (isStable) {
      this.machineState = 'STABLE_GESTURE';
      this.lastValidStableNumber = bestNum;
      return {
        machineState: 'STABLE_GESTURE',
        currentNumber: bestNum,
        stableNumber: bestNum,
        lockedNumber: null,
        confidence: raw.confidence,
        stabilityProgress: 1,
        handedness: raw.handedness,
        framing: raw.framing,
        handCount: raw.handCount,
        isDisabledNumber: false,
        latencyMs: raw.latencyMs,
      };
    }

    this.machineState = 'CLASSIFYING';
    return {
      machineState: 'CLASSIFYING',
      currentNumber: bestNum,
      stableNumber: null,
      lockedNumber: null,
      confidence: raw.confidence,
      stabilityProgress: Math.max(0.2, stabilityProgress),
      handedness: raw.handedness,
      framing: raw.framing,
      handCount: raw.handCount,
      isDisabledNumber: raw.isDisabledNumber,
      latencyMs: raw.latencyMs,
    };
  }

  /**
   * Called at the SHOW deadline. Locks the current/most recent valid stable gesture
   * from this ball's window, or transitions to NO_VALID_GESTURE and returns null.
   */
  public lockAtShow(config: MatchRulesConfig): {
    machineState: GestureStateMachine;
    lockedNumber: GestureNumber | null;
  } {
    if (this.machineState === 'LOCKED' && this.lockedNumber !== null) {
      return { machineState: 'LOCKED', lockedNumber: this.lockedNumber };
    }

    // Prefer currently stable gesture, otherwise recent stable gesture from this ball
    const candidate =
      this.machineState === 'STABLE_GESTURE'
        ? this.candidateNumber
        : this.lastValidStableNumber;

    if (candidate !== null && isGestureEnabled(candidate, config)) {
      this.machineState = 'LOCKED';
      this.lockedNumber = candidate;
      return { machineState: 'LOCKED', lockedNumber: candidate };
    }

    this.machineState = 'NO_VALID_GESTURE';
    this.lockedNumber = null;
    return { machineState: 'NO_VALID_GESTURE', lockedNumber: null };
  }
}
