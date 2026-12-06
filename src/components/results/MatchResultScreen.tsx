import React from 'react';
import {
  Award,
  BarChart3,
  Clock,
  Home,
  RotateCcw,
  Sliders,
  Trophy,
  Zap,
} from 'lucide-react';
import type { MatchState } from '../../types';
import { DIFFICULTY_PROFILES } from '../../ai/difficulty';

interface MatchResultScreenProps {
  match: MatchState;
  playerName: string;
  onPlayAgain: () => void;
  onChangeDifficulty: () => void;
  onViewStats: () => void;
  onReturnHome: () => void;
}

const VICTORY_CONFETTI = [
  { left: '8%', delay: '0s', drift: '-20px', spin: '280deg', color: '#34d399' },
  { left: '16%', delay: '0.15s', drift: '24px', spin: '-240deg', color: '#fbbf24' },
  { left: '24%', delay: '0.08s', drift: '-14px', spin: '320deg', color: '#38bdf8' },
  { left: '34%', delay: '0.22s', drift: '18px', spin: '-300deg', color: '#fde047' },
  { left: '44%', delay: '0.04s', drift: '-22px', spin: '260deg', color: '#f472b6' },
  { left: '54%', delay: '0.18s', drift: '26px', spin: '-290deg', color: '#34d399' },
  { left: '64%', delay: '0.1s', drift: '-16px', spin: '340deg', color: '#fbbf24' },
  { left: '74%', delay: '0.25s', drift: '15px', spin: '-260deg', color: '#38bdf8' },
  { left: '84%', delay: '0.06s', drift: '-18px', spin: '300deg', color: '#fde047' },
  { left: '92%', delay: '0.14s', drift: '20px', spin: '-320deg', color: '#34d399' },
];

