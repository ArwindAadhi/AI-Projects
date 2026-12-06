# QA Results & Test Evidence

**Last Updated:** 2026-12-06  
**Branch / Commit Audited:** `chore/android-audit` (branched from `master` at `759092f`)

---

## 1. Automated Verification Run (Observed in Phase 0)

| Check | Command | Outcome | Observed Details |
|---|---|---|---|
| Unit & Engine Tests | `npm test` (`vitest run`) | **PASS** | `7` test files passed, `35` tests passed (`engine.test.ts` 12, `vision.test.ts` 12, `ai.test.ts` 3, `progression.test.ts` 3, `roomEngine.test.ts` 2, `phase1.test.ts` 2, `storage.test.ts` 1). |
| Typecheck & Web Build | `npm run build` (`tsc -b && vite build`) | **PASS** | Zero TypeScript or bundler errors; built `dist/` in `4.39s`. |
| Dependency Security | `npm audit --json` | **PASS (Prod) / WARN (Dev)** | `0` runtime production vulnerabilities; `3` vulnerabilities (`1 moderate`, `2 critical`) confined to dev-only `vitest` / `@vitest/mocker` / `tinypool`. |

---

## 2. Live Web Runtime Audit Status

- **Automated Browser / UI Runtime QA on current branch:** **Not yet re-run** during Phase 1 (code-level audit performed first; interactive desktop/mobile browser journey checklist including multiplayer WS flow and PWA offline check scheduled after Gate 1 or as part of Phase 2/5 verification).
- **Physical Android Device QA:** **Blocked / Not Yet Run** — `adb.exe devices` returned `0` attached devices.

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
