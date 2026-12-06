import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Camera,
  Check,
  Coins,
  Keyboard,
  Play,
  ShieldAlert,
  Sparkles,
  User,
} from 'lucide-react';
import type {
  CalibrationProfile,
  CricketRole,
  Difficulty,
  GestureNumber,
  MatchRulesConfig,
  MatchState,
  PlayerSettings,
  TossCall,
} from '../../types';
import {
  advanceAfterBallResult,
  beginNextInningsFromBreak,
  chooseTossRole,
  createMatch,
  lockPlayerGestureAndResolve,
  startBall,
  startTossPhase,
  submitTossNumbers,
} from '../../engine/matchState';
import { chooseAINumber, chooseAITossDecision, chooseAITossNumber } from '../../ai/opponent';
import { DIFFICULTY_PROFILES } from '../../ai/difficulty';
import { useCameraGestures } from '../../hooks/useCameraGestures';
import { soundService } from '../../services/soundService';
import { speechService } from '../../services/speechService';
import { hapticsService } from '../../services/hapticsService';
import { analyticsService } from '../../services/analyticsService';
import { subscribeAppLifecycle } from '../../platform/androidPlatform';
import { CameraFeedView } from '../camera/CameraFeedView';
import { CameraPermissionCard } from '../camera/CameraPermissionCard';
import { HandIllustration } from '../common/HandIllustration';
import { ManualNumberPad } from '../common/ManualNumberPad';
import { ScoreboardBar } from '../scoreboard/ScoreboardBar';
import { WicketShatterOverlay } from './WicketShatterOverlay';

interface MatchScreenProps {
  difficulty: Difficulty;
  config: MatchRulesConfig;
  initialManualMode: boolean;
  playerName: string;
  settings: PlayerSettings;
  calibration: CalibrationProfile;
  onMatchFinished: (params: {
    match: MatchState;
    gestureAttempts: number;
    gestureSuccesses: number;
  }) => void;
}

type CountdownStep = null | 3 | 2 | 1 | 'SHOW';

const SIX_CONFETTI = [
  { tx: '-95px', ty: '-75px', rot: '-140deg', color: '#fbbf24' },
  { tx: '-60px', ty: '-95px', rot: '110deg', color: '#34d399' },
  { tx: '-25px', ty: '-105px', rot: '-85deg', color: '#fde047' },
  { tx: '25px', ty: '-105px', rot: '95deg', color: '#38bdf8' },
  { tx: '65px', ty: '-90px', rot: '160deg', color: '#fbbf24' },
  { tx: '100px', ty: '-70px', rot: '-120deg', color: '#34d399' },
  { tx: '-110px', ty: '-25px', rot: '75deg', color: '#f472b6' },
  { tx: '110px', ty: '-25px', rot: '-75deg', color: '#fbbf24' },
  { tx: '-85px', ty: '35px', rot: '130deg', color: '#38bdf8' },
  { tx: '85px', ty: '35px', rot: '-130deg', color: '#fde047' },
];

