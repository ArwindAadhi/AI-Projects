# QA Results & Test Evidence

**Last Updated:** 2026-12-10  
**Branch / Commit Audited (Phase A):** `chore/android-audit` (`ed26edd`, branched from `master` at `759092f`)

---

## 1. Phase A Consolidated QA Audit Matrix (Reverified 2026-12-10)

Every verification check below uses the standardized status taxonomy: **PASS**, **FAIL**, **BLOCKED**, or **NOT TESTED**.

| Check / Test Description | Environment | Status | Actual Result & Evidence | Remaining Issue / Note |
|---|---|---|---|---|
| **A1. Git, Env & Keystore Hygiene** | Local repo (`chore/android-audit`) | **PASS** | `ed26edd` verified cleanly; `master` untouched; `.env*` limited to `.env.example` & `.env.staging.example`; `0` release keystores in repo (only `~/.android/debug.keystore`). | SEC-006 (Play email/Privacy URL) & release upload keystore pending owner input. |
| **A1. Cloudflare Environment Separation** | Cloudflare Workers & DO (`0bc03c6f0501b0b2137e9c325be25827`) | **PASS** | `hand-cricket-live` (prod) untouched at Version ID `b7348503-8dfe-4910-8caa-4c6b72dca380` (`2026-12-06T17:12:16.182Z`); `hand-cricket-live-staging` isolated at `8afff54c-93d1-4a9c-b86d-429c86dd13de` (`2026-12-10T12:36:40.082Z`). | None. |
| **A2. Automated Unit & Security Suite** | Local Node (`npm test` / `vitest run`) | **PASS** | `9` test files, `43 / 43` tests passed in `1.33s` (`vision` 12, `ai` 3, `engine` 12, `storage` 4, `connectivity` 3, `roomEngine` 2, `phase1` 2, `progression` 3, `wsAuth` 2). | Uses synthetic landmarks & mocked storage/timers; not live camera hardware. |
| **A3. Staging HTTP Health Check** | Live Staging Worker (`/api/health`) | **PASS** | `GET https://hand-cricket-live-staging.hand-cricket-live.workers.dev/api/health` returned `200 OK` (`service: "hand-cricket-live"`). | None. |
| **A4. Multiplayer Full Match E2E (`13/13`)** | Live Staging Worker + DO (`staging-e2e.mjs`) | **PASS** | CORS preflight (`https://localhost` 204 vs `evil.example` 403), Room Create (`XSKGL3`), Join + 3rd join `409`, hidden Toss (`2+4=6 EVEN`), Ball 1 `4` runs, Ball 2 wicket -> `INNINGS_END`, Innings 2 chase `5 > 4` -> `MATCH_END` (`winner: GUEST`). | Automated two-client script; guest & host reconnect also covered below. |
| **A5. `SEC-001` WebSocket Auth Audit** | Live Staging WSS (`staging-e2e.mjs`) | **PASS** | Rejected `?token=` query parameter, rejected `Origin: https://evil.example`, rejected pre-`AUTH` command (`4001`), rejected invalid `AUTH` token (`4003`), closed idle pre-`AUTH` socket at `5.3s` (`AUTH_TIMEOUT` `4001`), accepted valid `AUTH` frames (`AUTH_OK`). | SEC-002 (per-isolate HTTP rate limit) remains open in `SECURITY_AUDIT.md`. |
| **A6. Guest & Host Disconnect / Recovery** | Live Staging WSS (`staging-e2e.mjs`) | **PASS** | Both simulated Guest drop (`PLAYER_DISCONNECTED` -> reconnect `AUTH` -> `PLAYER_RECONNECTED` + `IN_MATCH` restored) and Host drop/reconnect recovery verified mid-match cleanly. | Automated WS reconnect; OS process kill recovery not scripted separately. |
| **A7. Physical Two-Phone Multiplayer** | 2 Physical Android Phones (Owner Test) | **PASS** | Documented manual verification across 2 phones: Host room creation, Guest join via room code, Toss, scoring, wickets, innings transitions, disconnect/reconnect, match-state recovery, and full match completion with zero functional issues observed. | App background/resume recovery & cold restart during live match rely on reported manual run; formal device logs not exported. |
| **A7. Physical MediaPipe Camera Benchmark** | Physical Android WebView | **NOT TESTED** | Formal gesture accuracy across varied lighting, distance, skin tones, thermal throttling, and latency not formally benchmarked on device yet. | Camera works subjectively per earlier usage, but systematic QA matrix remains pending. |
| **A7. Android Offline Airplane Mode / A11y** | Physical Android Device | **NOT TESTED** | Android APK Airplane Mode AI Quick Match, TalkBack focus sweep, and 200% OS font scaling not tested on Android hardware. | Browser mobile viewport & reduced-motion checks passed earlier at Gate 5. |
| **A7. Local Android Emulator Runtime** | Windows Host (`i5-9400F`) | **BLOCKED** | Blocked by host environment: `VirtualizationFirmwareEnabled: False` in BIOS/UEFI; emulator/system-images not installed. | Physical phone ADB or BIOS VT-x required for local emulator execution. |
| **A8. Staging Debug APK Compilation** | Android Gradle (`assembleDebug`) | **PASS** | Compiled `android/app/build/outputs/apk/debug/app-debug-staging.apk` (`21,781,409` bytes) with `VITE_API_BASE_URL=https://hand-cricket-live-staging.hand-cricket-live.workers.dev`; verified embedded staging URL inside `MultiplayerRoomScreen-DD3FcIbV.js`. | Currently targets `targetSdkVersion 35`; Phase B upgrades & re-verifies API `36`. |

