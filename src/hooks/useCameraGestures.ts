import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CalibrationProfile,
  CameraPermissionStatus,
  GestureNumber,
  MatchRulesConfig,
  NormalizedLandmark,
  RawGestureClassification,
  SmoothedGestureState,
} from '../types';
import { classifyHandLandmarks } from '../vision/gestureClassifier';
import { GestureSmoother } from '../vision/gestureSmoothing';
import {
  detectHandsInVideo,
  detectLowLight,
  getOrInitHandLandmarker,
} from '../vision/handLandmarker';
import { analyticsService } from '../services/analyticsService';
import { subscribeAppLifecycle } from '../platform/androidPlatform';

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const INITIAL_SMOOTHED: SmoothedGestureState = {
  machineState: 'WAITING_FOR_HAND',
  currentNumber: null,
  stableNumber: null,
  lockedNumber: null,
  confidence: 0,
  stabilityProgress: 0,
  handedness: 'Unknown',
  framing: { status: 'NO_HAND', message: 'Show one hand inside the frame' },
  handCount: 0,
  isDisabledNumber: false,
  latencyMs: 0,
};

export interface UseCameraGesturesOptions {
  config: MatchRulesConfig;
  calibration?: CalibrationProfile;
  mirror: boolean;
  preferredDeviceId: string | null;
  active: boolean;
  onLandmarksFrame?: (hands: NormalizedLandmark[][], raw: RawGestureClassification) => void;
}

