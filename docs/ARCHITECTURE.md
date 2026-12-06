# Hand Cricket Live — Verified Architecture Map

**Verified Commit:** `759092f` (inspecting `src/`, `worker/`, `public/`, `wrangler.jsonc`)

---

## 1. System & Cloudflare Architecture Diagram

```mermaid
flowchart TB
    subgraph CLIENT["Client App (Web PWA & Planned Capacitor Android Shell)"]
        UI["React 18 UI Screens<br/>Home, Practice, Match, Multiplayer, Challenges, Career, Stats, Settings"]
        ENGINE["Shared Deterministic Engine<br/>src/engine/ (scoring, toss, innings, superOver, matchState)"]
        AI["Local AI Opponent<br/>src/ai/ (Easy, Medium, Hard — pre-reveal selection)"]
        VISION["On-Device Vision Pipeline<br/>src/vision/ + @mediapipe/tasks-vision (WASM/WebGL)"]
        FEEDBACK["Feedback Adapters<br/>soundService (Web Audio), speechService, hapticsService"]
        LOCAL_STORE["Client Storage<br/>localStorage (primary) + IndexedDB (write-only mirror)"]
        WS_CLIENT["MultiplayerSocketClient<br/>src/multiplayer/client/MultiplayerClient.ts"]
    end

    subgraph CF["Cloudflare Edge (wrangler.jsonc)"]
        WORKER["Worker Entrypoint<br/>worker/index.ts<br/>/api/health, /api/rooms, /api/rooms/:code/join, /ws/rooms/:code"]
        ASSETS["Workers Static Assets<br/>env.ASSETS (./dist + /mediapipe/*)"]
        DO["Durable Object: MatchRoomDO<br/>worker/durable-objects/MatchRoomDO.ts<br/>WebSocket Hibernation + Alarms"]
        DO_SQL["Per-Room Embedded SQLite<br/>room_state table (state_json)"]
        ROOM_ENGINE["Authoritative Room Engine<br/>worker/multiplayer/roomEngine.ts<br/>(reuses src/engine/*)"]
    end

    UI --> ENGINE
    UI --> AI
    UI --> VISION
    UI --> FEEDBACK
    UI --> LOCAL_STORE
    UI --> WS_CLIENT

    WS_CLIENT -- "HTTPS POST/GET + WSS (/api/*, /ws/*)<br/>[BUG: currently relative URLs]" --> WORKER
    WORKER -- "Static files (Web/PWA)" --> ASSETS
    WORKER -- "getByName(roomCode)" --> DO
    DO --> ROOM_ENGINE
    DO --> DO_SQL
```

---

## 2. Cloudflare Backend Audit (Confirmed Details)

| Area | Verified Implementation | Source |
|---|---|---|
| **Cloudflare Products Used** | Workers, Workers Static Assets (`ASSETS`), Durable Objects with SQLite (`MATCH_ROOMS` / `MatchRoomDO`), Workers Observability (Logs & Traces) | `wrangler.jsonc` |
| **HTTP Routes** | `GET /api/health`, `POST /api/rooms`, `GET /api/rooms/:code`, `POST /api/rooms/:code/join`, `GET /ws/rooms/:code`, fallback `env.ASSETS.fetch(request)` | `worker/index.ts` |
| **WebSocket Transport** | Hibernatable WebSockets (`ctx.acceptWebSocket(server)`, `webSocketMessage`, `webSocketClose`, `serializeAttachment({ seat, token })`) | `worker/durable-objects/MatchRoomDO.ts` |
| **Room Lifecycle & Alarms** | `WAITING_FOR_PLAYERS` → `READY_CHECK` → `IN_MATCH` (`TOSS` → `LOCK_WINDOW` → `BALL_RESULT` → `INNINGS_BREAK`) → `COMPLETED`; single DO alarm manages ball deadlines (`+200ms`), auto-advance (`2100ms`/`2800ms`), 20s reconnect grace, and 30m idle TTL (`deleteAll()`) | `MatchRoomDO.ts`, `roomEngine.ts` |
| **Match Authority** | Server owns room creation, toss parity, ball IDs, lock deadlines (`BALL_WINDOW_MS = 4200ms` + `350ms` network grace), scoring, innings, Super Over, and match result | `worker/multiplayer/roomEngine.ts` |
| **Duplicate / Anti-Cheat** | Rejects `ballId` mismatch, `now > lockDeadlineAt + 350`, duplicate `requestId` (last 100 stored), double-lock by same seat, and disabled gestures (`isGestureEnabled`); `sanitizeRoomState` omits opponent choices until resolved | `worker/multiplayer/roomEngine.ts` |
| **Identity & Auth** | Anonymous room-scoped `crypto.randomUUID()` `playerToken` issued on create/join; authenticated on WebSocket upgrade query param `?token=...` | `MatchRoomDO.ts`, `roomEngine.ts` |
| **Rate Limiting** | In-memory per-isolate `Map` (`20/min` create, `30/min` join per `CF-Connecting-IP`); resets on isolate eviction (not global) | `worker/index.ts` |
| **CORS** | **Absent** — no `Access-Control-Allow-Origin` headers on `/api/*` (breaks Capacitor Android `https://localhost` origin) | `worker/index.ts` |
| **Server-Side Profile/Career Storage** | **None** — D1/KV not configured; profile, career, challenges, and stats live strictly on client device | `wrangler.jsonc`, `localStore.ts` |
| **Env Separation** | Single production config in `wrangler.jsonc`; no separate `staging` environment block yet | `wrangler.jsonc` |
