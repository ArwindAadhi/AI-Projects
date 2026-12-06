# QA Results & Test Evidence

**Last Updated:** 2026-12-06  
**Branch / Commit Audited:** `chore/android-audit` (branched from `master` at `759092f`)

---

## 1. Phase 8 Verification Run (Observed at Gate 5 — Strictly Separated Environments)

| Verification Layer | Command / Environment | Outcome | Observed Details |
|---|---|---|---|
| **Automated Unit & Security Suite** | `npm test` (`vitest run` on Node) | **PASS** | `9` test files, `43` tests passed (incl. `SEC-001` `wsAuth.test.ts`, `connectivity.test.ts`, `storage.test.ts`, `roomEngine.test.ts`, `engine.test.ts`, `vision.test.ts`, `ai.test.ts`, `progression.test.ts`, `phase1.test.ts`). |
| **TypeScript & Web Production Build** | `npm run build` (`tsc -b && vite build`) | **PASS** | Zero TypeScript/bundler errors across strict app, node, and worker tsconfigs. |
| **Capacitor Sync & APK Build** | `npx cap sync android` + `.\gradlew.bat assembleDebug lintDebug` | **PASS** | Compiled `app-debug.apk` targeting API `35` (`minSdkVersion 24`); Android Lint reported `0` errors (`21` non-blocking warnings). |
| **Wrangler Staging Dry-Run** | `npx wrangler deploy --env staging --dry-run` | **PASS** | Local bundle & binding verification passed (`58.52 KiB` Worker upload, `env.MATCH_ROOMS` + `env.ASSETS`). **Staging Worker NOT deployed yet.** |
| **Desktop Chromium / `390x844` Web QA** | Browser subagent on `http://127.0.0.1:4173` (`vite preview`) | **PASS (prior to final `BrandLogo`/`MatchResultScreen` copy polish)** | Verified `Replay How-To Guide` Escape focus restoration, Reduced Motion `.reduced-motion`, full manual AI Quick Match -> Defeat Result -> page reload persistence (`Total Matches: 2`), `Leave Active Match?` ConfirmDialog Escape/Abandon flow, zero console errors, and zero horizontal overflow on Challenges/Career/Stats (`390x844`). Caught mobile `"H..."` header truncation & `"1 balls faced"` copy, both patched afterward and rebuilt cleanly. |
| **Android Emulator Runtime** | Local Windows host (`i5-9400F`) | **BLOCKED / NOT EXECUTED** | `VirtualizationFirmwareEnabled: False` in BIOS; `aehd`/`WinHvPlatform`, `emulator`, and `system-images` absent. |
| **Android WebView Camera & Nothing Phone (2a)** | Physical device hardware | **PENDING / DEFERRED** | Intentionally deferred by owner; real MediaPipe WebView GPU/CPU init, `getUserMedia`, lighting/gesture accuracy, background camera reacquisition, TalkBack, 200% font scale, and thermal performance are **UNVERIFIED**. |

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
