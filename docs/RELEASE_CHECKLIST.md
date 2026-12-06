# Google Play Release Readiness & Owner Decision Checklist

**Last Updated:** 2026-12-06  
**Release Status:** Pre-Implementation (Paused at Approval Gate 1)

---

## 1. Immediate Owner Decisions Needed (Before / During Phase 2–3)

- [ ] **Approve Phase 1 Audit & Proposed v1.0 Scope** (see Approval Gate 1 summary).
- [ ] **Confirm Android Application ID** (e.g. `com.handcricket.live` — permanent once registered on Play Console).
- [ ] **Physical Android Testing Access:** Confirm which physical Android device(s) can be connected via USB debugging (`adb`) or used for APK side-loading during Phase 2 & Phase 8.
- [ ] **Production Backend Origin for Android:** Confirm whether Android builds should connect to `https://hand-cricket-live.hand-cricket-live.workers.dev` or a custom domain.
- [ ] **Multiplayer Authority vs Profile Storage Decision:** Confirm whether v1.0 guest multiplayer stays stateless/ephemeral in Durable Objects (`24h` room expiry) while Career/Cup/Stats remain local-first, or if server-side profile persistence is needed later in v1.1+.

---

## 2. Play Console Compliance Checklist (Owner + Engineering Split)

### Engineering Tasks (Phases 2–9)
- [ ] Upgrade local Android SDK to Google Play's current required `targetSdkVersion` (`API 35+`, verifying exact Play cutoff before Phase 9).
- [ ] Restrict `AndroidManifest.xml` permissions strictly to `CAMERA`, `INTERNET`, `ACCESS_NETWORK_STATE`, `VIBRATE`.
- [ ] Configure release signing (`keystore` stored outside repo; never committed).
- [ ] Remove any dev/debug flags and console noise in production release build.
- [ ] Build reproducible signed Android App Bundle (`.aab`).
- [ ] Add visible App Version, Privacy Policy link, and Support Contact in Settings screen (`DEF-009`).
- [ ] Capture authentic store screenshots and `1024x500` feature graphic + `512x512` adaptive/monochrome icons from release candidate.

### Owner / Legal Play Console Tasks (Phase 9–10)
- [ ] Active Google Play Developer account & identity verification complete.
- [ ] Confirm current Play Console closed-testing policy (number of opted-in testers and continuous testing days required for account type).
- [ ] Opt into Google Play App Signing decision.
- [ ] Publish hosted Privacy Policy URL matching verified `DATA_FLOW.md` (camera frames processed locally on-device via MediaPipe; display name & room codes/moves transmitted to Cloudflare Workers/DO for multiplayer).
- [ ] Complete Play Console declarations with owner review: Data Safety worksheet, Ads declaration (no ads currently implemented), App Access / Reviewer instructions (multiplayer room test flow & camera requirement), Content Rating, Target Audience, Category (`Games > Sports`), Support Email.

---

## 3. First 72 Hours After Launch Monitoring Plan (Template for Phase 10 / Launch)

- Check Google Play Console **Android Vitals** (crash rate, ANR rate, excessive wakeups, slow cold starts).
- Monitor **Cloudflare Workers & Durable Objects observability logs/traces** (`wrangler.jsonc` already has observability enabled) for HTTP `4xx/5xx`, WebSocket close codes, and room creation spikes.
- Watch support inbox & closed/open feedback for device-specific camera permission or MediaPipe WASM initialization issues.
- Prepare hotfix branch & incremented `versionCode` process before staged production rollout (`10% -> 50% -> 100%`).
