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

## 2. Live Cloudflare Staging Multiplayer & SEC-001 E2E Results (Executed Against `https://hand-cricket-live-staging.hand-cricket-live.workers.dev`)

- **Deployed Staging Worker:** `hand-cricket-live-staging` (Version ID: `8afff54c-93d1-4a9c-b86d-429c86dd13de`, account `0bc03c6f0501b0b2137e9c325be25827`), **isolated from production** `hand-cricket-live` (verified untouched at Version ID `b7348503-8dfe-4910-8caa-4c6b72dca380`).
- **Live TLS / WSS E2E Run (`12 / 12` Checks Passed):**
  1. `GET /api/health` -> `200 OK` (`service: "hand-cricket-live"`).
  2. `OPTIONS /api/rooms` CORS preflight -> `https://localhost` allowed (`204`, `Access-Control-Allow-Origin: https://localhost`), `https://evil.example` blocked (`403`).
  3. `POST /api/rooms` (`Origin: https://localhost`) -> `201` (`roomCode: S64CP3`, CORS header set, `Host\u202EStaging` sanitized to `HostStaging`).
  4. `GET /api/rooms/S64CP3` & `POST /api/rooms/S64CP3/join` -> `200`, 3rd join rejected `409`.
  5. WS Upgrade Guards -> rejected `?token=` query parameter & rejected `Origin: https://evil.example` during upgrade.
  6. WS Pre-Auth Command Rejection -> sending `PLAYER_READY` before `AUTH` received `ERROR (UNAUTHORIZED)` & closed `4001`.
  7. WS Invalid Token Rejection -> invalid `AUTH` token received `ERROR (UNAUTHORIZED)` & closed `4003`.
  8. WS Auth Timeout Rejection -> socket idle `5.3s` without `AUTH` received `ERROR (AUTH_TIMEOUT)` & closed `4001`.
  9. Valid `AUTH` Frame -> `HOST` and `GUEST` authenticated (`AUTH_OK`) + received `ROOM_STATE` over WSS without query tokens.
  10. Server-Authoritative Toss -> hidden commit verified (`hostNumber: null` before guest submits), `2 + 4 = 6 EVEN` -> `HOST` chose `BAT`.
  11. Disconnect & Reconnect Recovery -> simulated mid-match guest drop triggered `PLAYER_DISCONNECTED`; fresh WS + `AUTH` frame restored `IN_MATCH` (`runs: 4`) & fired `PLAYER_RECONNECTED`.
  12. Authoritative Scoring, Wicket, Innings Transition & Match Completion -> 4 runs -> wicket -> `INNINGS_END` -> Innings 2 chase `5 > 4` -> `MATCH_END` (`winnerSeat: GUEST`).

---

## 3. Android Runtime & Physical Device Status (Pending)

- **Local Android Emulator Execution:** **BLOCKED ON HOST ENVIRONMENT** — `VirtualizationFirmwareEnabled: False` in BIOS/UEFI; `aehd`/`WinHvPlatform`, `emulator`, and `system-images` absent.
- **Physical Android Device QA (Nothing Phone (2a)):** **PENDING / DEFERRED** by owner request. Android System WebView runtime, `getUserMedia()`, MediaPipe WASM/WebGL init, real hand gesture recognition, camera background/resume, offline Android Practice/Match, TalkBack & system font scaling, and thermal behavior remain **UNVERIFIED**.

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
