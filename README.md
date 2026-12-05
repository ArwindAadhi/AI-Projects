# Hand Cricket Live

A mobile-first, camera-driven digital hand cricket game built with React, TypeScript, Vite, Tailwind CSS, MediaPipe Hand Landmarker, PWA offline support, and Cloudflare Workers + Durable Objects real-time multiplayer.

---

## Implemented Features

- **Real-Time On-Device Hand Tracking (`src/vision/`):**
  - Uses `@mediapipe/tasks-vision` (`HandLandmarker`) running locally on WebGL/WASM with CPU fallback.
  - Hand-relative geometry classifier supporting `1–5` (default), optional `0` (closed fist) & `6` (thumb only), left/right hands, mirrored previews, multi-hand rejection, low-light warnings, and open-palm/closed-fist calibration.
  - Gesture state machine: `WAITING_FOR_HAND → HAND_DETECTED → CLASSIFYING → STABLE_GESTURE → LOCKED` (or `NO_VALID_GESTURE` at deadline).
- **Hands-Free Mobile Gameplay & Visual Polish (`src/services/`, `src/components/match/`):**
  - Optional **Auto-Next Ball** (`2 → 1 → GO`) with cancel button and `visibilitychange` background pause/resume.
  - **Spoken Countdown** (`"Three"`, `"Two"`, `"One"`, `"Show!"`) & **Voice Commentary** via Web Speech API.
  - **Haptic Feedback** via `navigator.vibrate` (respects `prefers-reduced-motion`).
  - **Animated AI Hand Reveal**, **Wicket Shatter** SVG animation, **4 & 6 Boundary FX**, **Victory Confetti**, and **4 Stadium Themes**.
- **Progressive Web App (`public/manifest.webmanifest`, `public/sw.js`):**
  - Installable standalone mobile/desktop app with custom PNG icons (`192x192`, `512x512`, maskable, `apple-touch-icon`).
  - Offline app shell + cached MediaPipe WASM/model assets so AI Quick Match, Practice, Camera tracking, Stats, and Career work offline.
- **Play With Friends — Real-Time Multiplayer (`worker/`, `src/multiplayer/`):**
  - Authoritative **Cloudflare Worker** + **SQLite-backed Durable Object (`MatchRoomDO`)** with **WebSocket Hibernation** and **Alarms**.
  - Private 6-character room codes, shareable invite links (`?room=CODE`), Ready Check, server-resolved Toss, simultaneous hidden-move lock windows, 20-second reconnect grace recovery, and rematch voting.
- **Daily Challenges, Progression, Career & Tournaments (`src/challenges/`, `src/career/`):**
  - Daily rotating objectives with XP/Coin rewards and duplicate-claim protection.
  - Cosmetic Hand Style unlocks (`CLASSIC`, `GOLD_PRO`, `CYBER_NEON`, `CRIMSON_ACE`) and Trophy Badges.
  - 3-tier Career Ladder (**Gully Circuit** → **Club & District** → **Premier & National**) and the **Gully Knockout Cup** 3-round bracket tournament.
  - Dual persistence via `localStorage` and **IndexedDB** (`src/storage/`).

---

## Project Structure

```text
├── public/
│   ├── _headers
│   ├── manifest.webmanifest
│   ├── sw.js
│   ├── icons/                 # 180, 192, 512, maskable-512 PNG icons
│   └── mediapipe/             # Self-hosted hand_landmarker.task & WASM runtime
├── src/
│   ├── ai/                    # Easy / Medium / Hard computer opponents
│   ├── career/                # Progression, unlocks, Career stages & Tournament logic
│   ├── challenges/            # Daily Challenges catalogue & reward claims
│   ├── components/            # Modular UI screens & widgets
│   ├── engine/                # Deterministic rules, toss, scoring, innings, Super Over
│   ├── hooks/                 # useCameraGestures
│   ├── multiplayer/           # Typed WebSocket protocol & client socket manager
│   ├── pwa/                   # Install prompt, offline & SW update hook
│   ├── services/              # Sound synthesis, Speech API, Haptics, Analytics
│   ├── storage/               # LocalStorage + IndexedDB persistence
│   ├── styles/                # Tailwind CSS, 4 stadium themes, animations
│   ├── types/                 # Strict TypeScript definitions
│   └── vision/                # MediaPipe loader, classifier, smoother, calibration
└── worker/
    ├── index.ts               # Cloudflare Worker API & asset router
    ├── durable-objects/
    │   └── MatchRoomDO.ts     # SQLite + WebSocket Hibernation room Durable Object
    └── multiplayer/
        └── roomEngine.ts      # Server-authoritative room & anti-cheat state engine
```

---

## WebSocket Protocol & Anti-Cheat Design

- **Room Creation & Joining:** `POST /api/rooms` allocates a 6-character room code and issues a `crypto.randomUUID()` `playerToken` for `HOST`. `POST /api/rooms/:code/join` validates room availability and issues a `playerToken` for `GUEST`.
- **Authenticated Upgrade:** `GET /ws/rooms/:code?token=...` validates the token inside `MatchRoomDO` before upgrading to WebSocket (`101`).
- **Hidden Simultaneous Submissions:** Neither `TOSS_SUBMIT` nor `MOVE_SUBMIT` reveals a player's choice to their opponent until **both** players lock or the server's `lockDeadlineAt` alarm fires.
- **Validation Guards:** Server enforces `ballId` match, `now <= lockDeadlineAt + 350ms`, enabled gesture range (`isGestureEnabled`), per-ball single-lock uniqueness, and `requestId` deduplication.

---

## Local Development

```bash
# Install dependencies
npm install

# Run frontend Vite dev server (offline AI, practice, camera, PWA)
npm run dev

# Run full Cloudflare Worker + Durable Objects + Static Assets locally
npm run build
npx wrangler dev
```

---

## Testing & Verification

```bash
# Run unit & integration tests (Vitest)
npm test

# Typecheck client + worker + build production bundle
npm run build
```

---

## Cloudflare Production Deployment

### Prerequisites & Configuration
- `wrangler.jsonc` configures:
  - Worker entry: `./worker/index.ts`
  - Static Assets: `./dist` (`not_found_handling: "single-page-application"`, `binding: "ASSETS"`)
  - Durable Object: `MATCH_ROOMS` → `MatchRoomDO` (SQLite migration `v1`)
  - Observability: Workers Logs & Traces enabled
- No client-exposed secrets are used. If you later add private API keys, store them via:
  ```bash
  npx wrangler secret put SECRET_NAME
  ```

### Deploy to Your Cloudflare Account
```bash
# 1. Authenticate Wrangler once in your browser
npx wrangler login

# 2. Verify TypeScript, tests, and bundle
npm test
npm run build

# 3. Deploy Worker + Durable Object + Static Assets
npm run deploy
```

### Staging / Dry-Run & Rollback
```bash
# Preview packaging without deploying
npx wrangler deploy --dry-run

# Roll back to previous Worker version if needed
npx wrangler rollback
```
