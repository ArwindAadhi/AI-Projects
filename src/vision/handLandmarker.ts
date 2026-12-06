import { FilesetResolver, HandLandmarker, type HandLandmarkerResult } from '@mediapipe/tasks-vision';
import type { Handedness, NormalizedLandmark } from '../types';

export interface HandDetectionFrame {
  hands: NormalizedLandmark[][];
  handedness: Handedness[];
  latencyMs: number;
}

const MODEL_CDN_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const WASM_LOCAL_PATH = '/mediapipe/wasm';
const WASM_CDN_PATH = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';
const MODEL_LOCAL_PATH = '/mediapipe/hand_landmarker.task';

let landmarkerSingleton: HandLandmarker | null = null;
let initPromise: Promise<HandLandmarker> | null = null;

async function urlExists(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    if (!res.ok) return false;
    const contentType = res.headers.get('content-type') ?? '';
    // Guard against SPA not_found_handling returning index.html (200 text/html)
    if (contentType.toLowerCase().includes('text/html')) return false;
    return true;
  } catch {
    return false;
  }
}

export async function getOrInitHandLandmarker(): Promise<HandLandmarker> {
  if (landmarkerSingleton) return landmarkerSingleton;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const hasLocalWasm = await urlExists(`${WASM_LOCAL_PATH}/vision_wasm_internal.wasm`);
    const wasmRoot = hasLocalWasm ? WASM_LOCAL_PATH : WASM_CDN_PATH;
    const vision = await FilesetResolver.forVisionTasks(wasmRoot);

    const hasLocalModel = await urlExists(MODEL_LOCAL_PATH);
    const modelAssetPath = hasLocalModel ? MODEL_LOCAL_PATH : MODEL_CDN_URL;

    try {
      landmarkerSingleton = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
      return landmarkerSingleton;
    } catch {
      // Fallback to CPU delegate if WebGL/GPU delegate is unavailable
      landmarkerSingleton = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
      return landmarkerSingleton;
    }
  })();

  try {
    return await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

export function detectHandsInVideo(
  landmarker: HandLandmarker,
  video: HTMLVideoElement,
  timestampMs: number
): HandDetectionFrame {
  const t0 = performance.now();
  const result: HandLandmarkerResult = landmarker.detectForVideo(video, timestampMs);
  const latencyMs = Number((performance.now() - t0).toFixed(1));

  const hands: NormalizedLandmark[][] = (result.landmarks ?? []).map((hand) =>
    hand.map((lm) => ({ x: lm.x, y: lm.y, z: lm.z }))
  );

  const handedness: Handedness[] = (result.handedness ?? []).map((cats) => {
    const label = cats?.[0]?.categoryName;
    if (label === 'Left' || label === 'Right') return label;
    return 'Unknown';
  });

  return { hands, handedness, latencyMs };
}

/**
 * Estimates whether the camera frame is underexposed/low-light by sampling luma on a tiny offscreen canvas.
 */
export function detectLowLight(
  video: HTMLVideoElement,
  sampleCanvas: HTMLCanvasElement
): boolean {
  if (video.videoWidth === 0 || video.videoHeight === 0) return false;
  const ctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;

  const w = 32;
  const h = 24;
  sampleCanvas.width = w;
  sampleCanvas.height = h;
  ctx.drawImage(video, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  let totalLuma = 0;
  const pixels = w * h;
  for (let i = 0; i < data.length; i += 4) {
    totalLuma += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  }
  const avgLuma = totalLuma / pixels;
  return avgLuma < 42;
}

export function disposeHandLandmarker(): void {
  if (landmarkerSingleton) {
    landmarkerSingleton.close();
    landmarkerSingleton = null;
    initPromise = null;
  }
}
