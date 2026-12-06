# QA Results & Test Evidence

**Last Updated:** 2026-12-06  
**Branch / Commit Audited:** `chore/android-audit` (branched from `master` at `759092f`)

---

## 1. Automated Verification Run (Observed at Gate 3 — Phases 3–6)

| Check | Command | Outcome | Observed Details |
|---|---|---|---|
| Unit, Storage, Worker & CORS Tests | `npm test` (`vitest run`) | **PASS** | `8` test files passed, `41` tests passed (`1.49s`): `engine.test.ts` (12), `vision.test.ts` (12), `ai.test.ts` (3), `progression.test.ts` (3), `storage.test.ts` (4 — incl. v1->v2 migration, future schema lock, corrupt JSON backup), `connectivity.test.ts` (3 — Capacitor native endpoints, CORS allowlist/block, display-name sanitization), `roomEngine.test.ts` (2), `phase1.test.ts` (2). |
| Typecheck & Web Build | `npm run build` (`tsc -b && vite build`) | **PASS** | Zero TypeScript or bundler errors across `tsconfig.app.json`, `tsconfig.node.json`, `tsconfig.worker.json`; built `dist/` (`1635` modules in `4.11s`). |
| Capacitor Asset Sync | `npx cap sync android` | **PASS** | Copied `dist/` into `android/app/src/main/assets/public` (`0.335s`); registered `@capacitor/app@6.0.3` + `NativeSystemPlugin`. |
| Android Debug APK Build | `.\gradlew.bat assembleDebug --no-daemon` | **PASS** | Built `android/app/build/outputs/apk/debug/app-debug.apk` (`20.6 MB`) targeting API `35` / minSdk `24` with JDK 17 + Capacitor 6 (`22s`, `148` tasks). |
| Android Lint Check | `.\gradlew.bat lintDebug --no-daemon` | **PASS (`0` errors)** | `0` errors, `20` warnings (`ManifestOrder` resolved; `UnusedAttribute` for `dataExtractionRules` <31, `DataExtractionRules`, default template icons, dep hints). |
| APK Manifest Inspection | `aapt2.exe dump badging` | **PASS** | Verified `com.handcricket.live`, `minSdkVersion:'24'`, `targetSdkVersion:'35'`, and `INTERNET`/`ACCESS_NETWORK_STATE`/`CAMERA`/`VIBRATE`. |
| Dependency Security | `npm audit --json` | **PASS (Prod) / WARN (Dev)** | `0` runtime production vulnerabilities (pre-Cap baseline); `8` vulnerabilities (`4 moderate`, `1 high`, `3 critical`) reported across dev/build/CLI dependency chain (`tar`, `glob`, `vitest`). |

---

## 2. Offline, Emulator & Physical Device QA Status

- **Offline Persistence & Rule Engine Tests (Automated):** **PASS** — `localStore.ts` (`v1 -> v2` migration, future schema preservation, corrupt JSON backup, display-name sanitization) and AI/Cricket engine suites pass locally in Node with zero network access. Browser live offline UI playback & IndexedDB async recovery inside WebView remain **untested on Android OS**.
- **Multiplayer CORS & Connectivity (Simulated/Unit):** **PASS** — `worker/index.ts` `fetch()` router verified in `connectivity.test.ts` for `Origin: https://localhost` (allowed `204`/`201`/`200` with CORS headers), untrusted `https://evil.example` (blocked `403`), and control/bidi char sanitization. **Live production deployment NOT performed** per Gate 2 restriction (`master` and live Worker untouched).
- **Local Android Emulator Execution:** **BLOCKED ON HOST ENVIRONMENT** — `Intel(R) Core(TM) i5-9400F` reports `VirtualizationFirmwareEnabled: False` (VT-x disabled in BIOS/UEFI), `aehd`/`WinHvPlatform` drivers are not installed, and `emulator`/`system-images` packages are absent.
- **Physical Android Device QA (Nothing Phone (2a)):** **PENDING / DEFERRED** by owner request. Live Android WebView MediaPipe camera recognition, hardware back button, background camera release/reacquisition, Open App Settings intent, and lighting/latency/thermal behavior remain **UNVERIFIED**.

---

## 3. Feature Verification Coverage Matrix

| Feature Area | Automated Unit Coverage | Browser E2E Coverage | Android Physical-Device Coverage |
|---|---|---|---|
| Cricket Rules / Scoring / Super Over / Toss | Covered (`engine.test.ts`: 12 tests) | Pending Phase 5/8 | Pending Phase 2/8 |
| Gesture Classifier & Smoothing (Synthetic Landmarks) | Covered (`vision.test.ts`: 12 tests) | N/A | Pending Phase 2/8 (Real Camera) |
| AI Fair Opponent Selection | Covered (`ai.test.ts`: 3 tests) | Pending | Pending Phase 2/8 |
| Multiplayer Server `MatchRoomEngine` | Covered (`roomEngine.test.ts`: 2 tests) | Pending | Pending Phase 6/8 |
| Daily Challenges & Progression | Covered (`progression.test.ts`: 3 tests) | Pending | Pending Phase 5/8 |
| Phase 1 Voice / Haptics / Auto-Next helpers | Covered (`phase1.test.ts`: 2 tests) | Pending | Pending Phase 2/8 |
| LocalStorage Persistence (`localStore.ts`) | Covered (`storage.test.ts`: 1 test) | Pending | Pending Phase 5/8 |
