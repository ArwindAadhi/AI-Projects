# Hand Cricket Live — Technical & Baseline Environment Audit (Phase 0 & Phase 1)

**Audit Commit:** `759092f` (`master`) / working branch `chore/android-audit`
**Production URL:** `https://hand-cricket-live.hand-cricket-live.workers.dev` (preserved untouched)

---

## 1. Phase 0 Baseline Environment Report

| Item | Confirmed Value |
|---|---|
| **Git Branch Strategy** | `master` = production baseline (`759092f`); `chore/android-audit` = isolated audit/Android branch; no remote origin configured (`git remote -v` empty) |
| **Node.js / npm** | Node `v22.16.0`, npm `10.9.2` |
| **Java / Gradle** | `java.exe` (`JAVA_HOME=C:\Program Files\Java\jdk-17`), `gradle.bat` (`C:\Program Files\gradle-8.5-all\gradle-8.5\bin\gradle.bat`) |
| **Android SDK** | Found at `%LOCALAPPDATA%\Android\Sdk` (`platform-tools`, `build-tools`, `cmdline-tools`, `platforms/android-34`); `ANDROID_HOME` env var unset; `adb` not on `PATH`; Android Studio not at default `C:\Program Files\Android\Android Studio` |
| **Connected Physical Devices** | `0` (`adb.exe devices` returned empty list at time of audit) |
| **Build & Test Scripts** | `npm test` (`vitest run`), `npm run build` (`tsc -b && vite build`), `npm run deploy` (`npm run build && wrangler deploy`) |
| **Baseline Test Result** | **7 test files, 35 tests passed** (`1.74s`) |
| **Baseline Build Result** | **Passed** (`tsc -b && vite build` in `4.39s`; code-split `dist/` chunks emitted) |
| **Tracked Secrets Check** | **Clean** — no API keys, private keys, or signing files tracked |

### Missing Prerequisites / Equipment for Later Phases
1. **Physical Android devices** (at least 1 low-range + 1 mid-range for Phase 2 PoC; ≥6 devices for Phase 8).
2. **Android SDK Platform API 35/36** (`platforms/android-34` is installed; Google Play requires current target SDK API 35+ for new submissions in Phase 9).
3. **`ANDROID_HOME` & `platform-tools` on `PATH`** (for Capacitor CLI / `adb` / Gradle CLI builds).
4. **Release Keystore & Google Play Console Developer Account** (needed in Phase 9/10; never committed to Git).

---

## 2. Architecture & Codebase Audit

### 2.1 Frontend (`src/`)
- **Framework:** React `18.3.1`, TypeScript `~5.7.2` (strict mode enabled in `tsconfig.app.json`, `tsconfig.node.json`, `tsconfig.worker.json`), Vite `6.0.11`, Tailwind CSS `4.0.0`, `lucide-react` `0.469.0`.
- **Routing:** State-driven screen enum (`AppScreen` in `src/types/storage.ts`) inside `src/App.tsx`; no `react-router-dom`. Invite deep link `?room=CODE` read on initial mount via `URLSearchParams`.
- **Code Splitting:** `PracticeScreen`, `StatisticsScreen`, `SettingsScreen`, `DailyChallengesScreen`, `CareerScreen`, and `MultiplayerRoomScreen` are lazy-loaded via `React.lazy` + `Suspense`.
- **Error Boundaries:** **Not found** — unhandled runtime exceptions in a screen component would blank the WebView. (Logged as `DEF-006`.)
- **Game Engine (`src/engine/`):** Pure, deterministic functions covering GDD v0.2 (`gameRules.ts`, `scoring.ts`, `toss.ts`, `innings.ts`, `superOver.ts`, `matchState.ts`). Zero UI dependencies.
- **AI Opponent (`src/ai/`):** `EASY`, `MEDIUM`, and `HARD` (`opponent.ts`, `strategy.ts`, `difficulty.ts`). Verified in `MatchScreen.tsx` (`deliverNextBall`) that `chooseAINumber()` runs **before** the `3 → 2 → 1 → SHOW` countdown starts and has zero access to live camera frames or landmarks.
- **Camera & MediaPipe (`src/vision/`, `src/hooks/useCameraGestures.ts`):**
  - Loads `@mediapipe/tasks-vision` (`0.10.35` installed) from self-hosted `/mediapipe/wasm` and `/mediapipe/hand_landmarker.task` (`7.82 MB`), falling back to `storage.googleapis.com` and `cdn.jsdelivr.net/.../@0.10.18/wasm` (version mismatch `0.10.18` vs `0.10.35` noted as `DEF-008`).
  - `urlExists()` correctly rejects `200 text/html` SPA fallback responses.
  - Hand-relative joint-angle & palm-width geometry classifier (`gestureClassifier.ts`) + temporal window state machine (`WAITING_FOR_HAND → HAND_DETECTED → CLASSIFYING → STABLE_GESTURE → LOCKED` / `NO_VALID_GESTURE` in `gestureSmoothing.ts`).
  - **Lifecycle Gap (`DEF-002`):** `useCameraGestures.ts` only stops `MediaStream` tracks on component unmount; it does **not** release/reacquire camera tracks on `visibilitychange` / Android backgrounding. `MatchScreen.tsx` also does not pause active `3 → 2 → 1` ball timers when backgrounded (`DEF-003`).
