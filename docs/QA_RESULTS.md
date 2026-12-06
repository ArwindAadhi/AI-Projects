# QA Results & Test Evidence

**Last Updated:** 2026-12-06  
**Branch / Commit Audited:** `chore/android-audit` (branched from `master` at `759092f`)

---

## 1. Automated & Visual Verification Run (Observed at Gate 4 — Phase 7)

| Check | Command | Outcome | Observed Details |
|---|---|---|---|
| Unit, Storage, Worker & CORS Tests | `npm test` (`vitest run`) | **PASS** | `8` test files passed, `41` tests passed (`1.46s`). |
| Typecheck & Web Build | `npm run build` (`tsc -b && vite build`) | **PASS** | Zero TypeScript or bundler errors across app/node/worker tsconfigs. |
| Capacitor Asset Sync | `npx cap sync android` | **PASS** | Synced `dist/` + `@capacitor/app@6.0.3` + `NativeSystemPlugin`. |
| Android Debug APK Build | `.\gradlew.bat clean assembleDebug --no-daemon` | **PASS** | Built `android/app/build/outputs/apk/debug/app-debug.apk` (`21,622,381` bytes / `20.62 MB`) targeting API `35` / minSdk `24` (`37s`, `153` tasks). |
| Android Lint Check | `.\gradlew.bat lintDebug --no-daemon` | **PASS (`0` errors)** | `0` errors, `21` warnings (`MonochromeLauncherIcon` & `ObsoleteSdkInt` resolved; remaining `IconLauncherShape` (5) for legacy square PNGs + `UnusedAttribute` + `DataExtractionRules` + `UnusedResources` + dep hints). |
| APK Manifest & Icons (`aapt2`) | `aapt2.exe dump badging` | **PASS** | Verified `com.handcricket.live`, `minSdkVersion:'24'`, `targetSdkVersion:'35'`, adaptive/monochrome `res/mipmap-anydpi-v26/ic_launcher.xml`, and `INTERNET`/`ACCESS_NETWORK_STATE`/`CAMERA`/`VIBRATE`. |
| Mobile `390x844` Browser UI & A11y Audit | Subagent against `vite preview` | **PASS (with 1 header tweak)** | Verified 3-step `OnboardingModal`, zero horizontal overflow (`375px` inside `390px` + `15px` scrollbar), touch targets `>= 48px` on Home (`52px`, `48px`, `68px`), High Contrast toggle (`data-high-contrast="true"`), Settings pending privacy/support disclosures, and zero console errors. Fixed `AppHeader` mobile `Home` tab redundancy so `"Hand Cricket LIVE"` no longer truncates at `390px`. |

---

## 2. Offline, Staging, Emulator & Physical Device QA Status

- **Offline Persistence & Rule Engine Tests (Automated):** **PASS** — `localStore.ts` (`v1 -> v2` migration, future schema lock, corrupt JSON backup, display-name sanitization) and AI/Cricket engine suites pass locally in Node. Live Android offline & IDB recovery tests remain pending on device.
- **Multiplayer Staging Configuration:** Configured separate `env.staging` (`hand-cricket-live-staging`) in `wrangler.jsonc` + `.env.staging.example`. **NOT deployed** to Cloudflare pending owner approval; `master` and production `hand-cricket-live` Worker remain untouched.
- **Local Android Emulator Execution:** **BLOCKED ON HOST ENVIRONMENT** — `Intel(R) Core(TM) i5-9400F` reports `VirtualizationFirmwareEnabled: False` (VT-x disabled in BIOS/UEFI), `aehd`/`WinHvPlatform` drivers are absent, and `emulator`/`system-images` packages are not installed.
- **Physical Android Device QA (Nothing Phone (2a)):** **PENDING / DEFERRED** by owner request. Real camera MediaPipe initialization, latency, lighting/skin-tone trials, thermal behavior, hardware back/settings recovery, haptics, speech, and staging APK multiplayer E2E remain **UNVERIFIED**.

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
