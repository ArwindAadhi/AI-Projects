# Android SDK Target, Release Signing & Play Testing Preparation

**Last Updated:** 2026-12-06  
**Status:** Preparation & Policy Verification Complete — **NO Keystore Created & NO Play Registration Executed**

---

## 1. Current Google Play SDK & Tooling Compliance Review

Verified against Google Play target API policy deadlines as of late 2026:

| Policy Item | Current Requirement (Verified via Search) | Current Repo State | Required Engineering Action Before Phase 9 Upload |
|---|---|---|---|
| **Target API Level (`targetSdkVersion`)** | New apps & updates after **August 31, 2026** (Nov 1, 2026 max extension) must target **Android 16 (API level 36)** or higher. | `compileSdkVersion = 35`, `targetSdkVersion = 35` in `android/variables.gradle`. | Install Android SDK `platforms;android-36` & `build-tools;36.0.0`, update AGP (`8.7+` / Capacitor 7+ or JDK 21) so `compileSdk = 36` & `targetSdk = 36` build cleanly without warnings. |
| **Minimum SDK Level (`minSdkVersion`)** | Supported by Play; Capacitor 6 baseline `>= 23`/`24`. | `minSdkVersion = 24` (Android 7.0). | Preserve `24` (verify WebGL/WASM MediaPipe compatibility on real low/mid-range Android hardware). |
| **Bundle Format** | Signed **Android App Bundle (`.aab`)** required for new Play Store apps (not `.apk`). | `assembleDebug` tested `.apk` only; `bundleRelease` not configured with release signing yet. | Configure release signing + run `./gradlew bundleRelease` in Phase 9 after Gate approvals. |
| **Legacy Launcher Icons & Lint** | Adaptive + Monochrome (`ic_launcher_monochrome`) + crisp `512x512` store icon. | Custom Night Stadium vector adaptive/monochrome icons integrated; `0` lint errors (`21` warnings incl. 5 `IconLauncherShape` on legacy square PNG). | Optionally round corners on legacy `mipmap-*/ic_launcher.png` & refine `DataExtractionRules` <31 attribute before final AAB build. |

---

## 2. Release Signing Strategy & Google Play App Signing

> [!CAUTION]
> **DO NOT create, share, or commit a release keystore without explicit owner approval and offline backup storage.**

### Recommended Strategy: Google Play App Signing + Dedicated Upload Key
1. **Google Play App Signing (Recommended):** Google securely stores and manages the **App Signing Key** used to sign APKs delivered to users via Play Store. You sign `.aab` uploads with a separate **Upload Key** (generated locally via `keytool`).
   - *Why:* If an upload key is ever lost or compromised, the Play Console account owner can request an **upload key reset** via Google Play Support without breaking updates for existing players. By contrast, managing your own final signing key without Play App Signing means losing that keystore **permanently prevents shipping updates** under `com.handcricket.live`.
2. **Storage & Backup Rules (When Owner Approves Keystore Creation):**
   - Generate upload keystore **outside** the repository (e.g. a dedicated secure folder / encrypted backup drive, **never** inside `d:\Arwind\AI Projects`).
   - Store passwords and `keystore.properties` strictly **outside Git** (`.gitignore` already excludes release secrets; verify `git status` before every commit).
   - Back up the `.jks`/`.keystore` file + key alias + keystore/key passwords in at least two offline/password-manager vaults owned by you before the first Play upload.
3. **Debug Features Check Prior to Release `.aab`:**
   - `capacitor.config.ts` already sets `android.webContentsDebuggingEnabled: false` and `server.cleartext: false`.
   - `android/app/build.gradle` `release` buildType should set `minifyEnabled true` / `shrinkResources` (verify ProGuard keeps Capacitor & `NativeSystemPlugin` classes cleanly!) before final `.aab` testing.

---

## 3. Internal Testing & Closed Testing Preparation (`12 Testers × 14 Days`)

Verified Google Play Console policy:
- For **personal Play Developer accounts created on or after November 13, 2023**, Google requires a **Closed Testing** track with at least **12 opted-in testers remaining continuously opted in for at least 14 consecutive days** before applying for Production access. *(Organization accounts and personal accounts created before Nov 13, 2023 are exempt — confirm your Play Console account type & creation date in Phase 9.)*

### Suggested Closed-Beta Verification Script for Testers (When Release Candidate Built)
Ask testers (including **Nothing Phone (2a)**, low-range older Android, different skin tones, bright & warm indoor lighting, Wi-Fi + mobile data) to test and report:
1. Install from Play Closed Testing opt-in link -> complete 3-step onboarding & first camera prompt -> measure time to first playable ball.
2. Complete Practice open-palm/fist calibration and test gestures `1–6` cleanly.
3. Play 2+ AI Quick Matches (1 with camera, 1 toggling Airplane Mode offline / Manual Input) + 1 Background -> Resume test + Hardware Back confirmation test.
4. Play 1 Online Private Room match with another tester + test temporary Wi-Fi drop & 20s reconnect recovery.
5. Collect crash/ANR reports + answers on unclear instructions, misdetected gestures, or lost progress.
