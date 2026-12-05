import type { MatchRulesConfig } from '../../types';
import type { ClientWsMessage, ServerWsMessage } from '../protocol';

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

export async function createMultiplayerRoom(params: {
  displayName: string;
  config: MatchRulesConfig;
}): Promise<CreateRoomResponse> {
  const res = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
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
  const code = params.roomCode.trim().toUpperCase();
  const res = await fetch(`/api/rooms/${encodeURIComponent(code)}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName: params.displayName }),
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
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws/rooms/${encodeURIComponent(this.roomCode)}?token=${encodeURIComponent(this.token)}`;

    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.onConnectionChange(true, false);
      this.startHeartbeat();
    };

    ws.onmessage = (event) => {
      if (typeof event.data !== 'string') return;
      try {
        const parsed = JSON.parse(event.data) as ServerWsMessage;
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
