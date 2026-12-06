import React from 'react';
import {
  Award,
  BarChart3,
  Camera,
  Flame,
  History,
  Palette,
  Play,
  Settings,
  Sparkles,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import type { AppScreen, AppTheme, PersistedAppData } from '../../types';
import type { PwaState } from '../../pwa/usePwaInstall';
import { DIFFICULTY_PROFILES } from '../../ai/difficulty';
import { THEME_OPTIONS } from '../../styles/themes';
import { InstallAppButton } from '../common/PwaStatusBanner';

interface HomeScreenProps {
  data: PersistedAppData;
  pwa?: PwaState;
  onNavigate: (screen: AppScreen) => void;
  onQuickStart: () => void;
  onSelectTheme: (theme: AppTheme) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  data,
  pwa,
  onNavigate,
  onQuickStart,
  onSelectTheme,
}) => {
  const { profile, settings, statistics, matchHistory, calibration, dailyChallenges, progression, career } = data;
  const winRate =
    statistics.totalMatches > 0
      ? Math.round((statistics.wins / statistics.totalMatches) * 100)
      : 0;
  const completedChallengesCount = dailyChallenges.items.filter((i) => i.completed).length;
  const claimableCount = dailyChallenges.items.filter((i) => i.completed && !i.claimed).length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8 space-y-6">
      {/* Hero Banner */}
      <section className="broadcast-card relative overflow-hidden rounded-3xl p-6 sm:p-8 stadium-glow">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -left-12 -bottom-16 h-52 w-52 rounded-full bg-amber-400/10 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-bold tracking-wider text-emerald-300 ring-1 ring-emerald-400/35 uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              On-Device Hand Tracking · Local AI Match
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white leading-tight">
              Show Your Hand.
              <span className="block text-emerald-400">Own the Pitch.</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Play authentic Indian hand cricket using your live camera. Show 1–5 fingers at{' '}
              <span className="font-bold text-white">SHOW</span> — outsmart the computer opponent
              before the lock drops, or defend your wicket in a thrilling Super Over.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onQuickStart}
                className="min-h-[48px] inline-flex items-center gap-2.5 rounded-2xl bg-emerald-400 px-6 py-3.5 font-display text-base font-bold tracking-wide text-navy-950 shadow-xl shadow-emerald-400/25 hover:bg-emerald-300 active:scale-[0.98] transition"
              >
                <Play className="h-5 w-5 fill-current" />
                PLAY NOW
              </button>

              <button
                type="button"
                onClick={() => onNavigate('MULTIPLAYER')}
                className="min-h-[48px] inline-flex items-center gap-2 rounded-2xl bg-sky-400/15 px-5 py-3.5 text-sm font-bold text-sky-200 ring-1 ring-sky-400/45 hover:bg-sky-400/25 active:scale-[0.98] transition"
              >
                <Users className="h-4 w-4 text-sky-300" />
                Play With Friends
              </button>

              <button
                type="button"
                onClick={() => onNavigate('PRACTICE')}
                className="min-h-[48px] inline-flex items-center gap-2 rounded-2xl bg-white/8 px-5 py-3.5 text-sm font-semibold text-white ring-1 ring-white/15 hover:bg-white/15 active:scale-[0.98] transition"
              >
                <Camera className="h-4 w-4 text-emerald-400" />
                Practice &amp; Calibration
                {!calibration.completed && (
                  <span className="ml-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-300 ring-1 ring-amber-400/40">
                    RECOMMENDED
                  </span>
                )}
              </button>

              {pwa && <InstallAppButton pwa={pwa} />}
            </div>
          </div>

          {/* Player Card & Quick Snapshot */}
          <div className="w-full lg:w-80 rounded-2xl bg-navy-950/75 p-5 ring-1 ring-white/12 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400/25 to-teal-500/20 text-emerald-300 ring-1 ring-emerald-400/40">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-display text-base font-bold text-white">
                    {profile.displayName}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Lv.{progression.level} {progression.title} · {progression.coins} Coins
                  </div>
                </div>
              </div>

              {statistics.currentWinStreak > 0 && (
                <div className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-1 text-xs font-bold text-amber-300 ring-1 ring-amber-400/35">
                  <Flame className="h-3.5 w-3.5" />
                  {statistics.currentWinStreak} Streak
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-white/5 p-2.5 ring-1 ring-white/8">
                <div className="font-mono-num text-xl font-bold text-white">
                  {statistics.totalMatches}
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Matches
                </div>
              </div>
              <div className="rounded-xl bg-white/5 p-2.5 ring-1 ring-white/8">
                <div className="font-mono-num text-xl font-bold text-emerald-400">
                  {winRate}%
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Win Rate
                </div>
              </div>
              <div className="rounded-xl bg-white/5 p-2.5 ring-1 ring-white/8">
                <div className="font-mono-num text-xl font-bold text-amber-300">
                  {statistics.highestScore}
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Best Score
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 pt-1 border-t border-white/10">
              <span>
                Calibration:{' '}
                <strong className={calibration.completed ? 'text-emerald-400' : 'text-amber-300'}>
                  {calibration.completed ? 'Calibrated' : 'Default'}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => onNavigate('STATISTICS')}
                className="font-semibold text-emerald-400 hover:text-emerald-300 transition"
              >
                Full Stats →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Secondary Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Recent Matches */}
        <section className="broadcast-card rounded-2xl p-5 md:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
              <History className="h-5 w-5 text-emerald-400" />
              Recent Matches
            </h2>
            {matchHistory.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('STATISTICS')}
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
              >
                View All
              </button>
            )}
          </div>

          {matchHistory.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-6 text-center">
              <Trophy className="mx-auto h-8 w-8 text-slate-500" />
              <p className="mt-2 text-sm font-medium text-slate-300">
                No matches played yet
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Test your hand gestures in Practice Mode or jump straight into a Quick Match vs AI.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {matchHistory.slice(0, 4).map((m) => {
                const isWin = m.result.winner === 'PLAYER';
                const isDraw = m.result.winner === 'DRAW';
                return (
                  <div
                    key={m.matchId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`inline-flex h-8 w-14 items-center justify-center rounded-lg font-display text-xs font-bold tracking-wider ${
                          isWin
                            ? 'bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/40'
                            : isDraw
                              ? 'bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40'
                              : 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40'
                        }`}
                      >
                        {isWin ? 'WON' : isDraw ? 'DRAW' : 'LOST'}
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-white">
                          vs {DIFFICULTY_PROFILES[m.difficulty].name} ({m.difficulty})
                        </div>
                        <div className="text-xs text-slate-400">{m.result.marginText}</div>
                      </div>
                    </div>

                    <div className="text-right font-mono-num text-xs text-slate-300">
                      <div>
                        You: <strong className="text-white">{m.result.playerRuns}/{m.result.playerWickets}</strong>
                      </div>
                      <div className="text-slate-400">
                        AI: {m.result.aiRuns}/{m.result.aiWickets}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right column: Daily Challenges, Career Mode & Theme */}
        <div className="space-y-5">
          {/* Active Daily Challenges Summary */}
          <section className="broadcast-card rounded-2xl p-5 gold-glow relative overflow-hidden space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-300 ring-1 ring-amber-400/35 uppercase">
                <Award className="h-3 w-3" />
                Daily Challenges
              </span>
              <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono-num text-[10px] font-bold text-emerald-300">
                {completedChallengesCount}/{dailyChallenges.items.length} Done
              </span>
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                {claimableCount > 0
                  ? `${claimableCount} Reward${claimableCount > 1 ? 's' : ''} Ready to Claim!`
                  : 'Earn XP, Coins & Hand Styles'}
              </h3>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                Complete today&apos;s match objectives and unlock cosmetic rewards.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('CHALLENGES')}
                className="rounded-xl bg-amber-400 px-3 py-2.5 font-display text-xs font-bold text-navy-950 hover:bg-amber-300 transition"
              >
                Challenges
              </button>
              <button
                type="button"
                onClick={() => onNavigate('CAREER')}
                className="rounded-xl bg-white/10 px-3 py-2.5 font-display text-xs font-bold text-white ring-1 ring-white/15 hover:bg-white/15 transition"
              >
                Career ({career.currentStage})
              </button>
            </div>
          </section>

          {/* Quick Theme Switcher */}
          <section className="broadcast-card rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
                <Palette className="h-4 w-4 text-emerald-400" />
                Stadium Theme
              </span>
              <span className="text-[11px] text-slate-400">
                {THEME_OPTIONS.find((t) => t.id === settings.theme)?.name ?? 'Night Stadium'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {THEME_OPTIONS.map((t) => {
                const active = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTheme(t.id)}
                    title={`${t.name} — ${t.tagline}`}
                    aria-label={`Switch theme to ${t.name}`}
                    aria-pressed={active}
                    className={`flex flex-col items-center gap-1 rounded-xl p-2 transition ${
                      active
                        ? 'bg-emerald-400/20 ring-2 ring-emerald-400'
                        : 'bg-white/5 ring-1 ring-white/10 hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-0.5">
                      <span
                        className="h-3.5 w-3.5 rounded-full ring-1 ring-white/30"
                        style={{ backgroundColor: t.swatches[1] }}
                      />
                      <span
                        className="h-3.5 w-3.5 rounded-full ring-1 ring-white/30"
                        style={{ backgroundColor: t.swatches[2] }}
                      />
                    </span>
                    <span className="text-[10px] font-semibold text-slate-200 truncate w-full text-center">
                      {t.name.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Quick Actions */}
          <section className="broadcast-card rounded-2xl p-4 space-y-2">
            <button
              type="button"
              onClick={() => onNavigate('STATISTICS')}
              className="flex w-full items-center justify-between rounded-xl bg-white/5 px-4 py-3 text-left text-sm font-semibold text-white hover:bg-white/10 transition"
            >
              <span className="flex items-center gap-2.5">
                <BarChart3 className="h-4 w-4 text-emerald-400" />
                Player Statistics
              </span>
              <span className="text-xs text-slate-400">{statistics.totalRuns} runs</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('SETTINGS')}
              className="flex w-full items-center justify-between rounded-xl bg-white/5 px-4 py-3 text-left text-sm font-semibold text-white hover:bg-white/10 transition"
            >
              <span className="flex items-center gap-2.5">
                <Settings className="h-4 w-4 text-sky-400" />
                Rules &amp; Camera Settings
              </span>
              <span className="text-xs text-slate-400">Configure</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
