# Camera & MediaPipe Recognition Benchmarks

**Status:** **PENDING — MediaPipe Android compatibility is NOT yet verified**  
**Verified Baseline:** Automated gesture-classifier unit tests pass on Node (`src/vision/__tests__/vision.test.ts`: 12 tests) and `app-debug.apk` bundles `hand_landmarker.task` (`7635.8 KB`) and WASM files (`assets/public/mediapipe/wasm/*`). However, runtime MediaPipe initialization, WebGL/WASM delegate behavior, simulated emulator camera, and physical camera latency/lighting/thermal behavior have **NOT** been verified on Android yet (host BIOS VT-x is disabled for local emulator, and Nothing Phone (2a) testing is deferred).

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
| Primary mid-range test phone | **Nothing Phone (2a)** | Android 14 / 15 | 8–12 GB | *To record on connect* | — | **PENDING (Deferred by owner)** |
| Low-range phone | *Pending assignment* | — | — | — | — | Not Tested |
| Additional mid-range / older API | *Pending assignment* | — | — | — | — | Not Tested |
| Tablet / large display (optional) | *Pending assignment* | — | — | — | — | Not Tested |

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