export const MatchResultScreen: React.FC<MatchResultScreenProps> = ({
  match,
  playerName,
  onPlayAgain,
  onChangeDifficulty,
  onViewStats,
  onReturnHome,
}) => {
  const result = match.result;
  if (!result) return null;

  const isWin = result.winner === 'PLAYER';
  const isDraw = result.winner === 'DRAW';
  const aiName = DIFFICULTY_PROFILES[match.difficulty].name;
  const durationSec = Math.max(1, Math.round(result.durationMs / 1000));

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-6">
      {/* Victory / Defeat Hero */}
      <section
        className={`broadcast-card relative overflow-hidden rounded-3xl p-6 sm:p-8 text-center ${
          isWin ? 'stadium-glow' : isDraw ? 'gold-glow' : ''
        }`}
      >
        {isWin && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {VICTORY_CONFETTI.map((c, idx) => (
              <span
                key={idx}
                className="absolute top-0 h-2.5 w-2 rounded-sm animate-victory-confetti"
                style={
                  {
                    left: c.left,
                    backgroundColor: c.color,
                    animationDelay: c.delay,
                    '--drift': c.drift,
                    '--spin': c.spin,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}
        <div
          className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl ring-2 animate-pop-score ${
            isWin
              ? 'bg-emerald-400/20 text-emerald-300 ring-emerald-400'
              : isDraw
                ? 'bg-amber-400/20 text-amber-300 ring-amber-400'
                : 'bg-rose-500/20 text-rose-300 ring-rose-400'
          }`}
        >
          {isWin ? <Trophy className="h-8 w-8" /> : <Award className="h-8 w-8" />}
        </div>

        <div className="text-xs font-bold uppercase tracking-widest text-slate-400">
          {result.superOverPlayed ? `DECIDED VIA SUPER OVER` : 'FULL TIME RESULT'}
        </div>

        <h1 className="mt-1 font-display text-3xl sm:text-5xl font-bold text-white">
          {isWin ? 'VICTORY!' : isDraw ? 'MATCH DRAWN!' : 'DEFEAT'}
        </h1>

        <p
          className={`mt-2 text-lg font-semibold ${
            isWin ? 'text-emerald-400' : isDraw ? 'text-amber-300' : 'text-rose-300'
          }`}
        >
          {result.marginText}
        </p>

        {/* Score Comparison Cards */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto text-left">
          <div
            className={`rounded-2xl p-5 ring-1 ${
              isWin
                ? 'bg-emerald-400/12 ring-emerald-400/50'
                : 'bg-white/5 ring-white/10'
            }`}
          >
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {playerName} (You)
            </div>
            <div className="mt-1 font-display text-4xl font-bold text-white font-mono-num">
              {result.playerRuns}/{result.playerWickets}
            </div>
            <div className="mt-1 text-xs text-slate-300">
              {result.playerBalls} {result.playerBalls === 1 ? 'ball' : 'balls'} · {result.playerFours} Fours · {result.playerSixes} Sixes
            </div>
          </div>

          <div
            className={`rounded-2xl p-5 ring-1 ${
              result.winner === 'AI'
                ? 'bg-amber-400/12 ring-amber-400/50'
                : 'bg-white/5 ring-white/10'
            }`}
          >
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {aiName} ({match.difficulty})
            </div>
            <div className="mt-1 font-display text-4xl font-bold text-white font-mono-num">
              {result.aiRuns}/{result.aiWickets}
            </div>
            <div className="mt-1 text-xs text-slate-300">
              {result.aiBalls} {result.aiBalls === 1 ? 'ball' : 'balls'} faced
            </div>
          </div>
        </div>
      </section>

      {/* Performance Breakdown */}
      <section className="broadcast-card rounded-2xl p-5 space-y-4">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-white uppercase tracking-wider">
          <Zap className="h-4 w-4 text-emerald-400" />
          Match Summary &amp; Innings Breakdown
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/8">
            <div className="font-mono-num text-xl font-bold text-white">
              {result.playerBalls > 0
                ? Math.round((result.playerRuns / result.playerBalls) * 100)
                : 0}
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Strike Rate
            </div>
          </div>
          <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/8">
            <div className="font-mono-num text-xl font-bold text-emerald-400">
              {result.playerFours + result.playerSixes}
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Boundaries
            </div>
          </div>
          <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/8">
            <div className="font-mono-num text-xl font-bold text-amber-300">
              {result.aiWickets}
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Wickets Taken
            </div>
          </div>
          <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/8">
            <div className="inline-flex items-center justify-center gap-1 font-mono-num text-xl font-bold text-slate-200">
              <Clock className="h-4 w-4 text-slate-400" />
              {durationSec}s
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Duration
            </div>
          </div>
        </div>

        {/* Innings list */}
        <div className="space-y-2 pt-2">
          {match.innings.map((inn, idx) => (
            <div
              key={`${inn.inningsNumber}_${inn.superOverRound}_${idx}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/5 px-4 py-2.5 text-xs ring-1 ring-white/8"
            >
              <span className="font-semibold text-white">
                {inn.isSuperOver ? `Super Over #${inn.superOverRound} ` : ''}
                Innings {inn.inningsNumber} —{' '}
                {inn.battingSide === 'PLAYER' ? playerName : aiName}
              </span>
              <span className="font-mono-num font-bold text-emerald-300">
                {inn.runs}/{inn.wicketsLost} ({inn.legalBallsBowled}/{inn.allocatedBalls} balls)
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onPlayAgain}
          className="inline-flex items-center gap-2 rounded-2xl bg-emerald-400 px-6 py-3.5 font-display text-base font-bold text-navy-950 shadow-xl shadow-emerald-400/20 hover:bg-emerald-300 transition"
        >
          <RotateCcw className="h-4 w-4" />
          PLAY AGAIN
        </button>

        <button
          type="button"
          onClick={onChangeDifficulty}
          className="inline-flex items-center gap-2 rounded-2xl bg-white/8 px-5 py-3.5 text-sm font-semibold text-white ring-1 ring-white/15 hover:bg-white/15 transition"
        >
          <Sliders className="h-4 w-4 text-amber-300" />
          Change Difficulty
        </button>

        <button
          type="button"
          onClick={onViewStats}
          className="inline-flex items-center gap-2 rounded-2xl bg-white/8 px-5 py-3.5 text-sm font-semibold text-white ring-1 ring-white/15 hover:bg-white/15 transition"
        >
          <BarChart3 className="h-4 w-4 text-sky-400" />
          View Statistics
        </button>

        <button
          type="button"
          onClick={onReturnHome}
          className="inline-flex items-center gap-2 rounded-2xl bg-white/5 px-5 py-3.5 text-sm font-semibold text-slate-300 ring-1 ring-white/10 hover:bg-white/10 transition"
        >
          <Home className="h-4 w-4" />
          Return Home
        </button>
      </div>
    </div>
  );
};
