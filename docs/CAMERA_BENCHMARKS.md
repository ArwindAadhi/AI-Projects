# Camera & MediaPipe Recognition Benchmarks

**Status:** Not yet measured on physical Android devices (Phase 2 PoC & Phase 8 pending)  
**Verified Baseline:** Automated gesture-classifier unit tests pass on Node (`src/vision/__tests__/vision.test.ts`: 12 tests), verifying geometric finger-extension classification and smoothing math with synthetic landmarks. Live camera accuracy, thermal behavior, and latency on physical Android hardware are **Unknown** until Phase 2/8 device runs.

---

## 1. Benchmark Methodology (To Be Used in Phase 2 & Phase 8)

- **Cold-start time:** Tap Android launcher icon -> interactive Home screen rendered.
- **Time to camera preview:** Enter Practice / Match (after permission granted) -> first live video frame visible.
- **Time to MediaPipe readiness:** Start camera workflow -> `HandLandmarker` delegate (GPU or CPU fallback) initialized and ready to process frames.
- **Gesture response latency:** Present steady hand gesture (`1`–`6`) cleanly inside frame -> `STABLE_GESTURE` confirmation reached.
- **Per-gesture sample target:** Minimum 10 trials per gesture (`1`–`6`, plus `0` when enabled) per device/condition, recording Attempts, Successes, Misses/No-hand, and Misclassifications.

---

## 2. Physical Device Matrix

| Device Category | Model | Android Version | RAM Class | WebView Version | Build ID | Status |
|---|---|---|---|---|---|---|
| Low-range phone | *Pending device assignment* | — | — | — | — | Not Tested |
| Mid-range phone #1 | *Pending device assignment* | — | — | — | — | Not Tested |
| Mid-range phone #2 | *Pending device assignment* | — | — | — | — | Not Tested |
| High-range phone | *Pending device assignment* | — | — | — | — | Not Tested |

---

## 3. Startup & MediaPipe Measurements

| Device | Delegate Used (GPU/CPU) | Cold Start (ms) | Time to Preview (ms) | MediaPipe Init (ms) | Camera Resume After Background | Notes |
|---|---|---|---|---|---|---|
| *None tested yet* | — | — | — | — | — | Blocked on Gate 1 + physical device connection (`adb devices` = 0) |

---

## 4. Gesture Recognition Results by Condition

*To be populated during Phase 2 PoC and Phase 8 physical-device QA.*

| Device | Condition (Lighting / Background / Hand) | Gesture 1 | Gesture 2 | Gesture 3 | Gesture 4 | Gesture 5 | Gesture 6 | Misclassifications / Notes |
|---|---|---|---|---|---|---|---|---|
| *Pending* | Bright daylight | — | — | — | — | — | — | — |
| *Pending* | Normal indoor | — | — | — | — | — | — | — |
| *Pending* | Warm indoor | — | — | — | — | — | — | — |
| *Pending* | Lower supported light | — | — | — | — | — | — | — |
| *Pending* | Backlit / Busy background | — | — | — | — | — | — | — |