---

## 2. Live Staging Multiplayer & SEC-001 E2E Runbook (`13 / 13` Passed)

Executed against `https://hand-cricket-live-staging.hand-cricket-live.workers.dev` via `staging-e2e.mjs` (private auth tokens omitted from logs):

1. `GET /api/health` -> `200 OK` (`service: "hand-cricket-live"`).
2. `OPTIONS /api/rooms` CORS preflight -> `https://localhost` allowed (`204`, `Access-Control-Allow-Origin: https://localhost`), `https://evil.example` rejected (`403`).
3. `POST /api/rooms` (`Origin: https://localhost`) -> `201` (`roomCode: XSKGL3`, display-name bidi sanitization confirmed).
4. `GET /api/rooms/XSKGL3` & `POST /api/rooms/XSKGL3/join` -> `200`; 3rd join rejected `409`.
5. WebSocket Upgrade Guards -> rejected `?token=` query string & rejected `Origin: https://evil.example`.
6. WebSocket Pre-Auth Command Rejection -> `PLAYER_READY` prior to `AUTH` returned `ERROR (UNAUTHORIZED)` & closed `4001`.
7. WebSocket Invalid Token Rejection -> invalid `AUTH` token returned `ERROR (UNAUTHORIZED)` & closed `4003`.
8. WebSocket Auth Timeout -> unauthenticated socket held open `5.3s` received `ERROR (AUTH_TIMEOUT)` & closed `4001`.
9. Valid `AUTH` Frame -> `HOST` and `GUEST` authenticated cleanly (`AUTH_OK` + `ROOM_STATE`).
10. Server-Authoritative Toss -> verified `hostNumber: null` before guest submission, `2 + 4 = 6 EVEN`, `HOST` chose `BAT`.
11. Guest Disconnect & Reconnect -> dropped Guest WSS, observed `PLAYER_DISCONNECTED`, reconnected + `AUTH` frame restored `IN_MATCH` state & fired `PLAYER_RECONNECTED`.
12. Host Disconnect & Reconnect -> dropped Host WSS mid-match, observed `PLAYER_DISCONNECTED`, reconnected + `AUTH` frame restored Host session & fired `PLAYER_RECONNECTED`.
13. Full Match Progression -> Ball 1 `4` runs -> Ball 2 wicket -> `INNINGS_END` -> Innings 2 chase `5 > 4` -> `MATCH_END` (`winner: GUEST`).

---

## 3. Staging Debug APK Artifact & Two-Phone Install Instructions

- **Staging Debug APK:** `android/app/build/outputs/apk/debug/app-debug-staging.apk` (`21,781,409` bytes)
- **Bundled Endpoint:** `https://hand-cricket-live-staging.hand-cricket-live.workers.dev`
- **ADB Install (Two Phones):**
  ```powershell
  adb -s <PHONE_1_SERIAL> install -r "android\app\build\outputs\apk\debug\app-debug-staging.apk"
  adb -s <PHONE_2_SERIAL> install -r "android\app\build\outputs\apk\debug\app-debug-staging.apk"
  ```
- **Direct Sideload:** Copy `app-debug-staging.apk` to both Android devices and install via the system package installer (allowing "Install unknown apps" for the file manager if prompted).

---

## 4. Historical Baseline (Gate 5 — 2026-12-06)

- **Gate 5 Desktop Chromium / `390x844` Web QA:** **PASS** (prior to final header truncation & `"1 balls faced"` polish, both patched afterward and rebuilt cleanly). Verified `Replay How-To Guide` Escape focus restoration, Reduced Motion `.reduced-motion`, full AI Quick Match -> Defeat Result -> reload persistence (`Total Matches: 2`), `Leave Active Match?` dialog Escape/Abandon flow, zero console errors, and zero horizontal overflow on `390x844`.
- **Gate 5 Pre-Phase-B API 35 APK + Lint:** **PASS** (`app-debug.apk` targeting API `35`, Android Lint `0` errors / `21` warnings).

