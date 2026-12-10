# Privacy Policy Draft, Permissions Review & Google Play Data Safety Worksheet

**Last Updated:** 2026-12-06  
**Source of Truth:** Verified code flows documented in [DATA_FLOW.md](file:///d:/Arwind/AI%20Projects/docs/DATA_FLOW.md).  
**Owner Review Required:** Mark `[PENDING OWNER INPUT]` fields before publishing to a public HTTPS URL and completing Play Console forms.

---

## 1. Permission & SDK Compliance Audit

| Android Permission (`AndroidManifest.xml`) | Play Policy / Purpose Justification | Sensitive / Runtime? | Verified Code Usage |
|---|---|---|---|
| `android.permission.CAMERA` | Real-time on-device hand gesture recognition (`1–5`, optional `0`/`6`) during Practice and Matches. | **Yes (Runtime prompt)** | `useCameraGestures.ts` (`getUserMedia`) + Capacitor `BridgeWebChromeClient`; never requested on Home screen. |
| `android.permission.INTERNET` | Optional Online Multiplayer (`Play With Friends`) HTTPS/WSS calls to Cloudflare Workers + initial fallback font/WASM load if offline assets absent. | Normal | `MultiplayerClient.ts` (`/api/*`, `/ws/*`), fallback CDN check in `handLandmarker.ts`. |
| `android.permission.ACCESS_NETWORK_STATE` | Detect online/offline state cleanly (`navigator.onLine`) to show accurate Offline Mode banner and prevent online room dead ends. | Normal | `usePwaInstall.ts`, `PwaStatusBanner.tsx`, `MultiplayerRoomScreen.tsx`. |
| `android.permission.VIBRATE` | Optional tactile feedback on ball reveal, boundaries, wickets, and wins (disabled when user toggles Haptics off or Reduced Motion on). | Normal | `hapticsService.ts`. |

> **Confirmed Absent Permissions:** Zero location, contacts, microphone (`RECORD_AUDIO`), storage/media gallery, Bluetooth, camera-background, or advertising ID (`AD_ID`) permissions exist in `AndroidManifest.xml`.

---

## 2. Google Play Data Safety Worksheet (Draft Traced to `DATA_FLOW.md`)

> [!NOTE]
> Play Data Safety distinguishes **in-memory ephemeral processing** from **collected/retained user data** transmitted off the device. Have the owner/legal reviewer confirm exact Data Safety toggles in Play Console before submission.

| Play Console Question | Verified App Behavior | Draft Answer / Notes |
|---|---|---|
| **Does your app collect or share any of the required user data types?** | Camera frames never leave the device (`on-device only`). Local stats/history stay in Android WebView `localStorage`/`IndexedDB`. When playing **Online Multiplayer**, `displayName` and locked numeric moves (`0–6`) are sent to Cloudflare Workers/DO for up to 30 min room lifetime (`deleteAll()` on expiry), and worker HTTP observability logs edge request metadata. | Recommend disclosing **Optional ephemeral App Activity / In-app room display name** transmitted to Cloudflare Workers strictly for Online Multiplayer functionality & operational security (check Play Data Safety ephemerality exception with owner/legal). Camera images/video are **never** collected or shared off-device. |
| **Are there third-party analytics, crash reporting, or advertising SDKs?** | None present in `package.json` (`react`, `react-dom`, `lucide-react`, `@mediapipe/tasks-vision`, `@capacitor/core`, `@capacitor/app`). `analyticsService.ts` buffers up to 200 events strictly in local RAM and never sends them over the network. | **No ads (`AD_ID` absent), no third-party analytics/ad SDKs.** |
| **Is all data encrypted in transit?** | Yes — `capacitor.config.ts` sets `cleartext: false`, `network_security_config.xml` sets `cleartextTrafficPermitted="false"`, and staging/production multiplayer endpoints enforce `https://` and `wss://` (with initial TLS WebSocket `AUTH` frame). *(Google Fonts link in `index.html` is also `https://`.)* | **Yes.** |
| **Do you provide a way for users to request data deletion?** | No user accounts exist. Local profile, match history, stats, calibration, challenges, and career progress can be erased immediately via **Settings → Reset Data** (`clearIndexedDbData` + `localStorage` reset). Online room state auto-expires cleanly (`30 minutes` idle TTL). | **No account deletion needed (no accounts); provide clear instructions for Settings → Reset Data.** |

---

## 3. Target Audience & Content Rating (IARC) Preparation

- **Target Age Recommendation:** **13+ (Teens & Older)** unless owner chooses to adapt privacy & multiplayer safeguards for Google Play's Families / Children policies. Setting the target audience to include under-13 children triggers strict Families requirements (Play-certified SDK checks, neutral age-gating / UGC controls on custom display names in multiplayer).
- **Content Rating (IARC) Inputs:**
  - Category: Sports Game (Hand Cricket).
  - Violence / Gore / Sexual / Gambling / Drugs: **None** (simulated wickets shatter cartoon stumps).
  - Users Interact Online?: **Yes (Private Room Code 2-player sessions with user-entered display names; no public chat or open matchmaking)**. Note `SEC-004` display-name sanitization exists; consider adding an in-room "Leave/Mute/Report" or preset-name option if younger audiences are targeted.
  - Shares User Location / Purchases Digital Goods / Ads?: **No.**

---

## 4. Privacy Policy Draft (For Hosted URL — Owner Review Required)

> **Hosted Privacy Policy URL:** **`[PENDING OWNER HOSTED URL]`**  
> **Contact / Support Email:** **`[PENDING OWNER VERIFIED SUPPORT EMAIL]`**  
> **Effective Date:** `[DATE PRIOR TO PLAY STORE LAUNCH]`

### Draft Text

**1. Overview**  
Hand Cricket Live ("the App") is a camera-driven digital hand cricket game. We respect your privacy and minimize data handling to what is strictly necessary to run gameplay.

**2. Camera Usage (On-Device Only)**  
When you enter Practice, Calibration, or a Match using camera controls, the App requests Android Camera permission (`CAMERA`). Video frames are processed **exclusively in temporary memory on your device** using MediaPipe to detect hand landmark coordinates and recognize numbers (`0–6`). Raw camera images or video recordings are **never uploaded, stored on servers, or shared with third parties**. You may revoke Camera permission in Android Settings or switch to Manual Input at any time.

**3. Local Game Data & Preferences**  
Your guest profile display name, audio/accessibility settings, calibration thresholds, statistics, match history, Daily Challenges, and Career progress are saved locally on your device using browser/WebView storage (`localStorage` and `IndexedDB`). You can erase all local game records at any time from **Settings → Reset Data** or by uninstalling the App.

**4. Optional Online Multiplayer ("Play With Friends")**  
If you choose to create or join an Online Private Room (requires internet access):
- Your chosen display name, room code, session token, and locked turn numbers (`0–6`) are transmitted over encrypted `HTTPS` / `WSS` connections to our Cloudflare Workers and Durable Objects backend strictly to coordinate the 2-player match.
- Multiplayer rooms are ephemeral and automatically expire and delete their stored state (`30 minutes` of inactivity).
- Standard operational network/error logs (such as IP rate-limiting telemetry and Worker observability metrics) are processed by Cloudflare edge infrastructure to protect service availability and prevent abuse.

**5. No Accounts, Ads, or Data Sales**  
The App does not require user registration, does not display third-party advertisements, and does not sell personal data.

**6. Children's Privacy**  
Hand Cricket Live is intended for general/teen players aged 13+ (or applicable local digital consent age). Please contact us if you believe a child has submitted personal details so we can assist promptly.

**7. Contact Us**  
For privacy questions or support inquiries, contact: **`[PENDING OWNER VERIFIED SUPPORT EMAIL]`**