- **Audio, Speech, Haptics (`src/services/`):**
  - `soundService.ts`: Synthesized Web Audio API tones/noise (zero external MP3 dependencies).
  - `speechService.ts`: Web Speech API (`speechSynthesis`) with countdown/result priority guard. *Unknown* how Android System WebView handles `speechSynthesis` audio focus on low-end Android devices until Phase 2 PoC.
  - `hapticsService.ts`: `navigator.vibrate` guarded by support check, `hapticsEnabled`, and `!reducedMotion`.

### 2.2 PWA & Storage
- **Manifest & Icons:** `public/manifest.webmanifest` (`display: "standalone"`, `orientation: "portrait-primary"`), custom PNGs (`180`, `192`, `512`, `maskable-512`).
- **Service Worker (`public/sw.js`):** Caches shell + MediaPipe assets; bypasses `/api/*`, `/ws/*`, `/cdn-cgi/*`. **Android Gap (`DEF-004`):** `src/main.tsx` registers `/sw.js` unconditionally, which can cause stale-bundle conflicts inside Capacitor's local asset WebView (`https://localhost`) if not skipped on native platforms.
- **Persistence (`src/storage/`):**
  - `localStorage` (`hand_cricket_live_v1`) stores profile, settings, stats, 50-match history, calibration, daily challenges, progression, and career. **No `schemaVersion` field (`DEF-005`).**
  - `indexedDbStore.ts` writes snapshots/matches to `hand_cricket_live_db` asynchronously, **never reads back from IndexedDB** on startup (`DEF-005`).

### 2.3 Dependency & License Summary (`dependencies`)
| Package | Installed Version | License | Production Vulnerability |
|---|---|---|---|
| `@mediapipe/tasks-vision` | `0.10.35` | Apache-2.0 | None reported |
| `lucide-react` | `0.469.0` | ISC | None reported |
| `react` | `18.3.1` | MIT | None reported |
| `react-dom` | `18.3.1` | MIT | None reported |

*(Note: `npm audit --json` reported 3 vulnerabilities — 2 critical, 1 moderate — all inside dev-only `vitest` / `@vitest/mocker` / `tinypool`, with 0 vulnerabilities in production runtime dependencies.)*

---

## 3. Capacitor Suitability Assessment

**Assessment: Recommended for Phase 2 Proof of Concept (`Conditionally Viable`).**

| Criterion | Finding |
|---|---|
| **Code Reuse** | ~95% of UI, engine, AI, storage, audio, and progression code is pure React + TypeScript with no browser-only Node APIs. |
| **Asset Packaging** | `dist/` is self-contained (including `public/mediapipe/hand_landmarker.task` and WASM files, ~41 MB total) — eliminates CDN dependency offline inside APK. |
| **Primary Technical Risks for PoC** | 1) WebGL/WASM `HandLandmarker` performance & `getUserMedia` permission bridging inside Android System WebView; 2) Relative `/api/*` and `window.location.host` WebSocket URLs (`DEF-001` — must use absolute `workers.dev` URLs + CORS in Capacitor); 3) Camera & timer release on Android background/foreground (`DEF-002`, `DEF-003`). |
| **Packaging Strategy** | Bundle production `dist/` assets locally inside Capacitor Android (`webDir: "dist"`), communicating over HTTPS/WSS to Cloudflare Workers only for online multiplayer. |
