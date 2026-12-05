import React from 'react';
import { Award, BarChart3, Flame, History, Target, Trophy } from 'lucide-react';
import type { GestureNumber, MatchHistoryRecord, PlayerStatistics } from '../../types';
import {
  getAverageRunsPerInnings,
  getFavouriteScoringNumbers,
} from '../../storage/localStore';
import { DIFFICULTY_PROFILES } from '../../ai/difficulty';

interface StatisticsScreenProps {
  statistics: PlayerStatistics;
  matchHistory: MatchHistoryRecord[];
  onPlayNow: () => void;
}

export const StatisticsScreen: React.FC<StatisticsScreenProps> = ({
  statistics,
  matchHistory,
  onPlayNow,
}) => {
  const winRate =
    statistics.totalMatches > 0
      ? Math.round((statistics.wins / statistics.totalMatches) * 100)
      : 0;
  const avgRuns = getAverageRunsPerInnings(statistics);
  const favNumbers = getFavouriteScoringNumbers(statistics);
  const gestureAcc =
    statistics.gestureLockAttempts > 0
      ? Math.round((statistics.gestureLockSuccesses / statistics.gestureLockAttempts) * 100)
      : null;

  const allNumbers: GestureNumber[] = [1, 2, 3, 4, 5, 6, 0];
  const maxNumberCount = Math.max(
    1,
    ...allNumbers.map((n) => statistics.numberUsageCounts[n] ?? 0)
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Player Statistics &amp; History
          </h1>
          <p className="text-sm text-slate-300">
            Persistent local career numbers, gesture accuracy, and recent match log.
          </p>
        </div>

        <button
          type="button"
          onClick={onPlayNow}
          className="inline-flex items-center justify-center rounded-xl bg-emerald-400 px-5 py-2.5 font-display text-sm font-bold text-navy-950 hover:bg-emerald-300 transition"
        >
          Play Quick Match
        </button>
      </div>

      {/* Top KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="broadcast-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Matches</span>
            <Trophy className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono-num text-3xl font-bold text-white">
            {statistics.totalMatches}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {statistics.wins}W · {statistics.losses}L · {statistics.draws}D ({winRate}%)
          </div>
        </div>

        <div className="broadcast-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Runs</span>
            <Award className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono-num text-3xl font-bold text-emerald-400">
            {statistics.totalRuns}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Highest: <strong className="text-white">{statistics.highestScore}</strong> · Avg:{' '}
            <strong className="text-white">{avgRuns}</strong>
          </div>
        </div>

        <div className="broadcast-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Boundaries &amp; Wickets</span>
            <Target className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 font-mono-num text-3xl font-bold text-white">
            {statistics.fours + statistics.sixes}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {statistics.fours} Fours · {statistics.sixes} Sixes · {statistics.totalWicketsTaken} Wkts
          </div>
        </div>

        <div className="broadcast-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Win Streak &amp; Lock</span>
            <Flame className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono-num text-3xl font-bold text-amber-300">
            {statistics.bestWinStreak}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Current: {statistics.currentWinStreak} · Camera Lock:{' '}
            <strong className="text-white">{gestureAcc !== null ? `${gestureAcc}%` : '—'}</strong>
          </div>
        </div>
      </div>

      {/* Favourite Scoring Numbers Chart + W/L/D visual */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="broadcast-card rounded-2xl p-5 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
              <BarChart3 className="h-5 w-5 text-emerald-400" />
              Favourite Scoring Numbers
            </h2>
            {favNumbers.length > 0 && (
              <span className="rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                Top: #{favNumbers[0].number}
              </span>
            )}
          </div>

          <div className="space-y-2.5 pt-1">
            {allNumbers.map((num) => {
              const count = statistics.numberUsageCounts[num] ?? 0;
              const pct = Math.round((count / maxNumberCount) * 100);
              return (
                <div key={num} className="flex items-center gap-3">
                  <span className="w-7 text-center font-display text-sm font-bold text-white">
                    {num}
                  </span>
                  <div className="flex-1 h-5 rounded-lg bg-white/5 overflow-hidden ring-1 ring-white/8">
                    <div
                      className={`h-full rounded-lg transition-all ${
                        num === 6
                          ? 'bg-amber-400'
                          : num === 4
                            ? 'bg-emerald-400'
                            : 'bg-sky-400/80'
                      }`}
                      style={{ width: `${count > 0 ? Math.max(6, pct) : 0}%` }}
                    />
                  </div>
                  <span className="w-10 text-right font-mono-num text-xs font-semibold text-slate-300">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Match History */}
        <section className="broadcast-card rounded-2xl p-5 lg:col-span-6 space-y-4">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <History className="h-5 w-5 text-emerald-400" />
            Match History ({matchHistory.length})
          </h2>

          {matchHistory.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 p-8 text-center text-sm text-slate-400">
              Complete a match to record your history here.
            </div>
          ) : (
            <div className="max-h-[340px] overflow-y-auto space-y-2 pr-1">
              {matchHistory.map((m) => {
                const isWin = m.result.winner === 'PLAYER';
                const isDraw = m.result.winner === 'DRAW';
                const dateStr = new Date(m.playedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                });

                return (
                  <div
                    key={m.matchId}
                    className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-3.5 py-2.5 ring-1 ring-white/8"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-md px-2 py-1 font-display text-[11px] font-bold ${
                          isWin
                            ? 'bg-emerald-400/20 text-emerald-300'
                            : isDraw
                              ? 'bg-amber-400/20 text-amber-300'
                              : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {isWin ? 'WIN' : isDraw ? 'DRAW' : 'LOSS'}
                      </span>
                      <div>
                        <div className="text-xs font-bold text-white">
                          vs {DIFFICULTY_PROFILES[m.difficulty].name} ({m.difficulty})
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {dateStr} · {m.result.marginText}
                        </div>
                      </div>
                    </div>

                    <div className="text-right font-mono-num text-xs">
                      <div className="font-bold text-white">
                        {m.result.playerRuns}/{m.result.playerWickets}
                      </div>
                      <div className="text-slate-400">
                        AI {m.result.aiRuns}/{m.result.aiWickets}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