---

## 5. Feature Verification Coverage Matrix

| Feature Area | Automated Unit Coverage | Staging E2E / Browser Coverage | Physical Android Coverage |
|---|---|---|---|
| Cricket Rules / Scoring / Super Over / Toss | **PASS** (`engine.test.ts`: 12 tests) | **PASS** (`staging-e2e.mjs` + Gate 5 UI) | **PASS** (Multiplayer match on 2 phones) |
| Gesture Classifier & Smoothing | **PASS** (`vision.test.ts`: 12 synthetic tests) | N/A | **NOT TESTED** (Formal accuracy/lighting matrix pending) |
| AI Fair Opponent Selection | **PASS** (`ai.test.ts`: 3 tests) | **PASS** (Gate 5 browser match) | **NOT TESTED** (Physical Android Airplane Mode AI match pending) |
| Multiplayer Server `MatchRoomEngine` & Auth | **PASS** (`roomEngine.test.ts`: 2, `wsAuth.test.ts`: 2) | **PASS** (`13/13` live staging E2E) | **PASS** (Host/Guest match & reconnect verified on 2 phones) |
| Daily Challenges & Progression | **PASS** (`progression.test.ts`: 3 tests) | **PASS** (Gate 5 UI responsiveness) | **NOT TESTED** |
| Voice / Haptics / Auto-Next helpers | **PASS** (`phase1.test.ts`: 2 tests) | **PASS** (Browser Web QA) | **NOT TESTED** |
| LocalStorage & IndexedDB Persistence | **PASS** (`storage.test.ts`: 4 tests) | **PASS** (Gate 5 reload persistence) | **NOT TESTED** (Fresh Android install & OS process kill) |


---

## 6. Phase B: API 36 Upgrade, Release Regression & AAB Verification (2026-12-10)

| Check / Build Step | Environment / Configuration | Status | Actual Result & Evidence |
|---|---|---|---|
| **B2. SDK 36 & AGP Toolchain Upgrade** | `android/variables.gradle`, `build.gradle`, `gradle-wrapper.properties` | **PASS** | Installed `platforms;android-36` + `build-tools;36.0.0`; upgraded Gradle `8.2.1 -> 8.11.1`, AGP `8.2.1 -> 8.9.1`, `compileSdkVersion = 36`, `targetSdkVersion = 36` (JDK 17). |
| **B2. Release Manifest & Permissions Audit** | `processReleaseMainManifest/AndroidManifest.xml`, `network_security_config.xml` | **PASS** | Confirmed `targetSdkVersion="36"`, `minSdkVersion="24"`, `versionCode="1"`, `versionName="1.0"`, `allowBackup="false"`, `cleartextTrafficPermitted="false"`, non-debuggable, permissions limited to `INTERNET`, `ACCESS_NETWORK_STATE`, `CAMERA`, `VIBRATE`. |
| **B3. Post-Upgrade Unit & Security Suite** | Local Node (`npm test`) | **PASS** | `9` files, `43 / 43` tests passed in `1.48s`. |
| **B3. Post-Upgrade Staging E2E Regression** | Live Staging (`staging-e2e.mjs`) | **PASS** | `13 / 13` checks passed (`roomCode: C55A58`), including both Guest and Host mid-match disconnect & `AUTH` reconnect recovery. |
| **B3. API 36 Android Lint & Staging APK** | `assembleDebug lintDebug` (`VITE_API_BASE_URL` = staging) | **PASS** | `app-debug-staging.apk` (`21,625,497` bytes), `aapt2` verified `targetSdkVersion:'36'`, `MultiplayerRoomScreen-DD3FcIbV.js` points to `hand-cricket-live-staging`; Lint reported `0` Errors, `18` Warnings. |
| **B5. Production-Pointed Debug APK & Unsigned `.aab`** | `npm run cap:sync` (default prod URL) + `assembleDebug bundleRelease` | **PASS (Unsigned)** | `app-debug.apk` (`21,626,230` bytes) & unsigned `app-release.aab` (`18,798,714` bytes) built cleanly (`lintVitalRelease` clean); `MultiplayerRoomScreen-B4AIyo5x.js` verified pointing to `https://hand-cricket-live.hand-cricket-live.workers.dev` (production Worker NOT deployed/modified). |
| **B4/B5. Signed Release `.aab` Artifact** | Release Keystore Check (`jarsigner -verify`) | **BLOCKED** | Zero release upload keystore exists in repo/host; creation requires explicit owner approval and offline backup storage (`jarsigner`: `jar is unsigned`). |
