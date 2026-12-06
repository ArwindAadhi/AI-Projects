# Hand Cricket Live — Master Plan & Continuity Ledger

**Last Updated:** 2026-12-06
**Active Branch:** `chore/android-audit` (isolated from production `master` at `759092f`)
**Current Phase:** Phase 2 PoC Complete — **STOPPED AT APPROVAL GATE 2**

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
| **Phase 2** | Capacitor Android Proof of Concept (`assembleDebug` + APK audit; emulator/phone deferred/blocked) | **PoC Build Verified** | **Approval Gate 2 (CURRENT)** |
| **Phase 3** | Android foundation (adapters, permissions, lifecycle, back button) | Pending Gate 2 | — |
| **Phase 4** | First-launch onboarding, calibration clarity & match pacing | Pending Phase 3 | — |
| **Phase 5** | Offline classification, SW isolation in Capacitor, IndexedDB/schema versioning | Pending Phase 4 | — |
| **Phase 6** | Multiplayer CORS, absolute URL config, protocol version, reconnect hardening | Pending Phase 5 | — |
| **Phase 7** | Accessibility audit (48dp targets, contrast, labels) & native polish | Pending Phase 6 | — |
| **Phase 8** | Physical device QA matrix (≥6 devices) & gesture recognition benchmark | Pending Phase 7 | — |
| **Phase 9** | Google Play readiness (API 35+ SDK, signed AAB, Data Safety, store assets) | Pending Phase 8 | Approval Gate 3 (Closed Test) |
| **Phase 10** | Internal testing, closed beta & release candidate | Pending Gate 3 | Approval Gate 4 (Production) |

---

## 3. Session Continuity Protocol

At the start of every session:
1. Read `docs/MASTER_PLAN.md` and `docs/IMPLEMENTATION_LOG.md`.
2. Run `git status` and `git branch` to confirm isolated branch (`chore/android-audit`).
3. Verify the last approved gate before writing code.
