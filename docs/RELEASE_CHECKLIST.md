# Google Play Release Readiness & Owner Decision Checklist

**Last Updated:** 2026-12-06  
**Release Status:** Staging Deployed & Verified (`hand-cricket-live-staging`); Phase 9 Docs Ready — **Stopped Pending Physical QA & Owner Approvals**

---

## 1. Owner Decisions Completed vs Pending

- [x] **Isolated Staging Worker Approved & Deployed:** `https://hand-cricket-live-staging.hand-cricket-live.workers.dev` (production `hand-cricket-live` untouched).
- [ ] **Confirm Final Android Application ID:** `com.handcricket.live` configured in PoC (confirm before first Play Console upload).
- [ ] **Verified Support Email & Hosted Privacy Policy URL:** Required before Play Store submission (`support@handcricket.live` remains a placeholder in UI/docs).
- [ ] **Approve API 36 Target SDK Toolchain Upgrade:** Play policy after Aug 31, 2026 requires `targetSdkVersion = 36` (Android 16), up from current `35` (may require JDK 21 / AGP 8.7+ or Capacitor 7+).
- [ ] **Approve Upload Keystore Creation:** Confirm offline backup location before generating release signing keystore.
- [ ] **Physical Device Validation (Nothing Phone (2a)):** Execute real-camera MediaPipe & WebView runtime suite when ready.

---

## 2. Play Console Compliance Checklist (Owner + Engineering Split)

### Engineering Tasks (Phases 2–9)
- [ ] Upgrade Android SDK target to **API 36 (Android 16)** (`platforms;android-36`, `build-tools;36.0.0`, `targetSdkVersion = 36`).
- [x] Restrict `AndroidManifest.xml` permissions strictly to `CAMERA`, `INTERNET`, `ACCESS_NETWORK_STATE`, `VIBRATE`.
- [x] Enforce strict HTTPS/WSS (`cleartextTrafficPermitted="false"`), WebView debug disabled (`webContentsDebuggingEnabled: false`), and `SEC-001` TLS WebSocket `AUTH` frame (verified on staging).
- [ ] Configure release signing upload keystore (stored strictly outside repo; never committed) & `minifyEnabled true` ProGuard verification.
- [ ] Build reproducible signed Android App Bundle (`.aab`) via `bundleRelease`.
- [x] Add Privacy disclosure, Version label, and onboarding replay in `SettingsScreen.tsx` (pending final verified email & Privacy Policy URL link).
- [ ] Capture authentic release-candidate phone screenshots (`Nothing Phone (2a)`) and `1024x500` feature graphic + verify adaptive/monochrome icons on real launcher.

### Owner / Legal Play Console Tasks (Phase 9–10)
- [ ] Confirm Play Developer account type & closed-testing requirement (**12 opted-in testers × 14 continuous days** applies to post-Nov 13, 2023 personal accounts).
- [ ] Opt into Google Play App Signing decision.
- [ ] Publish hosted Privacy Policy URL drafted in [PRIVACY_AND_DATA_SAFETY.md](file:///d:/Arwind/AI%20Projects/docs/PRIVACY_AND_DATA_SAFETY.md).
- [ ] Complete Play Console declarations with owner review: Data Safety worksheet, Ads (`No`), App Access / Reviewer instructions ([PLAY_STORE_LISTING.md](file:///d:/Arwind/AI%20Projects/docs/PLAY_STORE_LISTING.md)), IARC Content Rating, Target Audience (`13+` recommended), Category (`Games > Sports`), Verified Support Email.

---

## 3. First 72 Hours After Launch Monitoring Plan (Template for Phase 10 / Launch)

- Check Google Play Console **Android Vitals** (crash rate, ANR rate, excessive wakeups, slow cold starts).
- Monitor **Cloudflare Workers & Durable Objects observability logs/traces** (`wrangler.jsonc` already has observability enabled) for HTTP `4xx/5xx`, WebSocket close codes, and room creation spikes.
- Watch support inbox & closed/open feedback for device-specific camera permission or MediaPipe WASM initialization issues.
- Prepare hotfix branch & incremented `versionCode` process before staged production rollout (`10% -> 50% -> 100%`).
