import type { MatchRulesConfig } from '../../types';
import type { ClientWsMessage, ServerWsMessage } from '../protocol';
import {
  DEFAULT_NATIVE_API_BASE,
  resolveMultiplayerEndpoints,
  type ResolvedMultiplayerEndpoints,
} from '../endpoints';
import { isNativePlatform } from '../../platform/androidPlatform';
import { sanitizeDisplayName } from '../../utils/sanitize';

export { DEFAULT_NATIVE_API_BASE, resolveMultiplayerEndpoints, type ResolvedMultiplayerEndpoints };
const HTTP_TIMEOUT_MS = 10_000;

export interface CreateRoomResponse {
  roomCode: string;
  playerToken: string;
  wsPath: string;
}

export interface JoinRoomResponse {
  roomCode: string;
  playerToken: string;
  config: MatchRulesConfig;
  wsPath: string;
}

export interface RoomSession {
  roomCode: string;
  playerToken: string;
}

function getEndpoints(): ResolvedMultiplayerEndpoints {
  const envBase =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_API_BASE_URL === 'string'
      ? import.meta.env.VITE_API_BASE_URL
      : '';

  return resolveMultiplayerEndpoints({
    isNative: isNativePlatform(),
    configuredApiBase: envBase,
    windowOrigin: typeof window !== 'undefined' ? window.location.origin : DEFAULT_NATIVE_API_BASE,
    windowProtocol:
      typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss:' : 'ws:',
    windowHost: typeof window !== 'undefined' ? window.location.host : 'localhost',
  });
}

export function getShareableInviteUrl(roomCode: string): string {
  const { shareOrigin } = getEndpoints();
  return `${shareOrigin}/?room=${encodeURIComponent(roomCode.trim().toUpperCase())}`;
}

const SESSION_STORAGE_KEY = 'hcl_multiplayer_session_v1';

export function saveMultiplayerSession(session: RoomSession | null): void {
  try {
    if (!session) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage unavailability
  }
}

export function loadMultiplayerSession(): RoomSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RoomSession>;
    if (typeof parsed.roomCode === 'string' && typeof parsed.playerToken === 'string') {
      return { roomCode: parsed.roomCode, playerToken: parsed.playerToken };
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Request timed out. Check your internet connection and retry.');
    }
    throw new Error('Could not reach multiplayer server. Verify your connection and try again.');
  } finally {
    window.clearTimeout(timer);
  }
}

export async function createMultiplayerRoom(params: {
  displayName: string;
  config: MatchRulesConfig;
}): Promise<CreateRoomResponse> {
  const { apiBase } = getEndpoints();
  const safeName = sanitizeDisplayName(params.displayName, 'Host');
  const res = await fetchWithTimeout(`${apiBase}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName: safeName, config: params.config }),
  });
  const data = (await res.json()) as CreateRoomResponse & { message?: string };
  if (!res.ok) {
    throw new Error(data.message || 'Failed to create room.');
  }
  return data;
}

export async function joinMultiplayerRoom(params: {
  roomCode: string;
  displayName: string;
}): Promise<JoinRoomResponse> {
  const { apiBase } = getEndpoints();
  const code = params.roomCode.trim().toUpperCase();
  const safeName = sanitizeDisplayName(params.displayName, 'Guest');
  const res = await fetchWithTimeout(`${apiBase}/api/rooms/${encodeURIComponent(code)}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName: safeName }),
  });
  const data = (await res.json()) as JoinRoomResponse & { message?: string };
  if (!res.ok) {
    throw new Error(data.message || 'Could not join room.');
  }
  return data;
}

export class MultiplayerSocketClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private manuallyClosed = false;
  private readonly roomCode: string;
  private readonly token: string;
  private readonly onMessage: (msg: ServerWsMessage) => void;
  private readonly onConnectionChange: (connected: boolean, reconnecting: boolean) => void;

  constructor(options: {
    roomCode: string;
    token: string;
    onMessage: (msg: ServerWsMessage) => void;
    onConnectionChange: (connected: boolean, reconnecting: boolean) => void;
  }) {
    this.roomCode = options.roomCode;
    this.token = options.token;
    this.onMessage = options.onMessage;
    this.onConnectionChange = options.onConnectionChange;
  }

  public connect(): void {
    this.manuallyClosed = false;
    this.openSocket();
  }

  private openSocket(): void {
    if (this.manuallyClosed) return;
    const { wsBase } = getEndpoints();
    const url = `${wsBase}/ws/rooms/${encodeURIComponent(this.roomCode)}`;

    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      // Authenticate via initial TLS WebSocket frame instead of URL query parameters (SEC-001)
      ws.send(JSON.stringify({ type: 'AUTH', token: this.token } satisfies ClientWsMessage));
    };

    ws.onmessage = (event) => {
      if (typeof event.data !== 'string') return;
      try {
        const parsed = JSON.parse(event.data) as ServerWsMessage;
        if (parsed.type === 'AUTH_OK') {
          this.onConnectionChange(true, false);
          this.startHeartbeat();
          return;
        }
        this.onMessage(parsed);
      } catch {
        // Ignore malformed server packet
      }
    };

    ws.onclose = () => {
      this.stopHeartbeat();
      if (this.manuallyClosed) {
        this.onConnectionChange(false, false);
        return;
      }
      this.onConnectionChange(false, true);
      this.reconnectTimer = window.setTimeout(() => {
        this.openSocket();
      }, 1500);
    };

    ws.onerror = () => {
      // onclose handles reconnect
    };
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.pingTimer = window.setInterval(() => {
      this.send({ type: 'PING', clientTime: Date.now() });
    }, 10_000);
  }

  private stopHeartbeat(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  public send(msg: ClientWsMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  public disconnect(): void {
    this.manuallyClosed = true;
    this.stopHeartbeat();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close(1000, 'Left room');
      this.ws = null;
    }
  }
}
