import type { GestureNumber } from './game';

export type GestureStateMachine =
  | 'WAITING_FOR_HAND'
  | 'HAND_DETECTED'
  | 'CLASSIFYING'
  | 'STABLE_GESTURE'
  | 'LOCKED'
  | 'NO_VALID_GESTURE';

export type CameraPermissionStatus =
  | 'IDLE'
  | 'EXPLAINING'
  | 'REQUESTING'
  | 'GRANTED'
  | 'DENIED'
  | 'UNAVAILABLE'
  | 'ERROR';

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
}

export type Handedness = 'Left' | 'Right' | 'Unknown';

export type HandOrientation = 'PALM_UPRIGHT' | 'PALM_TILTED' | 'SIDEWAYS' | 'UNKNOWN';

export interface FingerStates {
  thumb: boolean;
  index: boolean;
  middle: boolean;
  ring: boolean;
  pinky: boolean;
}

export interface FramingFeedback {
  status: 'GOOD' | 'NO_HAND' | 'MULTIPLE_HANDS' | 'TOO_CLOSE' | 'TOO_FAR' | 'EDGE_CLIPPED' | 'LOW_LIGHT';
  message: string;
}

export interface RawGestureClassification {
  handPresent: boolean;
  handCount: number;
  handedness: Handedness;
  orientation: HandOrientation;
  fingerStates: FingerStates | null;
  detectedNumber: GestureNumber | null;
  confidence: number;
  framing: FramingFeedback;
  isDisabledNumber: boolean;
  latencyMs: number;
}

export interface SmoothedGestureState {
  machineState: GestureStateMachine;
  currentNumber: GestureNumber | null;
  stableNumber: GestureNumber | null;
  lockedNumber: GestureNumber | null;
  confidence: number;
  stabilityProgress: number; // 0 to 1
  handedness: Handedness;
  framing: FramingFeedback;
  handCount: number;
  isDisabledNumber: boolean;
  latencyMs: number;
}

export interface CalibrationProfile {
  completed: boolean;
  skipped: boolean;
  calibratedAt: number | null;
  openPalmSpan: number | null;
  fistCompactness: number | null;
  thumbExtensionThreshold: number;
  fingerExtensionThreshold: number;
  testedNumbers: Partial<Record<GestureNumber, { attempts: number; successes: number; avgConfidence: number }>>;
}
