# QA Results & Test Evidence

**Last Updated:** 2026-12-06  
**Branch / Commit Audited:** `chore/android-audit` (branched from `master` at `759092f`)

---

## 1. Automated Verification Run (Observed in Phase 0 / Phase 2)

| Check | Command | Outcome | Observed Details |
|---|---|---|---|
| Unit & Engine Tests | `npm test` (`vitest run`) | **PASS** | `7` test files passed, `35` tests passed (`7.44s` after `src/main.tsx` SW guard). |
| Typecheck & Web Build | `npm run build` (`tsc -b && vite build`) | **PASS** | Zero TypeScript or bundler errors; built `dist/` (`1626` modules in `4.06s`). |
| Android Debug APK Build | `.\gradlew.bat assembleDebug --no-daemon` | **PASS** | Built `android/app/build/outputs/apk/debug/app-debug.apk` (`20.59 MB`) targeting API `35` / minSdk `24` with JDK 17 + Capacitor 6. |
| Android Lint Check | `.\gradlew.bat lintDebug --no-daemon` | **PASS (0 errors)** | `0` errors, `20` warnings (Manifest element order, default template icons, `DataExtractionRules`, dep hints). |
| APK Manifest & Asset Inspection | `aapt2.exe dump badging` + ZIP entry check | **PASS** | Verified `com.handcricket.live`, `INTERNET`/`ACCESS_NETWORK_STATE`/`CAMERA`/`VIBRATE`, plus bundled `hand_landmarker.task` (`7635.8 KB`) and WASM files. |
| Dependency Security | `npm audit --json` | **PASS (Prod) / WARN (Dev)** | `0` runtime production vulnerabilities (pre-Cap baseline); `8` vulnerabilities (`4 moderate`, `1 high`, `3 critical`) reported across dev/build/CLI dependency chain (`tar`, `glob`, `vitest`). |

---

## 2. Emulator, Cloud & Physical Device QA Status

- **Local Android Emulator Execution:** **BLOCKED ON HOST ENVIRONMENT** — `Intel(R) Core(TM) i5-9400F` reports `VirtualizationFirmwareEnabled: False` (VT-x disabled in BIOS/UEFI), `aehd`/`WinHvPlatform` drivers are not installed, and `emulator`/`system-images` packages are not present in `%LOCALAPPDATA%\Android\Sdk` (`11.92 GB` free on `C:`). Runtime APK installation, app launch, WebView MediaPipe WASM/model execution, simulated camera, permissions, lifecycle, and back-button checks have **NOT** run on an Android OS instance yet.
- **Cloud Device Lab Evaluation:** Checked `gcloud` read-only (`agent-cli-course` project); `testing.googleapis.com` (Firebase Test Lab) is not enabled and no external services/billing accounts were created. Live hand-tracking gameplay cannot be adequately tested via non-interactive cloud Robo bots anyway.
- **Physical Android Device QA (Nothing Phone (2a)):** **PENDING / DEFERRED** by owner request. MediaPipe Android WebView compatibility, cold-start latency, GPU/CPU delegate behavior, lighting sensitivity, and thermal behavior remain **UNVERIFIED**.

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
