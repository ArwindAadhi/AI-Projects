# Hand Cricket Live — Master Plan & Continuity Ledger

**Last Updated:** 2026-12-10
**Active Branch:** `chore/android-audit` (isolated from production `master` at `759092f`)
**Current Phase:** Phase A QA & Phase B RC1 Prep (`API 36`, `v1.0.0-rc1`) — **STOPPED AT FINAL APPROVAL GATE (`BLOCKED` for Signed `.aab` / Play Upload Until Owner Inputs)**

---

## 1. Product Vision & Strategy

Transform the existing **Hand Cricket Live** web/PWA and Cloudflare Workers + Durable Objects application into a polished, reliable Android game via **Capacitor**, coexisting seamlessly with the live web deployment (`https://hand-cricket-live.hand-cricket-live.workers.dev`) without breaking production or rewriting working core gameplay.

### Version 1.0 Launch Candidate Scope (Recommended)
1. First-launch onboarding (max 4 short screens: value prop → 3-step hand cricket guide → camera disclosure → calibration/play).
2. Real MediaPipe camera recognition (`1–5` default, optional `0` & `6`) + manual accessibility fallback explicitly labeled (never disguised as camera recognition).
3. Practice & Calibration mode with actionable failure states and retry flows.
4. AI Quick Match (Easy / Medium / Hard) with Auto-Next, spoken countdown/commentary, haptics, AI hand reveal, wicket shatter, boundary FX, Super Over, and rematch.
5. Android lifecycle safety (camera release on background, foreground reacquisition & permission recovery, back-button confirmation during active matches, Error Boundary).
6. Local persistence (`localStorage` + `IndexedDB` read/write reconciliation with `schemaVersion` & safe migrations).
7. **Play With Friends (Online Multiplayer)** — *conditional on resolving Phase 3/6 blockers*: absolute Cloudflare API/WS URL adapter + CORS allowlist, offline/reconnect handling, and display-name sanitization.
8. **Daily Challenges, Career Mode & Gully Knockout Cup** — *conditional on persistence schema hardening* (local progression works; no server-verified competitive leaderboards in v1.0).
9. Privacy Policy, camera disclosure, Data Safety alignment, and version/support info in Settings.

### Postponed to Version 1.1 / Later Releases
- Global ranked matchmaking, Elo ratings, seasons, public leaderboards.
- Friends leaderboard & social-graph features.
- Cross-device account sync / authentication (requires backend D1 database + account deletion flow).
- Monetization / payments / ads.

---

## 2. Phase Sequence & Approval Gates

| Phase | Scope | Status | Gate |
|---|---|---|---|
| **Phase 0** | Repo safety, branch isolation, baseline build & tests | **Completed** | — |
| **Phase 1** | Technical, backend, feature, data-flow, security & UX audit | **Completed** | Approval Gate 1 (Approved w/ deferred phone) |
| **Phase 2** | Capacitor Android Proof of Concept (`assembleDebug` + APK audit; emulator/phone deferred/blocked) | **PoC Build Verified** | Approval Gate 2 (Approved w/ deferred phone) |
| **Phase 3** | Android foundation (adapters, permissions, lifecycle, back button, ErrorBoundary) | **Implemented** | — |
| **Phase 4** | First-launch onboarding, calibration clarity & Settings compliance info | **Implemented** | — |
| **Phase 5** | Versioned storage (`schemaVersion = 2`), future-schema lock & IndexedDB recovery | **Implemented** | — |
| **Phase 6** | Multiplayer absolute API/WS URL config, Worker CORS allowlist & name sanitization | **Implemented (Not Deployed)** | Approval Gate 3 (Approved w/ staging decision) |
| **Phase 7** | Accessibility audit, safe areas, custom adaptive/monochrome icons & staging config | **Implemented** | Approval Gate 4 (Approved w/ conditions) |
| **Phase 8** | Runtime QA, `SEC-001` WS AUTH frame, staging deploy & 12/12 E2E passed (Phone/Emulator Pending) | **Verified on Staging** | Approval Gate 5 (Approved) |
| **Phase 9** | Google Play prep docs complete; Phase A QA + Phase B API `36` upgrade, `13/13` staging E2E, `43/43` unit tests, unsigned `.aab` (`v1.0.0-rc1`) | **RC1 Ready (`Signed .aab` Blocked)** | **Final Approval Gate (CURRENT)** |
| **Phase 10** | Physical Nothing Phone (2a) validation, internal testing & 12×14 closed beta | Pending Gate & Device | Production Gate |

---

## 3. Session Continuity Protocol

At the start of every session:
1. Read `docs/MASTER_PLAN.md` and `docs/IMPLEMENTATION_LOG.md`.
2. Run `git status` and `git branch` to confirm isolated branch (`chore/android-audit`).
3. Verify the last approved gate before writing code.
