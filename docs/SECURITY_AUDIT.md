# Hand Cricket Live — Security & Privacy Audit Findings

**Scope:** `src/`, `worker/`, `public/`, `index.html`, `wrangler.jsonc`, `package.json`

---

## 1. Security Scan Summary

| Check | Result | Evidence |
|---|---|---|
| **Tracked Secrets / Keys** | Pass (0 secrets found) | `git grep` across `src/`, `worker/`, `public/`, `wrangler.jsonc` |
| **XSS / `dangerouslySetInnerHTML` / `eval()`** | Pass (0 occurrences) | `git grep` confirmed zero unsafe HTML injection sinks |
| **Third-Party Runtime Dependencies** | Pass (0 prod vulnerabilities) | `npm audit --json` found 3 vulnerabilities solely in dev-only `vitest` chain |
| **Server Authority (Online Multiplayer)** | Pass for room matches | `MatchRoomDO` + `roomEngine.ts` computes toss, scores, wickets, and results server-side; client cannot submit scores |
| **AI Fairness (Single Player)** | Pass | `chooseAINumber()` executes before countdown/player reveal (`MatchScreen.tsx:262`) |
| **Camera Frame Privacy** | Pass | Frames processed strictly in local browser/WebView memory; never serialized or uploaded |

---

## 2. Identified Security & Privacy Risks (Unresolved / Tracking Register)

### `SEC-001` (Medium — **UNRESOLVED**) — WebSocket Auth Token Passed in URL Query Parameter
- **Location:** `src/multiplayer/client/MultiplayerClient.ts`, `worker/durable-objects/MatchRoomDO.ts`
- **Finding:** `playerToken` is passed as `?token=...` on the WebSocket URL, which can be recorded in HTTP/observability trace URLs (`observability.traces.enabled: true` in `wrangler.jsonc`).
- **Pre-Production Assessment (Recommended Before Public Play Release):**
  - *Option A (First-Frame Auth Message — Recommended):* Open WebSocket cleanly without `?token=` (`wss://.../ws/rooms/:code`), accept socket in unauthenticated state with a 5s deadline, then require `{ type: 'AUTH', token }` over the TLS-encrypted WebSocket frame before binding seat & streaming `ROOM_STATE`. Prevents token leakage in URL/HTTP access logs and Cloudflare traces without breaking browser WebSocket API limitations (browser `WebSocket` cannot set custom `Authorization` headers).
  - *Option B (Short-lived Single-Use Upgrade Ticket):* Mint a 30s single-use handshake nonce; keeps reconnection slightly more complex than Option A.
- **Status:** Intentionally kept open for Phase 8/9 hardening prior to production Worker release so staging and web compatibility stay predictable during testing.

### `SEC-002` (Medium — **UNRESOLVED**) — Per-Isolate In-Memory Rate Limiter
- **Location:** `worker/index.ts`
- **Finding:** `ipRateLimits` is a module-level `Map` inside a stateless Worker isolate; distributed requests across Cloudflare PoPs or isolate restarts reset counters.
- **Mitigation:** Acceptable baseline friction for private friend rooms; configure Cloudflare Rate Limiting rules in dashboard or Durable Object / KV counter before any public matchmaking (v1.1+).

### `SEC-003` (Medium — Mitigated for v1.0 Scope) — Client-Side Local Progression & Daily Challenges Trust
- **Location:** `src/storage/localStore.ts`, `src/challenges/dailyChallenges.ts`, `src/career/careerData.ts`
- **Finding:** XP, Coins, Badges, Career, and Daily Challenges live in `localStorage` / `IndexedDB` and can be edited on a rooted device or browser DevTools.
- **Mitigation:** Acceptable for **offline single-player cosmetic progression** as long as there are **no online leaderboards, ranked rewards, or monetization** tied to local storage (enforced by v1.0 scope).

### `SEC-004` (Low/Medium — **UNRESOLVED**) — Display-Name Sanitization Edge Cases & Room Moderation
- **Location:** `src/utils/sanitize.ts`, `worker/multiplayer/roomEngine.ts`, `SettingsScreen.tsx`
- **Finding:** `sanitizeDisplayName()` strips ASCII control characters, bidi override characters (`U+202A–U+202E`, `U+2066–U+2069`), collapses whitespace, and caps length to 24 chars, while React escapes HTML. However, **offensive/profane term filtering, homoglyph normalization, and in-room kick/report UX** are not yet implemented.
- **Mitigation (Pre-Play Release):** Evaluate lightweight word filter / host kick action for room play.

### `SEC-005` (Low — Mitigated in PoC) — Android Cleartext Guard
- **Location:** `capacitor.config.ts` (`cleartext: false`), `android/app/src/main/res/xml/network_security_config.xml` (`cleartextTrafficPermitted="false"`).
- **Note:** Staging local `http://10.0.2.2:8787` (if ever used on emulator) would require debug-only manifest overrides; staging HTTPS `workers.dev` URLs comply cleanly with `cleartextTrafficPermitted="false"`.

### `SEC-006` (Info — **UNRESOLVED**) — Hosted Privacy Policy URL & Verified Support Contact
- **Location:** `src/components/settings/SettingsScreen.tsx`
- **Finding:** Settings currently displays an explicit **placeholder** support email (`support@handcricket.live`, marked pending owner confirmation) and marks the hosted **Privacy Policy URL as pending owner input**; target Play Store age rating is also pending owner decision.
- **Mitigation (Phase 9):** Owner must provide a verified support address, confirm age rating, and publish a hosted Privacy Policy matching `docs/DATA_FLOW.md` before Play Console submission.