export const MatchScreen: React.FC<MatchScreenProps> = ({
  difficulty,
  config,
  initialManualMode,
  playerName,
  settings,
  calibration,
  onMatchFinished,
}) => {
  const [match, setMatch] = useState<MatchState>(() => {
    const initial = createMatch({ difficulty, config });
    return startTossPhase(initial);
  });

  const [useManualMode, setUseManualMode] = useState<boolean>(initialManualMode);
  const [manualChoice, setManualChoice] = useState<GestureNumber | null>(null);
  const manualChoiceRef = useRef<GestureNumber | null>(null);
  manualChoiceRef.current = manualChoice;

  const [tossCall, setTossCall] = useState<TossCall | null>(null);
  const [countdown, setCountdown] = useState<CountdownStep>(null);
  const [tossCountdown, setTossCountdown] = useState<CountdownStep>(null);
  const [captionText, setCaptionText] = useState<string>('Choose ODD or EVEN for the coin toss.');
  const [autoAdvanceTimerActive, setAutoAdvanceTimerActive] = useState(false);
  const [autoNextCue, setAutoNextCue] = useState<null | 2 | 1 | 'GO'>(null);
  const [autoNextPaused, setAutoNextPaused] = useState(false);
  const [autoNextCancelled, setAutoNextCancelled] = useState(false);
  const [aiRevealSuspense, setAiRevealSuspense] = useState(false);
  const [ballCountdownPaused, setBallCountdownPaused] = useState(false);

  const matchRef = useRef(match);
  matchRef.current = match;

  const useManualRef = useRef(useManualMode);
  useManualRef.current = useManualMode;

  const gestureStatsRef = useRef({ attempts: 0, successes: 0 });
  const timersRef = useRef<number[]>([]);
  const autoNextTimersRef = useRef<number[]>([]);
  const finishedReportedRef = useRef(false);

  const clearAutoNextTimers = useCallback(() => {
    autoNextTimersRef.current.forEach((id) => window.clearTimeout(id));
    autoNextTimersRef.current = [];
    setAutoNextCue(null);
  }, []);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    clearAutoNextTimers();
    setAutoAdvanceTimerActive(false);
  }, [clearAutoNextTimers]);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const {
    videoRef,
    canvasRef,
    permissionStatus,
    errorMessage,
    modelLoading,
    smoothed,
    fps,
    startCamera,
    stopCamera,
    resetForNewBall,
    lockAtShow,
  } = useCameraGestures({
    config: match.config,
    calibration,
    mirror: settings.mirrorCamera,
    preferredDeviceId: settings.preferredCameraId,
    active: !useManualMode,
  });

  const smoothedRef = useRef(smoothed);
  smoothedRef.current = smoothed;

  useEffect(() => {
    analyticsService.track('match_started', { difficulty, config });
    return () => {
      clearAllTimers();
    };
  }, [clearAllTimers, config, difficulty]);

  // Notify parent when match reaches MATCH_COMPLETE
  useEffect(() => {
    if (match.lifecycle === 'MATCH_COMPLETE' && !finishedReportedRef.current) {
      finishedReportedRef.current = true;
      clearAutoNextTimers();
      if (match.result?.winner === 'PLAYER') {
        soundService.playVictory();
        hapticsService.victory();
      } else if (match.result?.winner === 'AI') {
        soundService.playDefeat();
      } else {
        soundService.playInningsBreak();
      }
      if (match.result) {
        speechService.speakMatchResult(match.result.winner, match.completedAt ?? Date.now());
      }
      analyticsService.track('match_completed', {
        winner: match.result?.winner,
        playerRuns: match.result?.playerRuns,
        aiRuns: match.result?.aiRuns,
      });

      const id = window.setTimeout(() => {
        onMatchFinished({
          match: matchRef.current,
          gestureAttempts: gestureStatsRef.current.attempts,
          gestureSuccesses: gestureStatsRef.current.successes,
        });
      }, 1500);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [clearAutoNextTimers, match.completedAt, match.lifecycle, match.result, onMatchFinished]);

  // === TOSS LOGIC ===
  const startTossCountdown = (selectedCall: TossCall) => {
    clearAllTimers();
    setTossCall(selectedCall);
    setManualChoice(null);
    resetForNewBall();
    setCaptionText(`You called ${selectedCall}. Hold your toss number ready!`);

    const stepMs = Math.max(450, Math.min(1100, settings.countdownSpeedMs));
    setTossCountdown(3);
    soundService.playCountdownTick(3);
    speechService.speakCountdown(3);

    scheduleTimer(() => {
      setTossCountdown(2);
      soundService.playCountdownTick(2);
      speechService.speakCountdown(2);
    }, stepMs);

    scheduleTimer(() => {
      setTossCountdown(1);
      soundService.playCountdownTick(1);
      speechService.speakCountdown(1);
    }, stepMs * 2);

    scheduleTimer(() => {
      setTossCountdown('SHOW');
      soundService.playShowCue();
      speechService.speakCountdown('SHOW');

      const aiNum = chooseAITossNumber(matchRef.current.config);
      let playerNum: GestureNumber | null = null;

      if (useManualRef.current) {
        playerNum = manualChoiceRef.current;
      } else {
        playerNum = lockAtShow();
      }

      if (playerNum === null) {
        setTossCountdown(null);
        setTossCall(null);
        setCaptionText(
          useManualRef.current
            ? 'Select a number button before SHOW! Tap Odd or Even to retry toss.'
            : 'No stable hand gesture detected at SHOW. Hold your hand steady and retry toss.'
        );
        return;
      }

      soundService.playLock();
      const updated = submitTossNumbers(matchRef.current, selectedCall, playerNum, aiNum);
      setMatch(updated);
      setTossCountdown(null);

      const parity = (updated.toss.sum ?? 0) % 2 === 0 ? 'EVEN' : 'ODD';
      if (updated.toss.winner === 'PLAYER') {
        setCaptionText(`Sum is ${updated.toss.sum} (${parity}) — You won the toss! Choose Bat or Bowl.`);
      } else {
        setCaptionText(`Sum is ${updated.toss.sum} (${parity}) — Computer won the toss.`);
        const aiPick = chooseAITossDecision(difficulty);
        scheduleTimer(() => {
          const afterChoice = chooseTossRole(matchRef.current, aiPick);
          setMatch(afterChoice);
          setCaptionText(
            `Computer chose to ${aiPick === 'BAT' ? 'BAT first' : 'BOWL first'}!`
          );
        }, 1600);
      }
    }, stepMs * 3);
  };

  const handlePlayerTossChoice = (role: CricketRole) => {
    const afterChoice = chooseTossRole(matchRef.current, role);
    setMatch(afterChoice);
    setCaptionText(`You chose to ${role === 'BAT' ? 'BAT first' : 'BOWL first'}!`);
  };

  const runBallCountdownSequence = useCallback(() => {
    clearAllTimers();
    const currentMatch = matchRef.current;
    const currentInnings = currentMatch.innings[currentMatch.currentInningsIndex];
    if (!currentInnings || !currentMatch.currentBallId) return;

    setBallCountdownPaused(false);
    setManualChoice(null);
    resetForNewBall();

    const stepMs = Math.max(500, Math.min(1200, settings.countdownSpeedMs));
    setAutoNextCancelled(false);
    setAiRevealSuspense(false);
    setCountdown(3);
    soundService.playCountdownTick(3);
    speechService.speakCountdown(3);
    setCaptionText(
      currentInnings.battingSide === 'PLAYER'
        ? 'Get ready to bat — show your number on SHOW!'
        : 'Get ready to bowl — match the batter on SHOW!'
    );

    scheduleTimer(() => {
      setCountdown(2);
      soundService.playCountdownTick(2);
      speechService.speakCountdown(2);
    }, stepMs);

    scheduleTimer(() => {
      setCountdown(1);
      soundService.playCountdownTick(1);
      speechService.speakCountdown(1);
    }, stepMs * 2);

    scheduleTimer(() => {
      setCountdown('SHOW');
      soundService.playShowCue();
      speechService.speakCountdown('SHOW');

      let lockedPlayer: GestureNumber | null = null;
      if (useManualRef.current) {
        lockedPlayer = manualChoiceRef.current;
      } else {
        gestureStatsRef.current.attempts += 1;
        lockedPlayer = lockAtShow();
        if (lockedPlayer !== null) {
          gestureStatsRef.current.successes += 1;
        }
      }

      if (lockedPlayer !== null) {
        soundService.playLock();
      }

      const activeState = matchRef.current;
      if (!activeState.currentBallId) return;

      const resolvedState = lockPlayerGestureAndResolve(
        activeState,
        activeState.currentBallId,
        lockedPlayer
      );
      setMatch(resolvedState);
      setCountdown(null);

      // Brief dramatic suspense flip for AI hand illustration without delaying state update
      setAiRevealSuspense(true);
      scheduleTimer(() => {
        setAiRevealSuspense(false);
      }, 240);

      const res = resolvedState.lastResolution;
      if (res) {
        setCaptionText(res.commentary);
        analyticsService.track('ball_resolved', {
          outcome: res.outcome,
          runs: res.runsScored,
          isWicket: res.isWicket,
        });

        if (res.isWicket) {
          soundService.playWicket();
          hapticsService.wicket();
        } else if (res.outcome === 'RUNS') {
          soundService.playBatHit(res.runsScored);
          if (res.runsScored >= 4) {
            hapticsService.boundary();
          } else {
            hapticsService.ballReveal();
          }
        } else {
          soundService.playDot();
          hapticsService.ballReveal();
        }

        speechService.speakBallOutcome({
          isWicket: res.isWicket,
          runsScored: res.runsScored,
          outcome: res.outcome,
          seed: res.sequenceNumber,
        });
      }

      // Check innings completion after short reveal pause
      const updatedInnings = resolvedState.innings[resolvedState.currentInningsIndex];
      if (updatedInnings?.isComplete) {
        setAutoAdvanceTimerActive(true);
        scheduleTimer(() => {
          const afterAdvance = advanceAfterBallResult(matchRef.current);
          setMatch(afterAdvance);
          setAutoAdvanceTimerActive(false);
          if (afterAdvance.lifecycle === 'INNINGS_BREAK') {
            soundService.playInningsBreak();
            analyticsService.track('innings_completed', {
              runs: updatedInnings.runs,
              wickets: updatedInnings.wicketsLost,
            });
          }
        }, 2000);
      }
    }, stepMs * 3);
  }, [clearAllTimers, lockAtShow, resetForNewBall, scheduleTimer, settings.countdownSpeedMs]);

  // === BALL DELIVERY & COUNTDOWN LOOP ===
  const deliverNextBall = useCallback(() => {
    clearAllTimers();
    const currentMatch = matchRef.current;
    const currentInnings = currentMatch.innings[currentMatch.currentInningsIndex];
    if (!currentInnings || currentInnings.isComplete) return;

    // 1. AI chooses its number BEFORE countdown / player reveal (strict fairness invariant)
    const aiRole: CricketRole = currentInnings.battingSide === 'AI' ? 'BAT' : 'BOWL';
    const aiDecision = chooseAINumber({
      difficulty: currentMatch.difficulty,
      aiRole,
      config: currentMatch.config,
      currentInnings,
      allInnings: currentMatch.innings,
    });

    // 2. Start ball in engine
    const nextMatch = startBall(currentMatch, aiDecision.chosenNumber, aiDecision);
    matchRef.current = nextMatch;
    setMatch(nextMatch);

    analyticsService.track('ball_started', {
      ballId: nextMatch.currentBallId,
      innings: currentInnings.inningsNumber,
    });

    runBallCountdownSequence();
  }, [clearAllTimers, runBallCountdownSequence]);

  // Pause active toss / ball countdown cleanly on background without losing or double-submitting a ball
  useEffect(() => {
    return subscribeAppLifecycle({
      onBackground: () => {
        const cur = matchRef.current;
        speechService.cancel();
        if (cur.lifecycle === 'LOCK_WINDOW') {
          clearAllTimers();
          setCountdown(null);
          setBallCountdownPaused(true);
          setCaptionText('Paused while app was in background. Tap Resume Ball when ready.');
        } else if (cur.lifecycle === 'TOSS' && cur.toss.winner === null) {
          clearAllTimers();
          setTossCountdown(null);
          setTossCall(null);
        }
      },
      onForeground: () => {
        const cur = matchRef.current;
        const inn = cur.innings[cur.currentInningsIndex];
        if (cur.lifecycle === 'BALL_RESULT' && inn?.isComplete) {
          const afterAdvance = advanceAfterBallResult(cur);
          setMatch(afterAdvance);
          setAutoAdvanceTimerActive(false);
        } else if (cur.lifecycle === 'TOSS' && cur.toss.winner === 'AI') {
          const aiPick = chooseAITossDecision(difficulty);
          const afterChoice = chooseTossRole(cur, aiPick);
          setMatch(afterChoice);
        }
      },
    });
  }, [clearAllTimers, difficulty]);

  // Auto-Next Ball countdown (2 -> 1 -> GO) with visibility pause/resume
  useEffect(() => {
    const activeInnings = match.innings[match.currentInningsIndex];
    const shouldAutoNext =
      settings.autoNextBall &&
      !autoNextCancelled &&
      match.lifecycle === 'BALL_RESULT' &&
      Boolean(activeInnings && !activeInnings.isComplete);

    if (!shouldAutoNext) {
      clearAutoNextTimers();
      return;
    }

    const startAutoNextCountdown = () => {
      clearAutoNextTimers();
      if (document.hidden) {
        setAutoNextPaused(true);
        return;
      }
      setAutoNextPaused(false);
      setAutoNextCue(2);

      const t1 = window.setTimeout(() => {
        setAutoNextCue(1);
      }, 1000);

      const t2 = window.setTimeout(() => {
        setAutoNextCue('GO');
      }, 1850);

      const t3 = window.setTimeout(() => {
        const cur = matchRef.current;
        const curInn = cur.innings[cur.currentInningsIndex];
        if (
          document.hidden ||
          cur.lifecycle !== 'BALL_RESULT' ||
          !curInn ||
          curInn.isComplete ||
          (!useManualRef.current && smoothedRef.current.machineState === 'CLASSIFYING')
        ) {
          setAutoNextPaused(true);
          return;
        }
        setAutoNextCue(null);
        deliverNextBall();
      }, 2100);

      autoNextTimersRef.current = [t1, t2, t3];
    };

    startAutoNextCountdown();

    const unsubLifecycle = subscribeAppLifecycle({
      onBackground: () => {
        clearAutoNextTimers();
        setAutoNextPaused(true);
      },
      onForeground: () => {
        startAutoNextCountdown();
      },
    });
    return () => {
      unsubLifecycle();
      clearAutoNextTimers();
    };
  }, [
    autoNextCancelled,
    clearAutoNextTimers,
    deliverNextBall,
    match.currentInningsIndex,
    match.innings,
    match.lastResolution?.ballId,
    match.lifecycle,
    settings.autoNextBall,
  ]);

  const handleStartInnings = () => {
    if (match.lifecycle === 'INNINGS_BREAK') {
      setMatch((prev) => beginNextInningsFromBreak(prev));
    }
    scheduleTimer(() => {
      deliverNextBall();
    }, 150);
  };

  const currentInnings = match.innings[match.currentInningsIndex];
  const lastRes = match.lastResolution;
  const isLockedWindow = match.lifecycle === 'LOCK_WINDOW';
  const cameraReadyOrManual = useManualMode || permissionStatus === 'GRANTED';

  const revealPlayerVal =
    lastRes && currentInnings
      ? currentInnings.battingSide === 'PLAYER'
        ? lastRes.batterChoice
        : lastRes.bowlerChoice
      : null;
  const revealAIVal =
    lastRes && currentInnings
      ? currentInnings.battingSide === 'AI'
        ? lastRes.batterChoice
        : lastRes.bowlerChoice
      : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-4 sm:py-6 space-y-4">
      {/* Persistent Scoreboard */}
      <ScoreboardBar match={match} playerName={playerName} />

      {/* Main Split Arena */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Top Primary Stage: Countdown, Reveal, Toss, Innings Break */}
        <div className="lg:col-span-7 space-y-4">
          {/* TOSS PANEL */}
          {match.lifecycle === 'TOSS' && (
            <section className="broadcast-card rounded-3xl p-6 text-center space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-300 ring-1 ring-amber-400/35 uppercase">
                <Coins className="h-4 w-4" />
                Match Toss
              </div>

              {match.toss.winner === null ? (
                <>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    {tossCountdown !== null
                      ? tossCountdown === 'SHOW'
                        ? 'SHOW!'
                        : `SHOW IN ${tossCountdown}`
                      : 'Call Odd or Even'}
                  </h2>

                  {tossCountdown !== null ? (
                    <div className="mx-auto flex h-32 w-32 items-center justify-center rounded-full bg-emerald-400/20 ring-4 ring-emerald-400 animate-pop-score">
                      <span className="font-display text-5xl font-bold text-emerald-300">
                        {tossCountdown}
                      </span>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-300 max-w-md mx-auto">
                      Pick <strong>ODD</strong> or <strong>EVEN</strong>, then hold out a number on
                      SHOW. Both numbers are added together to decide who wins!
                    </p>
                  )}

                  {!cameraReadyOrManual && (
                    <p className="text-xs text-amber-300">
                      Allow camera on the right (or switch to Manual Input) before calling the toss.
                    </p>
                  )}

                  <div className="flex justify-center gap-4">
                    {(['ODD', 'EVEN'] as TossCall[]).map((call) => (
                      <button
                        key={call}
                        type="button"
                        disabled={!cameraReadyOrManual || tossCountdown !== null}
                        onClick={() => startTossCountdown(call)}
                        className={`min-w-[130px] rounded-2xl px-6 py-4 font-display text-lg font-bold transition ${
                          tossCall === call
                            ? 'bg-amber-400 text-navy-950'
                            : 'bg-emerald-400 text-navy-950 hover:bg-emerald-300 disabled:opacity-40'
                        }`}
                      >
                        {call}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="space-y-5 animate-pop-score">
                  <h2 className="font-display text-2xl font-bold text-white">
                    {match.toss.winner === 'PLAYER' ? 'You Won the Toss!' : 'Computer Won the Toss!'}
                  </h2>

                  <div className="flex items-center justify-center gap-6">
                    <div className="rounded-2xl bg-white/5 px-5 py-3 ring-1 ring-white/10">
                      <div className="text-[11px] text-slate-400 uppercase">You</div>
                      <div className="font-display text-3xl font-bold text-emerald-400">
                        {match.toss.playerNumber}
                      </div>
                    </div>
                    <span className="font-display text-xl font-bold text-slate-400">+</span>
                    <div className="rounded-2xl bg-white/5 px-5 py-3 ring-1 ring-white/10">
                      <div className="text-[11px] text-slate-400 uppercase">AI</div>
                      <div className="font-display text-3xl font-bold text-amber-300">
                        {match.toss.aiNumber}
                      </div>
                    </div>
                    <span className="font-display text-xl font-bold text-slate-400">=</span>
                    <div className="rounded-2xl bg-emerald-400/15 px-5 py-3 ring-1 ring-emerald-400/40">
                      <div className="text-[11px] text-emerald-300 uppercase">
                        {(match.toss.sum ?? 0) % 2 === 0 ? 'EVEN' : 'ODD'}
                      </div>
                      <div className="font-display text-3xl font-bold text-white">
                        {match.toss.sum}
                      </div>
                    </div>
                  </div>

                  {match.toss.winner === 'PLAYER' ? (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                        Choose Your Strategy
                      </p>
                      <div className="flex justify-center gap-4">
                        <button
                          type="button"
                          onClick={() => handlePlayerTossChoice('BAT')}
                          className="rounded-2xl bg-emerald-400 px-6 py-3.5 font-display text-base font-bold text-navy-950 hover:bg-emerald-300 transition"
                        >
                          🏏 BAT FIRST
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePlayerTossChoice('BOWL')}
                          className="rounded-2xl bg-sky-400 px-6 py-3.5 font-display text-base font-bold text-navy-950 hover:bg-sky-300 transition"
                        >
                          ⚾ BOWL FIRST
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-amber-300 font-semibold">
                      Computer is choosing whether to bat or bowl...
                    </p>
                  )}
                </div>
              )}
            </section>
          )}

          {/* INNINGS SETUP / BREAK PANEL */}
          {(match.lifecycle === 'INNINGS_SETUP' || match.lifecycle === 'INNINGS_BREAK') &&
            currentInnings && (
              <section className="broadcast-card rounded-3xl p-6 sm:p-8 text-center space-y-5 stadium-glow">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/35 uppercase">
                  <Sparkles className="h-3.5 w-3.5" />
                  {currentInnings.isSuperOver
                    ? `Super Over #${currentInnings.superOverRound} · Innings ${currentInnings.inningsNumber}`
                    : `Innings ${currentInnings.inningsNumber} Ready`}
                </div>

                <h2 className="font-display text-2xl sm:text-4xl font-bold text-white">
                  {currentInnings.battingSide === 'PLAYER'
                    ? 'You Are Batting!'
                    : 'You Are Bowling!'}
                </h2>

                {currentInnings.target !== null ? (
                  <p className="text-base text-amber-300 font-semibold">
                    Target to win: <span className="font-mono-num text-xl">{currentInnings.target}</span>{' '}
                    runs in {currentInnings.allocatedBalls} balls
                  </p>
                ) : (
                  <p className="text-sm text-slate-300">
                    {currentInnings.allocatedBalls} balls · {currentInnings.maxWickets} wicket
                    {currentInnings.maxWickets > 1 ? 's' : ''}
                  </p>
                )}

                <button
                  type="button"
                  disabled={!cameraReadyOrManual}
                  onClick={handleStartInnings}
                  className="inline-flex items-center gap-2.5 rounded-2xl bg-emerald-400 px-8 py-4 font-display text-lg font-bold text-navy-950 shadow-xl shadow-emerald-400/25 hover:bg-emerald-300 disabled:opacity-40 transition"
                >
                  <Play className="h-5 w-5 fill-current" />
                  {currentInnings.battingSide === 'PLAYER' ? 'FACE FIRST BALL' : 'BOWL FIRST BALL'}
                </button>
              </section>
            )}

          {/* LIVE BALL STAGE (LOCK_WINDOW / BALL_RESULT / MATCH_COMPLETE) */}
          {(match.lifecycle === 'LOCK_WINDOW' ||
            match.lifecycle === 'BALL_RESULT' ||
            match.lifecycle === 'MATCH_COMPLETE') && (
            <section
              className={`broadcast-card relative overflow-hidden rounded-3xl p-6 text-center space-y-5 transition-all ${
                lastRes?.isWicket
                  ? 'animate-wicket-shake ring-2 ring-rose-500/75'
                  : lastRes?.runsScored === 6
                    ? 'animate-six-flash ring-2 ring-amber-400 shadow-[0_0_45px_-5px_rgba(251,191,36,0.55)]'
                    : lastRes?.runsScored === 4
                      ? 'animate-boundary-flash ring-2 ring-emerald-400 shadow-[0_0_38px_-5px_rgba(52,211,153,0.45)]'
                      : ''
              }`}
            >
              {/* Boundary 4 & 6 Celebration FX Overlay */}
              {(match.lifecycle === 'BALL_RESULT' || match.lifecycle === 'MATCH_COMPLETE') &&
                lastRes?.runsScored === 6 && (
                  <div
                    key={`six_fx_${lastRes.ballId}`}
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                    aria-hidden="true"
                  >
                    <div className="absolute left-1/2 top-16 -translate-x-1/2 h-32 w-32 rounded-full border-4 border-amber-400/70 animate-six-shockwave" />
                    <div className="absolute inset-0 bg-gradient-to-b from-amber-400/15 via-transparent to-transparent" />
                    {SIX_CONFETTI.map((c, idx) => (
                      <span
                        key={idx}
                        className="absolute left-1/2 top-20 h-2.5 w-2.5 rounded-sm animate-confetti-burst"
                        style={
                          {
                            backgroundColor: c.color,
                            '--tx': c.tx,
                            '--ty': c.ty,
                            '--rot': c.rot,
                          } as React.CSSProperties
                        }
                      />
                    ))}
                  </div>
                )}

              {(match.lifecycle === 'BALL_RESULT' || match.lifecycle === 'MATCH_COMPLETE') &&
                lastRes?.runsScored === 4 && (
                  <div
                    key={`four_fx_${lastRes.ballId}`}
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                    aria-hidden="true"
                  >
                    <div className="absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-emerald-400/25 to-transparent animate-boundary-sweep" />
                  </div>
                )}
              {/* Countdown Active */}
              {isLockedWindow && (
                <div className="py-4 space-y-4">
                  <div className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                    {currentInnings?.battingSide === 'PLAYER'
                      ? '🏏 YOUR TURN TO BAT'
                      : '⚾ YOUR TURN TO BOWL'}
                  </div>

                  {ballCountdownPaused ? (
                    <div className="space-y-4 py-2">
                      <p className="text-sm font-semibold text-amber-300">
                        Match paused while backgrounded.
                      </p>
                      <button
                        type="button"
                        onClick={runBallCountdownSequence}
                        className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-emerald-400 px-6 py-3 font-display text-base font-bold text-navy-950 shadow-lg hover:bg-emerald-300 transition"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        Resume Ball
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400/25 to-teal-500/15 ring-4 ring-emerald-400 shadow-2xl shadow-emerald-400/25">
                        <span className="font-display text-6xl font-bold text-white animate-pop-score">
                          {countdown ?? '3'}
                        </span>
                      </div>

                      <p className="text-sm text-slate-300">
                        {useManualMode
                          ? 'Select a number button before SHOW!'
                          : 'Hold your hand gesture steady inside the frame!'}
                      </p>
                    </>
                  )}
                </div>
              )}

              {/* Simultaneous Reveal */}
              {(match.lifecycle === 'BALL_RESULT' || match.lifecycle === 'MATCH_COMPLETE') &&
                lastRes && (
                  <div className="space-y-5 animate-pop-score">
                    {/* Outcome Pill + Boundary / Wicket Visuals */}
                    <div className="relative z-10 space-y-2">
                      {lastRes.isWicket && (
                        <>
                          <WicketShatterOverlay />
                          <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-wider text-rose-400 drop-shadow-[0_2px_14px_rgba(255,59,92,0.5)]">
                            WICKET! STUMPS SHATTERED!
                          </div>
                        </>
                      )}
                      {lastRes.runsScored === 6 && (
                        <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-wider text-amber-300 drop-shadow-[0_2px_14px_rgba(251,191,36,0.55)]">
                          SIX! MAXIMUM STRIKE!
                        </div>
                      )}
                      {lastRes.runsScored === 4 && (
                        <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-wider text-emerald-300 drop-shadow-[0_2px_12px_rgba(52,211,153,0.45)]">
                          FOUR! BOUNDARY!
                        </div>
                      )}
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1 font-display text-sm font-bold tracking-wider uppercase ${
                          lastRes.isWicket
                            ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30'
                            : lastRes.runsScored === 6
                              ? 'bg-amber-400 text-navy-950 shadow-lg shadow-amber-400/40'
                              : lastRes.runsScored === 4
                                ? 'bg-emerald-400 text-navy-950 shadow-lg shadow-emerald-400/40'
                                : lastRes.outcome === 'RUNS'
                                  ? 'bg-sky-400/20 text-sky-200 ring-1 ring-sky-400/50'
                                  : 'bg-white/10 text-slate-200 ring-1 ring-white/20'
                        }`}
                      >
                        {lastRes.isWicket
                          ? 'OUT! WICKET!'
                          : lastRes.outcome === 'RUNS'
                            ? `+${lastRes.runsScored} RUN${lastRes.runsScored === 1 ? '' : 'S'}`
                            : lastRes.outcome === 'BATTER_MISSED_DOT'
                              ? 'MISSED LOCK · DOT BALL'
                              : lastRes.outcome === 'BOWLER_FORFEIT_REPLAY'
                                ? 'REPLAY BALL'
                                : lastRes.outcome === 'VOID_BOTH_MISSED'
                                  ? 'VOID BALL'
                                  : 'DOT BALL (0)'}
                      </span>
                    </div>

                    {/* Simultaneous Hand Reveal Cards */}
                    <div className="grid grid-cols-2 gap-4 max-w-md mx-auto">
                      <div className="rounded-2xl bg-navy-950/80 p-4 ring-1 ring-emerald-400/40 space-y-2">
                        <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-300">
                          <User className="h-3.5 w-3.5 text-emerald-400" />
                          <span>{playerName}</span>
                        </div>
                        <HandIllustration
                          number={revealPlayerVal}
                          handStyle={settings.handStyle}
                          side="PLAYER"
                          size="md"
                        />
                        <div className="font-display text-3xl font-bold text-emerald-400 leading-none">
                          {revealPlayerVal !== null ? revealPlayerVal : '—'}
                        </div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-400">
                          {currentInnings?.battingSide === 'PLAYER' ? 'Batter' : 'Bowler'}
                        </div>
                      </div>

                      <div className="rounded-2xl bg-navy-950/80 p-4 ring-1 ring-amber-400/40 space-y-2">
                        <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-300">
                          <Bot className="h-3.5 w-3.5 text-amber-400" />
                          <span>{DIFFICULTY_PROFILES[match.difficulty].name}</span>
                        </div>
                        <HandIllustration
                          number={revealAIVal}
                          side="AI"
                          suspense={aiRevealSuspense}
                          revealed={!aiRevealSuspense}
                          size="md"
                        />
                        <div className="font-display text-3xl font-bold text-amber-300 leading-none">
                          {aiRevealSuspense ? '?' : revealAIVal !== null ? revealAIVal : '—'}
                        </div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-400">
                          {currentInnings?.battingSide === 'AI' ? 'Batter' : 'Bowler'}
                        </div>
                      </div>
                    </div>

                    {/* Commentary */}
                    <p
                      aria-live="polite"
                      className="text-base sm:text-lg font-semibold text-white"
                    >
                      {lastRes.commentary}
                    </p>

                    {/* Auto-Next Countdown OR Manual Next Ball CTA */}
                    {match.lifecycle === 'BALL_RESULT' && !currentInnings?.isComplete && (
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        {settings.autoNextBall && !autoNextCancelled ? (
                          <>
                            <div className="inline-flex min-h-[48px] items-center gap-2.5 rounded-2xl bg-emerald-400/15 px-5 py-3 ring-1 ring-emerald-400/50">
                              <span className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                                {autoNextPaused ? 'Auto-Next Paused' : 'Next Ball in'}
                              </span>
                              <span className="font-display text-xl font-extrabold text-emerald-300 min-w-[2.2rem]">
                                {autoNextCue ?? '2'}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                clearAutoNextTimers();
                                setAutoNextCancelled(true);
                              }}
                              className="min-h-[48px] rounded-2xl bg-white/8 px-4 py-3 text-xs font-bold text-slate-200 ring-1 ring-white/15 hover:bg-white/15 transition"
                            >
                              Cancel Auto-Next
                            </button>
                            <button
                              type="button"
                              onClick={deliverNextBall}
                              className="min-h-[48px] inline-flex items-center gap-1.5 rounded-2xl bg-emerald-400 px-5 py-3 font-display text-sm font-bold text-navy-950 hover:bg-emerald-300 transition"
                            >
                              GO NOW
                              <ArrowRight className="h-4 w-4" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={deliverNextBall}
                            className="inline-flex items-center gap-2 rounded-2xl bg-emerald-400 px-7 py-3.5 font-display text-base font-bold text-navy-950 shadow-lg shadow-emerald-400/20 hover:bg-emerald-300 active:scale-[0.98] transition"
                          >
                            NEXT BALL
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    )}

                    {currentInnings?.isComplete && autoAdvanceTimerActive && (
                      <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                        Innings complete — transitioning...
                      </p>
                    )}

                    {match.lifecycle === 'MATCH_COMPLETE' && (
                      <p className="text-sm font-bold text-emerald-300">
                        Match complete! Loading full result breakdown...
                      </p>
                    )}
                  </div>
                )}
            </section>
          )}

          {/* Accessibility Captions / Live Status Bar */}
          {settings.captionsEnabled && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl bg-white/5 px-4 py-2.5 text-xs sm:text-sm text-slate-200 ring-1 ring-white/10 flex items-center justify-between gap-3"
            >
              <span>
                <strong className="text-emerald-400 uppercase tracking-wider text-[11px] mr-2">
                  Live Cue:
                </strong>
                {captionText}
              </span>
            </div>
          )}
        </div>

        {/* Right Column: Camera Preview OR Manual Input */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {useManualMode ? 'Manual Controller' : 'Live Hand Camera'}
            </span>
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
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg bg-white/8 px-3.5 py-2 text-xs font-semibold text-slate-200 ring-1 ring-white/12 hover:bg-white/15 transition"
            >
              {useManualMode ? (
                <>
                  <Camera className="h-3.5 w-3.5 text-emerald-400" />
                  Switch to Camera
                </>
              ) : (
                <>
                  <Keyboard className="h-3.5 w-3.5 text-sky-400" />
                  Manual Fallback
                </>
              )}
            </button>
          </div>

          {useManualMode ? (
            <div className="space-y-3">
              <ManualNumberPad
                config={match.config}
                selectedNumber={manualChoice}
                disabled={false}
                onSelect={(n) => {
                  setManualChoice(n);
                  soundService.playLock();
                }}
                title="Pick Number Before SHOW"
              />
              {manualChoice !== null && (
                <div className="rounded-xl bg-emerald-400/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/35 flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400" />
                  <span>
                    Number <strong>{manualChoice}</strong> queued for SHOW lock.
                  </span>
                </div>
              )}
            </div>
          ) : permissionStatus !== 'GRANTED' ? (
            <CameraPermissionCard
              status={permissionStatus}
              errorMessage={errorMessage}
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
              modelError={errorMessage}
              fps={fps}
              onStopCamera={() => {
                stopCamera();
                setUseManualMode(true);
              }}
              compact
            />
          )}

          {/* Active Match Rules Summary */}
          <div className="rounded-xl bg-white/5 px-4 py-3 text-xs text-slate-400 ring-1 ring-white/10 flex flex-wrap items-center justify-between gap-2">
            <span>
              Numbers:{' '}
              <strong className="text-slate-200">
                {match.config.enableZero ? '0, ' : ''}1–5{match.config.enableSix ? ', 6' : ''}
              </strong>
            </span>
            <span>
              Format:{' '}
              <strong className="text-slate-200">
                {match.config.ballsPerInnings}b / {match.config.wicketsPerInnings}w
              </strong>
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <ShieldAlert className="h-3.5 w-3.5" />
              On-Device
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