export function useCameraGestures(options: UseCameraGesturesOptions) {
  const { config, calibration, mirror, preferredDeviceId, active } = options;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const smootherRef = useRef(new GestureSmoother());
  const onLandmarksRef = useRef(options.onLandmarksFrame);
  onLandmarksRef.current = options.onLandmarksFrame;

  const configRef = useRef(config);
  configRef.current = config;
  const calibrationRef = useRef(calibration);
  calibrationRef.current = calibration;
  const mirrorRef = useRef(mirror);
  mirrorRef.current = mirror;

  const [permissionStatus, setPermissionStatus] = useState<CameraPermissionStatus>('EXPLAINING');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [modelLoading, setModelLoading] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [smoothed, setSmoothed] = useState<SmoothedGestureState>(INITIAL_SMOOTHED);
  const [fps, setFps] = useState<number>(0);
  const resumeCameraOnForegroundRef = useRef(false);
  const startingCameraRef = useRef(false);
  const activeRef = useRef(active);
  activeRef.current = active;

  const stopStreamInternal = useCallback((resetPermission: boolean) => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setSmoothed(INITIAL_SMOOTHED);
    if (resetPermission) {
      setPermissionStatus('EXPLAINING');
    }
  }, []);

  const stopCamera = useCallback(() => {
    resumeCameraOnForegroundRef.current = false;
    stopStreamInternal(true);
  }, [stopStreamInternal]);

  const refreshDevices = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const list = await navigator.mediaDevices.enumerateDevices();
      setDevices(list.filter((d) => d.kind === 'videoinput'));
    } catch {
      // Ignore enumeration errors
    }
  }, []);

  const startCamera = useCallback(async (overrideDeviceId?: string | null) => {
    if (startingCameraRef.current) return false;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setPermissionStatus('UNAVAILABLE');
      setErrorMessage('Camera API is not available in this browser or context (HTTPS/localhost required).');
      analyticsService.track('camera_permission_result', { status: 'unavailable' });
      return false;
    }

    startingCameraRef.current = true;
    setPermissionStatus('REQUESTING');
    setErrorMessage(null);
    stopStreamInternal(false);

    try {
      const targetDevice = overrideDeviceId !== undefined ? overrideDeviceId : preferredDeviceId;
      const constraints: MediaStreamConstraints = {
        audio: false,
        video: targetDevice
          ? { deviceId: { exact: targetDevice }, width: { ideal: 640 }, height: { ideal: 480 } }
          : { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      setPermissionStatus('GRANTED');
      analyticsService.track('camera_permission_result', { status: 'granted' });
      void refreshDevices();
    } catch (err) {
      resumeCameraOnForegroundRef.current = false;
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setPermissionStatus('DENIED');
        setErrorMessage('Camera permission was denied. Enable Camera access in Settings or switch to Manual Input.');
        analyticsService.track('camera_permission_result', { status: 'denied' });
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
        setPermissionStatus('UNAVAILABLE');
        setErrorMessage('No compatible camera device was found. Connect a webcam or use Manual Input.');
        analyticsService.track('camera_permission_result', { status: 'unavailable' });
      } else {
        setPermissionStatus('ERROR');
        setErrorMessage('Could not start camera video stream. Another app may be using it.');
        analyticsService.track('camera_permission_result', { status: 'error' });
      }
      startingCameraRef.current = false;
      return false;
    }

    // Load MediaPipe Hand Landmarker separately so camera feed displays immediately
    try {
      setModelLoading(true);
      await getOrInitHandLandmarker();
      setModelReady(true);
      setModelLoading(false);
      analyticsService.track('camera_ready');
    } catch {
      setModelLoading(false);
      setErrorMessage('Hand tracker model failed to load on device. Check offline assets or use Manual Input.');
    } finally {
      startingCameraRef.current = false;
    }
    return true;
  }, [preferredDeviceId, refreshDevices, stopStreamInternal]);

  // Attach active MediaStream to <video> after CameraFeedView mounts
  useEffect(() => {
    if (!active || permissionStatus !== 'GRANTED') return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;

    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    video.muted = true;
    video.playsInline = true;
    void video.play().catch(() => {});
  }, [active, permissionStatus]);

  // Draw landmarks helper
  const drawOverlay = useCallback(
    (hands: NormalizedLandmark[][], state: SmoothedGestureState) => {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (!canvas || !video) return;

      const w = video.videoWidth || 640;
      const h = video.videoHeight || 480;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);

      if (hands.length === 0) return;

      const isLocked = state.machineState === 'LOCKED';
      const isStable = state.machineState === 'STABLE_GESTURE';
      const isMulti = hands.length > 1;
      const strokeColor = isMulti
        ? '#ff3b5c'
        : isLocked
          ? '#fbbf24'
          : isStable
            ? '#00e676'
            : '#38bdf8';

      ctx.save();
      if (mirrorRef.current) {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }

      for (const hand of hands) {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (const [a, b] of HAND_CONNECTIONS) {
          const pa = hand[a];
          const pb = hand[b];
          if (!pa || !pb) continue;
          ctx.beginPath();
          ctx.moveTo(pa.x * w, pa.y * h);
          ctx.lineTo(pb.x * w, pb.y * h);
          ctx.stroke();
        }

        for (let i = 0; i < hand.length; i += 1) {
          const p = hand[i];
          const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, isTip ? 5.5 : 3.5, 0, Math.PI * 2);
          ctx.fillStyle = isTip ? '#ffffff' : strokeColor;
          ctx.fill();
        }
      }

      ctx.restore();
    },
    []
  );

  // Main detection loop
  useEffect(() => {
    if (!active || permissionStatus !== 'GRANTED' || !modelReady) return;

    let rafId = 0;
    let cancelled = false;
    let lastVideoTime = -1;
    let frameCount = 0;
    let fpsWindowStart = performance.now();
    let lowLightFlag = false;
    let lumaCounter = 0;

    if (!sampleCanvasRef.current) {
      sampleCanvasRef.current = document.createElement('canvas');
    }

    const loop = async () => {
      if (cancelled) return;
      const video = videoRef.current;

      if (video && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        const nowPerf = performance.now();

        lumaCounter += 1;
        if (lumaCounter % 20 === 0 && sampleCanvasRef.current) {
          lowLightFlag = detectLowLight(video, sampleCanvasRef.current);
        }

        try {
          const landmarker = await getOrInitHandLandmarker();
          const detection = detectHandsInVideo(landmarker, video, nowPerf);
          const raw = classifyHandLandmarks({
            hands: detection.hands,
            handednessList: detection.handedness,
            config: configRef.current,
            calibration: calibrationRef.current,
            lowLight: lowLightFlag,
            latencyMs: detection.latencyMs,
          });

          const nextSmoothed = smootherRef.current.update(raw, configRef.current, Date.now());
          setSmoothed(nextSmoothed);
          drawOverlay(detection.hands, nextSmoothed);
          onLandmarksRef.current?.(detection.hands, raw);

          frameCount += 1;
          if (nowPerf - fpsWindowStart >= 1000) {
            setFps(Math.round((frameCount * 1000) / (nowPerf - fpsWindowStart)));
            frameCount = 0;
            fpsWindowStart = nowPerf;
          }
        } catch {
          // Skip transient frame failure safely
        }
      }

      rafId = requestAnimationFrame(() => {
        void loop();
      });
    };

    rafId = requestAnimationFrame(() => {
      void loop();
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [active, permissionStatus, modelReady, drawOverlay]);

  // Release camera tracks safely when backgrounded; reacquire cleanly when returning to foreground
  useEffect(() => {
    return subscribeAppLifecycle({
      onBackground: () => {
        if (streamRef.current) {
          resumeCameraOnForegroundRef.current = true;
          stopStreamInternal(false);
        }
      },
      onForeground: () => {
        if (!activeRef.current || !resumeCameraOnForegroundRef.current) return;
        resumeCameraOnForegroundRef.current = false;
        void startCamera();
      },
    });
  }, [startCamera, stopStreamInternal]);

  // Cleanup stream on unmount
  useEffect(() => {
    return () => {
      resumeCameraOnForegroundRef.current = false;
      stopStreamInternal(false);
    };
  }, [stopStreamInternal]);

  const resetForNewBall = useCallback(() => {
    smootherRef.current.resetForNewBall();
    setSmoothed((prev) => ({
      ...INITIAL_SMOOTHED,
      handedness: prev.handedness,
    }));
  }, []);

  const lockAtShow = useCallback((): GestureNumber | null => {
    const res = smootherRef.current.lockAtShow(configRef.current);
    setSmoothed((prev) => ({
      ...prev,
      machineState: res.machineState,
      lockedNumber: res.lockedNumber,
      stabilityProgress: res.lockedNumber !== null ? 1 : 0,
    }));
    if (res.lockedNumber !== null) {
      analyticsService.track('gesture_locked', { number: res.lockedNumber });
    } else {
      analyticsService.track('gesture_rejected', { reason: 'no_valid_gesture_at_show' });
    }
    return res.lockedNumber;
  }, []);

  return {
    videoRef,
    canvasRef,
    permissionStatus,
    errorMessage,
    modelLoading,
    modelReady,
    devices,
    smoothed,
    fps,
    startCamera,
    stopCamera,
    resetForNewBall,
    lockAtShow,
  };
}
