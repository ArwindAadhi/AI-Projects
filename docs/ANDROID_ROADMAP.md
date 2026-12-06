# Android & Release Roadmap

**Last Updated:** 2026-12-06  
**Target Wrapper:** Capacitor (pending Phase 2 Proof of Concept verification and Gate 1 approval)

---

## 1. Packaging Strategy Recommendation

- **Recommended approach:** Package verified production web assets (`npm run build` -> `dist/`, including self-hosted `/mediapipe/wasm` and `/mediapipe/hand_landmarker.task`) inside the Android application (`webDir: "dist"`).
- **Avoid remote-shell wrapper:** Do not point Android WebView directly at the live Cloudflare URL because offline Quick Match/Practice, release reproducibility, and Play review stability depend on bundled assets.
- **Backend connectivity:** Android communicates with the Cloudflare Worker (`https://hand-cricket-live.hand-cricket-live.workers.dev`, or owner-configured production custom domain) over HTTPS/WSS for online multiplayer only.

---

## 2. Recommended Android Configuration Defaults (Pending Owner Approval)

| Setting | Recommended Value | Notes |
|---|---|---|
| Application ID | `com.handcricket.live` (proposed) | **Requires explicit owner confirmation before Play registration** (cannot be changed after publish). |
| App Display Name | `Hand Cricket Live` | Matches web manifest & brand. |
| Version Strategy | Semantic `versionName` (`1.0.0`) + monotonic `versionCode` | Must increment per Play Console upload. |
| `minSdkVersion` | `24` (Android 7.0) or `26` (Android 8.0) | Needs Phase 2 verification with Android System WebView + MediaPipe WASM/WebGL requirements. |
| `targetSdkVersion` | Play-compliant current API (`35` / `36`) | Must verify current Play Console requirement before Phase 9 (`platforms/android-34` only installed locally right now). |
| Orientation | Portrait primary (`portrait`), safe-area aware | Verify camera framing on narrow & tall viewports. |
| Permissions | `CAMERA`, `INTERNET`, `ACCESS_NETWORK_STATE`, `VIBRATE` | Strictly no unnecessary location, contacts, storage, or microphone permissions. |

---

## 3. Phased Execution Plan

### Gate 1 — Audit Acceptance (Current Gate)
- Deliver Phase 0 & Phase 1 audit docs on `chore/android-audit`.
- Stop for owner approval on v1.0 scope, postponements, `applicationId`, Android devices, and architecture changes.

### Phase 2 — Capacitor Android Proof of Concept
- Install `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`.
- Initialize `capacitor.config.ts` (`webDir: "dist"`) and `android/` project.
- Verify packaged `/mediapipe/*` WASM & `.task` loading, camera permission prompt, live preview, gestures 1–6, one AI Quick Match, background/foreground camera release, Android back button, haptics, speech, and HTTPS Worker health check on physical Android device(s).
- **Gate 2:** Recommend `Proceed` / `Proceed with fixes` / `Do not proceed`.

### Phase 3 — Android Foundation & Lifecycle Hardening
- Implement native platform adapter layer (`src/platform/`):
  - Camera background release + foreground reacquisition (`DEF-002`)
  - Pause active match timers on background (`DEF-003`)
  - Guard `/sw.js` registration outside native shell (`DEF-004`)
  - Android hardware back navigation + active-match confirm (`DEF-007`)
  - React Error Boundary (`DEF-006`)
  - Capacitor SplashScreen / StatusBar / safe-area insets + Android permission denial recovery route (`Open App Settings`).

### Phase 4 — First-Time Player & Core Gameplay UX
- Concise 3–4 screen first-launch onboarding + camera disclosure.
- Calibration clarity (distinct states: no hand, outside frame, hold steady, low light, camera unavailable, model error).
- Verify centralized timings, clear scoreboard/target focus, immediate match end transition, and one-tap rematch.

### Phase 5 — Offline Behavior, Persistence & Recovery
- Schema versioning + migration + IndexedDB read/recovery hydration (`DEF-005`).
- Explicit offline/reconnect/timeout/expired/model-unavailable states.
- Verify offline Quick Match & Practice in Airplane Mode with bundled assets.

### Phase 6 — Multiplayer Reliability & Server Authority
- Configure explicit API/WS base URLs for native + CORS allowlist on `worker/index.ts` (`DEF-001`).
- Harden server-side turn window validation, move rate limits, rematch/reconnection edge handling, protocol version check, and display-name sanitization (`SEC-004`).

### Phase 7 — Accessibility, Polish & Reduced Scope
- Verify >=48dp touch targets, accessible labels, reduced-motion coverage, non-color indicators, audio/speech focus behavior, and app version / privacy / support UI (`DEF-009`).

### Phase 8 — Physical-Device QA & Performance Validation
- Run full matrix across available physical Android tiers and lighting/background/hand conditions.
- Record real cold-start, camera preview, MediaPipe readiness, and recognition rates in `CAMERA_BENCHMARKS.md` and `QA_RESULTS.md`.

### Phase 9 — Google Play Readiness
- Install Play-compliant SDK target (`API 35+`), configure release signing (`keystore` strictly outside repo), build reproducible signed `.aab`.
- Finalize Privacy Policy, Data Safety worksheet, Play Console owner checklist, store copy, and real release-candidate screenshots.

### Phase 10 — Internal Testing -> Closed Testing -> Production Candidate
- Run internal track verification, collect closed-beta telemetry against release gates, and stop at **Gate 3** and **Gate 4** before any closed-test promotion or production rollout.
