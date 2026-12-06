import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Keyboard,
  LogOut,
  Plus,
  RotateCcw,
  Share2,
  Shield,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  CalibrationProfile,
  CricketRole,
  GestureNumber,
  MatchRulesConfig,
  PlayerSettings,
  TossCall,
} from '../../types';
import type { SanitizedRoomState, ServerWsMessage } from '../../multiplayer/protocol';
import { DEFAULT_MATCH_RULES } from '../../engine/gameRules';
import {
  MultiplayerSocketClient,
  createMultiplayerRoom,
  getShareableInviteUrl,
  joinMultiplayerRoom,
  loadMultiplayerSession,
  saveMultiplayerSession,
} from '../../multiplayer/client/MultiplayerClient';
import { useCameraGestures } from '../../hooks/useCameraGestures';
import { soundService } from '../../services/soundService';
import { speechService } from '../../services/speechService';
import { hapticsService } from '../../services/hapticsService';
import { CameraFeedView } from '../camera/CameraFeedView';
import { CameraPermissionCard } from '../camera/CameraPermissionCard';
import { HandIllustration } from '../common/HandIllustration';
import { ManualNumberPad } from '../common/ManualNumberPad';
import { WicketShatterOverlay } from '../match/WicketShatterOverlay';

interface MultiplayerRoomScreenProps {
  playerName: string;
  settings: PlayerSettings;
  calibration: CalibrationProfile;
  isOnline: boolean;
  initialRoomCode?: string | null;
  onExit: () => void;
}

