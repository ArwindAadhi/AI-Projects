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

## 2. Identified Security & Privacy Risks

### `SEC-001` (Medium) — WebSocket Auth Token Passed in URL Query Parameter
- **Location:** `src/multiplayer/client/MultiplayerClient.ts:113`, `worker/durable-objects/MatchRoomDO.ts:227`
- **Finding:** `playerToken` is passed as `?token=...` on the WebSocket URL, which can be recorded in HTTP/observability trace URLs (`observability.traces.enabled: true` in `wrangler.jsonc`).
- **Mitigation (Phase 6):** Keep `?token=` only for initial handshake if needed or move to post-open `AUTH` WebSocket message with short pre-auth timeout, or scrub query strings in observability.

### `SEC-002` (Medium) — Per-Isolate In-Memory Rate Limiter
- **Location:** `worker/index.ts:25-37`
- **Finding:** `ipRateLimits` is a module-level `Map` inside a stateless Worker isolate; distributed requests across Cloudflare PoPs or isolate restarts reset counters.
- **Mitigation (Phase 6):** Acceptable baseline friction for private friend rooms; consider Cloudflare Rate Limiting rules in dashboard before any public matchmaking (v1.1+).

### `SEC-003` (Medium) — Client-Side Local Progression & Daily Challenges Trust
- **Location:** `src/storage/localStore.ts`, `src/challenges/dailyChallenges.ts`, `src/career/careerData.ts`
- **Finding:** XP, Coins, Badges, Career, and Daily Challenges live in `localStorage` / `IndexedDB` and can be edited on a rooted device or browser DevTools.
- **Mitigation:** Acceptable for **offline single-player cosmetic progression** as long as there are **no online leaderboards, ranked rewards, or monetization** tied to local storage (enforced by v1.0 scope).

### `SEC-004` (Low/Medium) — Display-Name Sanitization & Moderation
- **Location:** `worker/multiplayer/roomEngine.ts:100`, `SettingsScreen.tsx`
- **Finding:** `displayName` is trimmed and sliced to 24 chars, and React escapes HTML safely, but control/bidi characters are not stripped and there is no in-room mute/report/kick mechanism.
- **Mitigation (Phase 6/7):** Strip non-printable/control characters server-side and provide a Host "Close/Leave Room" + basic offensive-name filter or report guidance for Play compliance.

### `SEC-005` (Low) — Missing Network Security Config & Cleartext Guard for Android
- **Location:** Android project not created yet.
- **Mitigation (Phase 2/3):** Enforce HTTPS/WSS only (`cleartext: false` in Capacitor config + Android `network_security_config.xml` disallowing cleartext traffic).

### `SEC-006` (Info) — Play Store Data Safety & Privacy Policy Readiness Gap
- **Finding:** No hosted Privacy Policy URL or in-app Privacy Disclosure screen exists yet, and target age range (e.g. 13+ vs Families/Children) is **Unknown / requires owner decision**.
- **Mitigation (Phase 9):** Owner must confirm target age range and host the Privacy Policy drafted from `docs/DATA_FLOW.md` before Play Console submission.
