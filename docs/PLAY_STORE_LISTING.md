# Google Play Store Listing Preparation (v1.0 Candidate)

**Status:** Draft for Owner Review (Not submitted to Google Play)  
**Target Package ID (Pending Final Registration):** `com.handcricket.live`  
**Brand Positioning:** Play hand cricket using real hand gestures through your phone's camera.

---

## 1. Store Metadata Copy

- **App Title (17 / 30 chars max):**  
  `Hand Cricket Live`
- **Short Description (61 / 80 chars max):**  
  `Play hand cricket using real hand gestures through your camera.`
- **Category:** `Games` → `Sports`
- **Primary Disclosures Required in Description:**
  - Camera permission is used for real-time hand gesture recognition; video frames are processed on-device.
  - AI Quick Match, Practice & Calibration, Statistics, Challenges, and Career work offline; **Play With Friends (Online Multiplayer)** requires an active internet connection.

### Full Description Draft (Review Against Final Shipped Features Before Upload)

> Show your hand. Own the pitch!
>
> **Hand Cricket Live** brings classic street and schoolyard hand cricket to your phone using real-time camera hand tracking. Hold 1 to 5 fingers (plus optional 0 and 6 modes) in front of your front camera when the countdown hits **SHOW** — different numbers score runs, matching numbers take or lose a wicket!
>
> **Key Features**
> - **Real Camera Hand Tracking:** Powered by on-device hand landmark recognition. Video frames stay strictly on your device and are never uploaded.
> - **Quick Match vs. AI:** Challenge Easy, Medium, and Hard computer opponents with simultaneous blind number reveals, 6-ball default innings, and Super Over tiebreakers.
> - **Play With Friends Online:** Create or share private room codes for real-time 2-player matches *(requires an internet connection)*.
> - **Hands-Free Options:** Configurable Auto-Next ball delivery, spoken countdowns, voice commentary, vibration feedback, and broadcast-style boundary & wicket effects.
> - **Practice & Calibration:** Quick two-step open-palm and closed-fist calibration plus live gesture testing.
> - **Career, Challenges & Stats:** Track runs, wickets, strike preferences, Daily Challenges, Career stages, and the Gully Knockout Cup locally on your device.
> - **Accessibility Support:** Includes a clearly labeled Manual Tap fallback, High Contrast UI mode, Reduced Motion mode, captions, and keyboard/switch-friendly controls.
>
> **Requirements & Privacy Notes**
> - Camera access is requested when you enter Practice or a Match to recognize hand numbers.
> - An internet connection is required for Online Private Rooms. Offline play is supported for Practice, Calibration, AI Quick Match, Career, Daily Challenges, and local Statistics.

### Initial Release Notes (`1.0.0` Draft)
- Initial Android release of Hand Cricket Live featuring on-device camera gesture recognition (`1–5`, optional `0` and `6`), Easy/Medium/Hard AI Quick Matches, Super Overs, Practice & Calibration, local Career & Daily Challenges, and Private Room Online Multiplayer.

### Support Contact (Owner Input Required)
- **Verified Support Email:** **`[PENDING OWNER INPUT — do NOT ship placeholder support@handcricket.live]`**
- **Website / Privacy Policy Link:** **`[PENDING OWNER HOSTED PRIVACY POLICY URL]`**

---

## 2. Graphic & Screenshot Asset Plan

> [!IMPORTANT]
> All phone screenshots and promotional graphics MUST be captured directly from the verified physical-device release candidate APK/AAB. Do not fabricate scoreboards, player rankings, user reviews, or unshipped features.

| Asset | Specification | Source / Plan | Status |
|---|---|---|---|
| **App Icon (Play Listing)** | `512 × 512 px` PNG (32-bit, no alpha transparency issues) | Export verified Night Stadium emblem matching adaptive icon (`public/icons/icon-512.png` / vector export) | Draft ready; verify final export |
| **Adaptive + Monochrome Icons** | `res/mipmap-anydpi-v26/ic_launcher*.xml` | Implemented (`ic_launcher_background`, `ic_launcher_foreground`, `ic_launcher_monochrome`) | Verified in APK; **Android launcher visual test pending** |
| **Feature Graphic** | `1024 × 500 px` PNG / JPG | Compose Night Stadium `#070C18` background, Hand Cricket Live emblem, and authentic release-candidate UI crop + *"Show Your Hand. Own the Pitch."* | Pending release-candidate screenshots |
| **Phone Screenshots** | Minimum 4 (recommend 6–8), `16:9` / `9:16` PNG/JPG | Capture on **Nothing Phone (2a)** showing: (1) Home Hero + Career snapshot, (2) Practice & Calibration live tracking, (3) Live Match countdown / hand reveal, (4) Six/Wicket celebration, (5) Statistics dashboard, (6) Private Room Multiplayer lobby | **Pending physical device test** |
| **Tablet Screenshots** | Only if `Large screens / Tablets` explicitly supported | Evaluate layout on tablet or exclude tablet claims until verified | Deferred / Evaluate |
| **Promo Video** | Optional YouTube URL | Record 30s real hand-play demo only after physical camera validation passes | Optional (Post-Phase 8) |

---

## 3. Reviewer Access Instructions (`App Access` Console Section)

Provide clear reviewer notes in Play Console when submitting:
1. **No Account Required:** Players can play immediately without sign-in/registration.
2. **Camera Requirement:** Core gameplay uses the front/rear camera (`Practice & Calibration` or `PLAY NOW -> Start Toss`) with a live hand showing `1–5` fingers. Reviewers testing in an automated or camera-restricted harness can also toggle **Manual Input / Fallback** on Match Setup or Practice to exercise full innings, Super Over, Career, and Challenges.
3. **Multiplayer Testing:** Open `Play With Friends` on two test devices with internet access: Device A taps **Create Room** (`HOST`), shares the 6-character code (`ROOM_CODE`) to Device B (**Join Room**, `GUEST`), both tap **Ready**, and complete Toss + Balls.
