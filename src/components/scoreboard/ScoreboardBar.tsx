import React from 'react';
import { Bot, Target, User } from 'lucide-react';
import type { BallResolution, InningsState, MatchState } from '../../types';
import { DIFFICULTY_PROFILES } from '../../ai/difficulty';
import { getBallsRemaining, getRunsRequired } from '../../engine/innings';

interface ScoreboardBarProps {
  match: MatchState;
  playerName: string;
}

function getBallChipStyle(ball: BallResolution): { label: string; classes: string } {
  if (ball.isWicket) {
    return { label: 'W', classes: 'bg-rose-500 text-white ring-rose-300' };
  }
  if (ball.outcome === 'VOID_BOTH_MISSED' || ball.outcome === 'BOWLER_FORFEIT_REPLAY') {
    return { label: '•R', classes: 'bg-amber-500/25 text-amber-200 ring-amber-400/40' };
  }
  if (ball.runsScored === 6) {
    return { label: '6', classes: 'bg-amber-400 text-navy-950 font-extrabold ring-amber-200' };
  }
  if (ball.runsScored === 4) {
    return { label: '4', classes: 'bg-emerald-400 text-navy-950 font-extrabold ring-emerald-200' };
  }
  if (ball.runsScored === 0) {
    return { label: '0', classes: 'bg-white/10 text-slate-300 ring-white/15' };
  }
  return {
    label: String(ball.runsScored),
    classes: 'bg-sky-500/20 text-sky-200 ring-sky-400/40',
  };
}

export const ScoreboardBar: React.FC<ScoreboardBarProps> = ({ match, playerName }) => {
  const innings: InningsState | undefined = match.innings[match.currentInningsIndex];
  const aiProfile = DIFFICULTY_PROFILES[match.difficulty];

  if (!innings) {
    return (
      <div className="broadcast-card rounded-2xl px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <User className="h-4 w-4 text-emerald-400" />
          <span>{playerName}</span>
          <span className="text-slate-500">vs</span>
          <Bot className="h-4 w-4 text-amber-400" />
          <span>{aiProfile.name}</span>
        </div>
        <span className="rounded-full bg-amber-400/15 px-3 py-1 font-display text-xs font-bold text-amber-300 ring-1 ring-amber-400/35">
          COIN TOSS
        </span>
      </div>
    );
  }

  const ballsLeft = getBallsRemaining(innings);
  const runsReq = getRunsRequired(innings);
  const playerIsBatting = innings.battingSide === 'PLAYER';

  return (
    <div className="broadcast-card rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Teams + Active Role Badges */}
        <div className="flex items-center gap-3 sm:gap-4">
          {/* Player */}
          <div
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2 ring-1 ${
              playerIsBatting
                ? 'bg-emerald-400/15 ring-emerald-400/50'
                : 'bg-white/5 ring-white/10'
            }`}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-400/20 text-emerald-300">
              <User className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-white leading-tight">{playerName}</div>
              <div
                className={`text-[10px] font-bold uppercase tracking-wider ${
                  playerIsBatting ? 'text-emerald-300' : 'text-sky-300'
                }`}
              >
                {playerIsBatting ? '🏏 BATTING' : '⚾ BOWLING'}
              </div>
            </div>
          </div>

          <span className="font-display text-xs font-bold text-slate-500">VS</span>

          {/* AI */}
          <div
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2 ring-1 ${
              !playerIsBatting
                ? 'bg-emerald-400/15 ring-emerald-400/50'
                : 'bg-white/5 ring-white/10'
            }`}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400/20 text-amber-300">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-white leading-tight">{aiProfile.name}</div>
              <div
                className={`text-[10px] font-bold uppercase tracking-wider ${
                  !playerIsBatting ? 'text-emerald-300' : 'text-sky-300'
                }`}
              >
                {!playerIsBatting ? '🏏 BATTING' : '⚾ BOWLING'}
              </div>
            </div>
          </div>
        </div>

        {/* Main Score + Balls */}
        <div className="flex items-center gap-4 sm:gap-6">
          <div className="text-right">
            <div className="flex items-center justify-end gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {innings.isSuperOver ? (
                <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-amber-300">
                  SUPER OVER {innings.superOverRound > 1 ? `#${innings.superOverRound}` : ''} · INN {innings.inningsNumber}
                </span>
              ) : (
                <span>INNINGS {innings.inningsNumber} OF 2</span>
              )}
            </div>
            <div className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white font-mono-num leading-none mt-1">
              {innings.runs}
              <span className="text-slate-400">/{innings.wicketsLost}</span>
            </div>
          </div>

          <div className="h-10 w-px bg-white/10" />

          <div className="text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Balls Left
            </div>
            <div className="font-mono-num text-2xl font-bold text-emerald-400 leading-none mt-1">
              {ballsLeft}
              <span className="text-xs text-slate-400">/{innings.allocatedBalls}</span>
            </div>
          </div>

          {innings.target !== null && (
            <>
              <div className="h-10 w-px bg-white/10 hidden sm:block" />
              <div className="rounded-xl bg-amber-400/15 px-3 py-1.5 ring-1 ring-amber-400/40 text-right">
                <div className="flex items-center justify-end gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  <Target className="h-3 w-3" />
                  Target {innings.target}
                </div>
                <div className="font-mono-num text-sm font-bold text-white">
                  Need {runsReq} off {ballsLeft}b
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Ball-by-Ball Timeline */}
      <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-white/10">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1 shrink-0">
          This Innings:
        </span>
        {innings.balls.length === 0 ? (
          <span className="text-xs text-slate-500">No balls bowled yet</span>
        ) : (
          innings.balls.map((b) => {
            const chip = getBallChipStyle(b);
            return (
              <span
                key={b.ballId}
                title={`Ball ${b.sequenceNumber}: ${b.commentary}`}
                className={`inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-1.5 font-mono-num text-xs font-bold ring-1 shrink-0 ${chip.classes}`}
              >
                {chip.label}
              </span>
            );
          })
        )}
      </div>
    </div>
  );
};
