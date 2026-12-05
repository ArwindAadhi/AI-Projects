import React, { useState } from 'react';
import { Camera, Cpu, Keyboard, Play, Shield, SlidersHorizontal, Zap } from 'lucide-react';
import type { Difficulty, MatchRulesConfig, PlayerSettings } from '../../types';
import { DIFFICULTY_PROFILES } from '../../ai/difficulty';

interface MatchSetupScreenProps {
  settings: PlayerSettings;
  onStartMatch: (params: {
    difficulty: Difficulty;
    config: MatchRulesConfig;
    useManualMode: boolean;
  }) => void;
  onOpenPractice: () => void;
}

export const MatchSetupScreen: React.FC<MatchSetupScreenProps> = ({
  settings,
  onStartMatch,
  onOpenPractice,
}) => {
  const [difficulty, setDifficulty] = useState<Difficulty>(settings.defaultDifficulty);
  const [config, setConfig] = useState<MatchRulesConfig>({ ...settings.defaultRules });
  const [useManualMode, setUseManualMode] = useState<boolean>(settings.manualFallbackEnabled);

  const difficulties: Difficulty[] = ['EASY', 'MEDIUM', 'HARD'];

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Quick Match Setup
          </h1>
          <p className="text-sm text-slate-300">
            Choose your AI opponent, format, and optional gestures before the toss.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenPractice}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-white/8 px-4 py-2 text-xs font-semibold text-slate-200 ring-1 ring-white/15 hover:bg-white/15 transition"
        >
          <Camera className="h-4 w-4 text-emerald-400" />
          Test Camera First
        </button>
      </div>

      {/* Difficulty Selection */}
      <section className="broadcast-card rounded-2xl p-5 space-y-3">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-white uppercase tracking-wider">
          <Cpu className="h-4 w-4 text-emerald-400" />
          Select Computer Opponent
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {difficulties.map((diff) => {
            const prof = DIFFICULTY_PROFILES[diff];
            const selected = difficulty === diff;
            return (
              <button
                key={diff}
                type="button"
                onClick={() => setDifficulty(diff)}
                aria-pressed={selected}
                className={`rounded-2xl p-4 text-left transition-all ${
                  selected
                    ? 'bg-emerald-400/15 ring-2 ring-emerald-400 shadow-lg shadow-emerald-400/10'
                    : 'bg-white/5 ring-1 ring-white/10 hover:bg-white/10'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`rounded-md px-2 py-0.5 font-display text-[11px] font-bold tracking-wider ${
                      diff === 'EASY'
                        ? 'bg-sky-400/20 text-sky-300'
                        : diff === 'MEDIUM'
                          ? 'bg-amber-400/20 text-amber-300'
                          : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {diff}
                  </span>
                  <span className="font-display text-xs font-bold text-slate-400">
                    {prof.avatarLabel}
                  </span>
                </div>
                <div className="mt-2 font-display text-lg font-bold text-white">
                  {prof.name}
                </div>
                <div className="text-[11px] font-medium text-emerald-300">{prof.tagline}</div>
                <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                  {prof.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Match Format & Rules */}
      <section className="broadcast-card rounded-2xl p-5 space-y-5">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-white uppercase tracking-wider">
          <SlidersHorizontal className="h-4 w-4 text-emerald-400" />
          Match Format &amp; Gesture Rules
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Balls per innings */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Balls Per Innings
            </label>
            <div className="grid grid-cols-3 gap-2">
              {([6, 12, 30] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, ballsPerInnings: b }))}
                  className={`rounded-xl py-2.5 font-display text-sm font-bold transition ${
                    config.ballsPerInnings === b
                      ? 'bg-emerald-400 text-navy-950'
                      : 'bg-white/6 text-slate-200 ring-1 ring-white/10 hover:bg-white/12'
                  }`}
                >
                  {b} Balls {b === 6 ? '(Default)' : ''}
                </button>
              ))}
            </div>
          </div>

          {/* Wickets */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Wickets Per Innings
            </label>
            <div className="grid grid-cols-3 gap-2">
              {([1, 2, 3] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, wicketsPerInnings: w }))}
                  className={`rounded-xl py-2.5 font-display text-sm font-bold transition ${
                    config.wicketsPerInnings === w
                      ? 'bg-emerald-400 text-navy-950'
                      : 'bg-white/6 text-slate-200 ring-1 ring-white/10 hover:bg-white/12'
                  }`}
                >
                  {w} Wkt{w > 1 ? 's' : ''} {w === 1 ? '(Default)' : ''}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Optional 0 and 6 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <label className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10 cursor-pointer hover:bg-white/8">
            <div>
              <div className="text-sm font-semibold text-white">Enable 0 (Closed Fist)</div>
              <div className="text-xs text-slate-400">
                0 vs other = Dot ball · 0 vs 0 = Wicket
              </div>
            </div>
            <input
              type="checkbox"
              checked={config.enableZero}
              onChange={(e) => setConfig((c) => ({ ...c, enableZero: e.target.checked }))}
              className="h-5 w-5 accent-emerald-400"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10 cursor-pointer hover:bg-white/8">
            <div>
              <div className="text-sm font-semibold text-white">Enable 6 (Thumb Only)</div>
              <div className="text-xs text-slate-400">
                Thumb-only gesture scores 6 runs
              </div>
            </div>
            <input
              type="checkbox"
              checked={config.enableSix}
              onChange={(e) => setConfig((c) => ({ ...c, enableSix: e.target.checked }))}
              className="h-5 w-5 accent-emerald-400"
            />
          </label>
        </div>

        {/* Input Controller Mode */}
        <div className="pt-1">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Controller Mode
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setUseManualMode(false)}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left transition ${
                !useManualMode
                  ? 'bg-emerald-400/15 ring-2 ring-emerald-400'
                  : 'bg-white/5 ring-1 ring-white/10 hover:bg-white/10'
              }`}
            >
              <Camera className="h-5 w-5 text-emerald-400 shrink-0" />
              <div>
                <div className="text-sm font-bold text-white">Live Camera Hand Tracking</div>
                <div className="text-xs text-slate-400">Primary Hand Cricket experience (with fallback option)</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setUseManualMode(true)}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left transition ${
                useManualMode
                  ? 'bg-emerald-400/15 ring-2 ring-emerald-400'
                  : 'bg-white/5 ring-1 ring-white/10 hover:bg-white/10'
              }`}
            >
              <Keyboard className="h-5 w-5 text-sky-400 shrink-0" />
              <div>
                <div className="text-sm font-bold text-white">Manual Tap / Keyboard</div>
                <div className="text-xs text-slate-400">Play without camera using number buttons or keys</div>
              </div>
            </button>
          </div>
        </div>
      </section>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl bg-white/5 px-5 py-4 ring-1 ring-white/10">
        <div className="flex items-center gap-2.5 text-xs text-slate-300">
          <Shield className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>
            Fair Play: AI locks its number secretly before your SHOW reveal. Tie triggers a Super Over.
          </span>
        </div>

        <button
          type="button"
          onClick={() => onStartMatch({ difficulty, config, useManualMode })}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-2xl bg-emerald-400 px-7 py-3.5 font-display text-base font-bold text-navy-950 shadow-xl shadow-emerald-400/25 hover:bg-emerald-300 active:scale-[0.98] transition"
        >
          <Zap className="h-5 w-5 fill-current" />
          START TOSS
          <Play className="h-4 w-4 fill-current" />
        </button>
      </div>
    </div>
  );
};