export const MultiplayerRoomScreen: React.FC<MultiplayerRoomScreenProps> = ({
  playerName,
  settings,
  calibration,
  isOnline,
  initialRoomCode = null,
  onExit,
}) => {
  const [joinCode, setJoinCode] = useState(initialRoomCode ?? '');
  const [config, setConfig] = useState<MatchRulesConfig>({ ...DEFAULT_MATCH_RULES });
  const [roomState, setRoomState] = useState<SanitizedRoomState | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [wsReconnecting, setWsReconnecting] = useState(false);
  const [useManualMode, setUseManualMode] = useState(settings.manualFallbackEnabled);
  const [manualChoice, setManualChoice] = useState<GestureNumber | null>(null);
  const [ballCountdownSec, setBallCountdownSec] = useState<number>(0);

  const clientRef = useRef<MultiplayerSocketClient | null>(null);
  const manualChoiceRef = useRef<GestureNumber | null>(null);
  manualChoiceRef.current = manualChoice;
  const useManualRef = useRef(useManualMode);
  useManualRef.current = useManualMode;
  const submittedBallIdRef = useRef<string | null>(null);

  const activeConfig = roomState?.config ?? config;

  const {
    videoRef,
    canvasRef,
    permissionStatus,
    errorMessage: camError,
    modelLoading,
    smoothed,
    fps,
    startCamera,
    stopCamera,
    resetForNewBall,
    lockAtShow,
  } = useCameraGestures({
    config: activeConfig,
    calibration,
    mirror: settings.mirrorCamera,
    preferredDeviceId: settings.preferredCameraId,
    active: Boolean(roomState) && !useManualMode,
  });

  const handleServerMessage = useCallback(
    (msg: ServerWsMessage) => {
      if (msg.type === 'ERROR') {
        setErrorMsg(msg.message);
        return;
      }
      if (msg.type === 'ROOM_STATE' || msg.type === 'MATCH_START' || msg.type === 'INNINGS_END') {
        setRoomState(msg.state);
        setErrorMsg(null);
      } else if (msg.type === 'BALL_START') {
        setManualChoice(null);
        submittedBallIdRef.current = null;
        resetForNewBall();
        soundService.playCountdownTick(3);
      } else if (msg.type === 'BALL_RESULT') {
        setRoomState(msg.state);
        const r = msg.resolution;
        if (r.isWicket) {
          soundService.playWicket();
          hapticsService.wicket();
        } else if (r.outcome === 'RUNS') {
          soundService.playBatHit(r.runsScored);
          if (r.runsScored >= 4) hapticsService.boundary();
          else hapticsService.ballReveal();
        } else {
          soundService.playDot();
          hapticsService.ballReveal();
        }
        speechService.speakBallOutcome({
          isWicket: r.isWicket,
          runsScored: r.runsScored,
          outcome: r.outcome,
          seed: r.sequenceNumber,
        });
      } else if (msg.type === 'MATCH_END') {
        setRoomState(msg.state);
        if (msg.result.winnerSeat === msg.state.yourSeat) {
          soundService.playVictory();
          hapticsService.victory();
        } else if (msg.result.winnerSeat !== 'DRAW') {
          soundService.playDefeat();
        }
      } else if (msg.type === 'PLAYER_DISCONNECTED') {
        setErrorMsg('Opponent disconnected — waiting up to 20s for reconnection.');
      } else if (msg.type === 'PLAYER_RECONNECTED') {
        setErrorMsg(null);
      }
    },
    [resetForNewBall]
  );

  const connectToRoom = useCallback(
    (roomCode: string, token: string) => {
      clientRef.current?.disconnect();
      saveMultiplayerSession({ roomCode, playerToken: token });
      const sock = new MultiplayerSocketClient({
        roomCode,
        token,
        onMessage: handleServerMessage,
        onConnectionChange: (conn, reconnecting) => {
          setWsConnected(conn);
          setWsReconnecting(reconnecting);
        },
      });
      clientRef.current = sock;
      sock.connect();
    },
    [handleServerMessage]
  );

  // Restore session on reload if present
  useEffect(() => {
    const saved = loadMultiplayerSession();
    if (saved && isOnline) {
      connectToRoom(saved.roomCode, saved.playerToken);
    }
    return () => {
      clientRef.current?.disconnect();
    };
  }, [connectToRoom, isOnline]);

  // Countdown timer & automatic lock submission at deadline for active ball
  useEffect(() => {
    const ball = roomState?.currentBall;
    if (!ball || roomState?.lifecycle !== 'LOCK_WINDOW' || roomState?.status !== 'IN_MATCH') {
      setBallCountdownSec(0);
      return;
    }

    const updateTimer = () => {
      const remainingMs = Math.max(0, ball.lockDeadlineAt - Date.now());
      setBallCountdownSec(Math.ceil(remainingMs / 1000));

      // Lock & submit right before server deadline (with ~450ms margin) if not yet locked
      if (remainingMs <= 450 && submittedBallIdRef.current !== ball.ballId) {
        submittedBallIdRef.current = ball.ballId;
        const chosen = useManualRef.current ? manualChoiceRef.current : lockAtShow();
        soundService.playShowCue();
        clientRef.current?.send({
          type: 'MOVE_SUBMIT',
          ballId: ball.ballId,
          number: chosen,
          requestId: `${ball.ballId}_${Date.now()}`,
        });
      }
    };

    updateTimer();
    const id = window.setInterval(updateTimer, 120);
    return () => window.clearInterval(id);
  }, [lockAtShow, roomState?.currentBall, roomState?.lifecycle, roomState?.status]);

  const handleCreateRoom = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const created = await createMultiplayerRoom({ displayName: playerName, config });
      connectToRoom(created.roomCode, created.playerToken);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const joined = await joinMultiplayerRoom({ roomCode: joinCode, displayName: playerName });
      connectToRoom(joined.roomCode, joined.playerToken);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not join room.');
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveRoom = () => {
    clientRef.current?.disconnect();
    saveMultiplayerSession(null);
    stopCamera();
    setRoomState(null);
    onExit();
  };

  const copyInviteLink = async () => {
    if (!roomState) return;
    const inviteUrl = getShareableInviteUrl(roomState.roomCode);
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const shareInvite = async () => {
    if (!roomState || !navigator.share) return;
    const inviteUrl = getShareableInviteUrl(roomState.roomCode);
    try {
      await navigator.share({
        title: 'Hand Cricket Live — Join My Match!',
        text: `Play Hand Cricket Live with me! Room code: ${roomState.roomCode}`,
        url: inviteUrl,
      });
    } catch {
      // User cancelled share
    }
  };

  const submitEarlyLock = () => {
    const ball = roomState?.currentBall;
    if (!ball || submittedBallIdRef.current === ball.ballId) return;
    const chosen = useManualMode ? manualChoice : lockAtShow();
    if (chosen === null) {
      setErrorMsg(
        useManualMode ? 'Select a number first!' : 'Hold a valid hand gesture steady before locking.'
      );
      return;
    }
    submittedBallIdRef.current = ball.ballId;
    soundService.playLock();
    clientRef.current?.send({
      type: 'MOVE_SUBMIT',
      ballId: ball.ballId,
      number: chosen,
      requestId: `${ball.ballId}_${Date.now()}`,
    });
  };

  const submitTossPick = (num: GestureNumber | null) => {
    if (num === null) {
      setErrorMsg('Select a number or hold a stable hand gesture to submit your toss!');
      return;
    }
    soundService.playLock();
    clientRef.current?.send({
      type: 'TOSS_SUBMIT',
      number: num,
      requestId: `toss_${Date.now()}`,
    });
  };

  // === LOBBY SCREEN (Not yet in a room) ===
  if (!roomState) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Play With Friends (Online)
            </h1>
            <p className="text-sm text-slate-300">
              Create a private room code and play real-time authoritative hand cricket over WebSockets.
            </p>
          </div>
        </div>

        {!isOnline && (
          <div className="rounded-2xl bg-amber-500/15 p-4 text-sm text-amber-200 ring-1 ring-amber-400/40 flex items-center gap-3">
            <WifiOff className="h-5 w-5 text-amber-300 shrink-0" />
            <span>
              You are currently offline. An internet connection is required to create or join online multiplayer rooms.
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-2xl bg-rose-500/15 p-4 text-sm text-rose-200 ring-1 ring-rose-400/40">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Create Room Card */}
          <section className="broadcast-card rounded-2xl p-5 space-y-4">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
              <Plus className="h-5 w-5 text-emerald-400" />
              Create Private Room
            </h2>

            <div className="space-y-3 text-xs">
              <div>
                <span className="block font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Balls Per Innings
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {([6, 12, 30] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setConfig((c) => ({ ...c, ballsPerInnings: b }))}
                      className={`rounded-xl py-2 font-display font-bold ${
                        config.ballsPerInnings === b
                          ? 'bg-emerald-400 text-navy-950'
                          : 'bg-white/6 text-slate-200 ring-1 ring-white/10'
                      }`}
                    >
                      {b} Balls
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Wickets
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {([1, 2, 3] as const).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setConfig((c) => ({ ...c, wicketsPerInnings: w }))}
                      className={`rounded-xl py-2 font-display font-bold ${
                        config.wicketsPerInnings === w
                          ? 'bg-emerald-400 text-navy-950'
                          : 'bg-white/6 text-slate-200 ring-1 ring-white/10'
                      }`}
                    >
                      {w} Wkt{w > 1 ? 's' : ''}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.enableZero}
                    onChange={(e) => setConfig((c) => ({ ...c, enableZero: e.target.checked }))}
                    className="accent-emerald-400"
                  />
                  Enable 0 (Fist)
                </label>
                <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.enableSix}
                    onChange={(e) => setConfig((c) => ({ ...c, enableSix: e.target.checked }))}
                    className="accent-emerald-400"
                  />
                  Enable 6 (Thumb)
                </label>
              </div>
            </div>

            <button
              type="button"
              disabled={busy || !isOnline}
              onClick={() => {
                void handleCreateRoom();
              }}
              className="w-full rounded-xl bg-emerald-400 py-3.5 font-display text-sm font-bold text-navy-950 shadow-lg shadow-emerald-400/20 hover:bg-emerald-300 disabled:opacity-45 transition"
            >
              {busy ? 'CREATING ROOM...' : 'CREATE ROOM & GET CODE'}
            </button>
          </section>

          {/* Join Room Card */}
          <section className="broadcast-card rounded-2xl p-5 space-y-4">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
              <Users className="h-5 w-5 text-sky-400" />
              Join With Room Code
            </h2>
            <p className="text-xs text-slate-300">
              Enter the 6-character code shared by your friend to enter the match room.
            </p>
            <form onSubmit={handleJoinRoom} className="space-y-3">
              <input
                type="text"
                maxLength={8}
                placeholder="e.g. H7K9M2"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                className="w-full rounded-xl bg-navy-950 px-4 py-3 font-mono-num text-lg font-bold tracking-widest text-white uppercase ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
              <button
                type="submit"
                disabled={busy || !isOnline || joinCode.trim().length < 4}
                className="w-full rounded-xl bg-sky-400 py-3.5 font-display text-sm font-bold text-navy-950 hover:bg-sky-300 disabled:opacity-45 transition"
              >
                {busy ? 'JOINING...' : 'JOIN ROOM'}
              </button>
            </form>

            <div className="rounded-xl bg-white/5 px-3.5 py-2.5 text-[11px] text-slate-400 ring-1 ring-white/10 flex items-center gap-2">
              <Shield className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Moves stay hidden on Cloudflare Durable Objects until both players lock.</span>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // === ACTIVE ROOM VIEW ===
  const you = roomState.players[roomState.yourSeat];
  const oppSeat = roomState.yourSeat === 'HOST' ? 'GUEST' : 'HOST';
  const opp = roomState.players[oppSeat];
  const currentInnings = roomState.innings[roomState.currentInningsIndex];
  const lastRes = roomState.lastResolution;

  const yourLockedCurrent =
    roomState.currentBall &&
    (roomState.yourSeat === 'HOST'
      ? roomState.currentBall.hostLocked
      : roomState.currentBall.guestLocked);

  return (
    <div className="mx-auto max-w-6xl px-4 py-4 sm:py-6 space-y-4">
      {/* Top Room Status Bar */}
      <div className="broadcast-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-emerald-400/15 px-3 py-1.5 font-mono-num text-sm font-bold tracking-widest text-emerald-300 ring-1 ring-emerald-400/40">
            ROOM: {roomState.roomCode}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
            {wsConnected ? (
              <>
                <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">Connected</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                <span className="text-amber-300">
                  {wsReconnecting ? 'Reconnecting...' : 'Disconnected'}
                </span>
              </>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void copyInviteLink();
            }}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-white/8 px-3.5 py-2 text-xs font-semibold text-white ring-1 ring-white/15 hover:bg-white/15"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied!' : 'Copy Link'}
          </button>

          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button
              type="button"
              onClick={() => {
                void shareInvite();
              }}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-white/8 px-3.5 py-2 text-xs font-semibold text-white ring-1 ring-white/15 hover:bg-white/15"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
          )}

          <button
            type="button"
            onClick={handleLeaveRoom}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-300 ring-1 ring-rose-400/35 hover:bg-rose-500/25"
          >
            <LogOut className="h-3.5 w-3.5" />
            Leave
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-200 ring-1 ring-amber-400/40">
          {errorMsg}
        </div>
      )}

      {/* Scoreboard summary when match active */}
      {currentInnings && (
        <div className="broadcast-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div>
              <div className="text-[11px] font-bold uppercase text-slate-400">
                {currentInnings.battingSeat === roomState.yourSeat ? '🏏 YOU ARE BATTING' : '⚾ YOU ARE BOWLING'}
              </div>
              <div className="font-display text-3xl font-bold text-white font-mono-num">
                {currentInnings.runs}/{currentInnings.wicketsLost}
              </div>
            </div>
            <div className="text-xs text-slate-300">
              Balls Left:{' '}
              <strong className="font-mono-num text-emerald-400">
                {currentInnings.allocatedBalls - currentInnings.legalBallsBowled}/{currentInnings.allocatedBalls}
              </strong>
              {currentInnings.target !== null && (
                <div>
                  Target: <strong className="text-amber-300">{currentInnings.target}</strong>
                </div>
              )}
            </div>
          </div>
          <div className="text-xs text-slate-300">
            {you?.displayName} vs {opp?.displayName ?? 'Waiting...'}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          {/* WAITING / READY ROOM */}
          {(roomState.status === 'WAITING_FOR_PLAYERS' || roomState.status === 'READY_CHECK') && (
            <section className="broadcast-card rounded-3xl p-6 space-y-5 text-center">
              <h2 className="font-display text-2xl font-bold text-white">
                {opp ? 'Both Players Connected!' : 'Waiting for Opponent to Join...'}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                {[you, opp].map((p, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-sm font-bold text-white">
                        {p ? p.displayName : 'Open Guest Slot'}
                      </div>
                      <div className="text-xs text-slate-400">
                        {p ? (p.connected ? 'Online' : 'Offline') : 'Share room code to invite'}
                      </div>
                    </div>
                    {p?.ready && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-1 text-xs font-bold text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Ready
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={!opp}
                onClick={() => {
                  clientRef.current?.send({
                    type: 'PLAYER_READY',
                    ready: !you?.ready,
                  });
                }}
                className="rounded-2xl bg-emerald-400 px-8 py-3.5 font-display text-base font-bold text-navy-950 hover:bg-emerald-300 disabled:opacity-40 transition"
              >
                {you?.ready ? 'WAITING FOR OPPONENT...' : 'READY TO PLAY'}
              </button>
            </section>
          )}

          {/* ONLINE TOSS */}
          {roomState.status === 'IN_MATCH' && roomState.lifecycle === 'TOSS' && (
            <section className="broadcast-card rounded-3xl p-6 text-center space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-300 ring-1 ring-amber-400/35 uppercase">
                <Coins className="h-4 w-4" />
                Live Online Toss
              </div>

              {roomState.toss.call === null ? (
                roomState.toss.callerSeat === roomState.yourSeat ? (
                  <div className="space-y-4">
                    <h2 className="font-display text-2xl font-bold text-white">
                      Call Odd or Even
                    </h2>
                    <div className="flex justify-center gap-4">
                      {(['ODD', 'EVEN'] as TossCall[]).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => clientRef.current?.send({ type: 'TOSS_CALL', call: c })}
                          className="rounded-2xl bg-emerald-400 px-7 py-3.5 font-display text-base font-bold text-navy-950 hover:bg-emerald-300"
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-300">
                    Waiting for {opp?.displayName ?? 'Host'} to call Odd or Even...
                  </p>
                )
              ) : roomState.toss.winnerSeat === null ? (
                <div className="space-y-4">
                  <h2 className="font-display text-2xl font-bold text-white">
                    Call is {roomState.toss.call}! Submit Your Toss Number
                  </h2>
                  <p className="text-xs text-slate-300">
                    {(roomState.yourSeat === 'HOST'
                      ? roomState.toss.hostSubmitted
                      : roomState.toss.guestSubmitted)
                      ? 'Your toss number is locked! Waiting for opponent...'
                      : useManualMode
                        ? 'Select a number on the controller pad, then click Lock Toss Number.'
                        : 'Show a stable hand gesture and click Lock Toss Number.'}
                  </p>
                  <button
                    type="button"
                    disabled={
                      roomState.yourSeat === 'HOST'
                        ? roomState.toss.hostSubmitted
                        : roomState.toss.guestSubmitted
                    }
                    onClick={() =>
                      submitTossPick(useManualMode ? manualChoice : lockAtShow())
                    }
                    className="rounded-2xl bg-emerald-400 px-7 py-3.5 font-display text-base font-bold text-navy-950 hover:bg-emerald-300 disabled:opacity-45"
                  >
                    LOCK TOSS NUMBER
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <h2 className="font-display text-2xl font-bold text-white">
                    {roomState.toss.winnerSeat === roomState.yourSeat
                      ? 'You Won the Toss!'
                      : `${opp?.displayName ?? 'Opponent'} Won the Toss!`}
                  </h2>
                  <p className="text-sm text-slate-300">
                    Host: {roomState.toss.hostNumber} + Guest: {roomState.toss.guestNumber} ={' '}
                    <strong>{roomState.toss.sum}</strong>
                  </p>
                  {roomState.toss.winnerSeat === roomState.yourSeat ? (
                    <div className="flex justify-center gap-4">
                      {(['BAT', 'BOWL'] as CricketRole[]).map((role) => (
                        <button
                          key={role}
                          type="button"
                          onClick={() =>
                            clientRef.current?.send({ type: 'TOSS_DECISION', choice: role })
                          }
                          className="rounded-2xl bg-emerald-400 px-6 py-3 font-display font-bold text-navy-950 hover:bg-emerald-300"
                        >
                          {role} FIRST
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-amber-300">Waiting for winner to choose Bat or Bowl...</p>
                  )}
                </div>
              )}
            </section>
          )}

          {/* LIVE ONLINE BALL STAGE */}
          {roomState.status === 'IN_MATCH' &&
            (roomState.lifecycle === 'LOCK_WINDOW' ||
              roomState.lifecycle === 'BALL_RESULT' ||
              roomState.lifecycle === 'INNINGS_BREAK') && (
              <section
                className={`broadcast-card rounded-3xl p-6 text-center space-y-5 ${
                  lastRes?.isWicket
                    ? 'animate-wicket-shake ring-2 ring-rose-500/75'
                    : lastRes && lastRes.runsScored >= 4
                      ? 'animate-boundary-flash ring-2 ring-emerald-400'
                      : ''
                }`}
              >
                {roomState.lifecycle === 'LOCK_WINDOW' && roomState.currentBall ? (
                  <div className="space-y-4 py-3">
                    <div className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                      BALL #{roomState.currentBall.sequenceNumber} ·{' '}
                      {currentInnings?.battingSeat === roomState.yourSeat
                        ? '🏏 BATTING'
                        : '⚾ BOWLING'}
                    </div>
                    <div className="mx-auto flex h-32 w-32 items-center justify-center rounded-full bg-emerald-400/15 ring-4 ring-emerald-400">
                      <span className="font-display text-5xl font-bold text-white">
                        {ballCountdownSec > 0 ? ballCountdownSec : 'SHOW!'}
                      </span>
                    </div>

                    {yourLockedCurrent ? (
                      <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-400/20 px-4 py-2 text-xs font-bold text-emerald-300">
                        <Check className="h-4 w-4" />
                        Locked! Waiting for opponent...
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={submitEarlyLock}
                        className="rounded-2xl bg-emerald-400 px-6 py-3 font-display text-sm font-bold text-navy-950 hover:bg-emerald-300 transition"
                      >
                        LOCK NOW
                      </button>
                    )}
                  </div>
                ) : lastRes ? (
                  <div className="space-y-4 animate-pop-score">
                    {lastRes.isWicket && <WicketShatterOverlay />}
                    <div className="font-display text-xl font-bold text-white">
                      {lastRes.isWicket
                        ? 'WICKET!'
                        : lastRes.outcome === 'RUNS'
                          ? `+${lastRes.runsScored} RUNS!`
                          : lastRes.commentary}
                    </div>
                    <div className="grid grid-cols-2 gap-4 max-w-md mx-auto">
                      <div className="rounded-2xl bg-navy-950/80 p-3 ring-1 ring-emerald-400/40 space-y-1">
                        <div className="text-xs text-slate-300">{you?.displayName}</div>
                        <HandIllustration
                          number={
                            currentInnings?.battingSeat === roomState.yourSeat
                              ? lastRes.batterChoice
                              : lastRes.bowlerChoice
                          }
                          handStyle={settings.handStyle}
                          side="PLAYER"
                          size="sm"
                        />
                      </div>
                      <div className="rounded-2xl bg-navy-950/80 p-3 ring-1 ring-amber-400/40 space-y-1">
                        <div className="text-xs text-slate-300">{opp?.displayName}</div>
                        <HandIllustration
                          number={
                            currentInnings?.battingSeat === roomState.yourSeat
                              ? lastRes.bowlerChoice
                              : lastRes.batterChoice
                          }
                          side="AI"
                          size="sm"
                        />
                      </div>
                    </div>
                    <p className="text-sm text-slate-200">{lastRes.commentary}</p>
                    <p className="text-xs text-slate-400">
                      {roomState.lifecycle === 'INNINGS_BREAK'
                        ? 'Innings Break — swapping roles...'
                        : 'Next ball starting automatically...'}
                    </p>
                  </div>
                ) : null}
              </section>
            )}

          {/* ONLINE MATCH COMPLETE */}
          {roomState.status === 'COMPLETED' && roomState.result && (
            <section className="broadcast-card rounded-3xl p-6 text-center space-y-4 stadium-glow">
              <div className="text-xs font-bold uppercase tracking-widest text-amber-300">
                Online Match Complete
              </div>
              <h2 className="font-display text-3xl font-bold text-white">
                {roomState.result.winnerSeat === 'DRAW'
                  ? 'MATCH DRAWN!'
                  : roomState.result.winnerSeat === roomState.yourSeat
                    ? 'YOU WIN!'
                    : 'OPPONENT WINS!'}
              </h2>
              <p className="text-base font-semibold text-emerald-300">
                {roomState.result.marginText}
              </p>
              <div className="flex justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => clientRef.current?.send({ type: 'REMATCH_REQUEST' })}
                  className="inline-flex items-center gap-2 rounded-2xl bg-emerald-400 px-6 py-3 font-display text-sm font-bold text-navy-950 hover:bg-emerald-300"
                >
                  <RotateCcw className="h-4 w-4" />
                  REMATCH
                </button>
                <button
                  type="button"
                  onClick={handleLeaveRoom}
                  className="rounded-2xl bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/15"
                >
                  Exit Room
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Right Controller Column */}
        <div className="lg:col-span-5 space-y-3">
          {useManualMode ? (
            <ManualNumberPad
              config={activeConfig}
              selectedNumber={manualChoice}
              onSelect={(n) => {
                setManualChoice(n);
                soundService.playLock();
              }}
              title="Manual Number Controller"
            />
          ) : permissionStatus !== 'GRANTED' ? (
            <CameraPermissionCard
              status={permissionStatus}
              errorMessage={camError}
              onRequestCamera={() => {
                void startCamera();
              }}
              onUseManualFallback={() => setUseManualMode(true)}
            />
          ) : (
            <CameraFeedView
              videoRef={videoRef}
              canvasRef={canvasRef}
              smoothed={smoothed}
              mirror={settings.mirrorCamera}
              modelLoading={modelLoading}
              modelError={camError}
              fps={fps}
              onStopCamera={() => {
                stopCamera();
                setUseManualMode(true);
              }}
              compact
            />
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                if (!useManualMode) {
                  stopCamera();
                  setUseManualMode(true);
                } else {
                  setUseManualMode(false);
                }
              }}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg bg-white/8 px-3.5 py-2 text-xs font-semibold text-slate-200 ring-1 ring-white/12 hover:bg-white/15"
            >
              {useManualMode ? (
                <>
                  <Camera className="h-3.5 w-3.5 text-emerald-400" />
                  Switch to Camera
                </>
              ) : (
                <>
                  <Keyboard className="h-3.5 w-3.5 text-sky-400" />
                  Use Manual Input
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MultiplayerRoomScreen;
