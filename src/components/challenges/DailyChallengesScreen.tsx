import React from 'react';
import { Award, CheckCircle2, Coins, Lock, Sparkles, Trophy } from 'lucide-react';
import type {
  DailyChallengesState,
  HandStyleId,
  ProgressionState,
} from '../../types';
import { getChallengeDefinition } from '../../challenges/dailyChallenges';
import { BADGE_DEFINITIONS, HAND_STYLE_CATALOGUE } from '../../career/progression';
import { HandIllustration } from '../common/HandIllustration';

interface DailyChallengesScreenProps {
  challenges: DailyChallengesState;
  progression: ProgressionState;
  equippedHandStyle: HandStyleId;
  onClaimChallenge: (challengeId: string) => void;
  onUnlockHandStyle: (styleId: HandStyleId) => void;
  onEquipHandStyle: (styleId: HandStyleId) => void;
  onPlayNow: () => void;
}

export const DailyChallengesScreen: React.FC<DailyChallengesScreenProps> = ({
  challenges,
  progression,
  equippedHandStyle,
  onClaimChallenge,
  onUnlockHandStyle,
  onEquipHandStyle,
  onPlayNow,
}) => {
  const xpIntoLevel = progression.xp % 200;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Daily Challenges &amp; Rewards
          </h1>
          <p className="text-sm text-slate-300">
            Complete real match objectives to earn XP, Coins, Badges, and cosmetic Hand Styles.
          </p>
        </div>
        <button
          type="button"
          onClick={onPlayNow}
          className="inline-flex items-center justify-center rounded-xl bg-emerald-400 px-5 py-2.5 font-display text-sm font-bold text-navy-950 hover:bg-emerald-300 transition"
        >
          Play Match for Progress
        </button>
      </div>

      {/* Progression Overview */}
      <section className="broadcast-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
            Level {progression.level} · {progression.title}
          </div>
          <div className="flex items-center gap-3">
            <div className="h-2.5 w-48 sm:w-64 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-emerald-400 transition-all"
                style={{ width: `${(xpIntoLevel / 200) * 100}%` }}
              />
            </div>
            <span className="font-mono-num text-xs text-slate-300">{xpIntoLevel}/200 XP</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="rounded-xl bg-amber-400/15 px-4 py-2 ring-1 ring-amber-400/35 flex items-center gap-2">
            <Coins className="h-4 w-4 text-amber-300" />
            <span className="font-mono-num text-base font-bold text-amber-200">
              {progression.coins} Coins
            </span>
          </div>
          <div className="rounded-xl bg-white/5 px-4 py-2 ring-1 ring-white/10 text-xs font-semibold text-slate-200">
            {progression.badges.length}/{BADGE_DEFINITIONS.length} Badges
          </div>
        </div>
      </section>

      {/* Today's Challenges */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <Sparkles className="h-5 w-5 text-amber-400" />
            Today&apos;s Challenges ({challenges.dateKey})
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {challenges.items.map((item) => {
            const def = getChallengeDefinition(item.id);
            if (!def) return null;
            const pct = Math.min(100, Math.round((item.progress / item.target) * 100));

            return (
              <div
                key={item.id}
                className={`broadcast-card rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                  item.completed && !item.claimed ? 'ring-2 ring-amber-400/60' : ''
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="rounded-md bg-white/10 px-2 py-0.5 font-semibold text-slate-300">
                      {def.mode === 'SINGLE_MATCH' ? 'Single Match' : 'Daily Total'}
                    </span>
                    <span className="font-mono-num font-bold text-amber-300">
                      +{def.xpReward} XP · +{def.coinReward}c
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-white">{def.title}</h3>
                  <p className="text-xs text-slate-300">{def.description}</p>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="mb-1 flex justify-between text-xs font-mono-num text-slate-300">
                      <span>Progress</span>
                      <span>
                        {item.progress}/{item.target}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full transition-all ${
                          item.completed ? 'bg-emerald-400' : 'bg-sky-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {item.claimed ? (
                    <div className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-400/15 py-2.5 text-xs font-bold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      Reward Claimed
                    </div>
                  ) : item.completed ? (
                    <button
                      type="button"
                      onClick={() => onClaimChallenge(item.id)}
                      className="w-full rounded-xl bg-amber-400 py-2.5 font-display text-xs font-bold text-navy-950 hover:bg-amber-300 transition"
                    >
                      CLAIM REWARD
                    </button>
                  ) : (
                    <div className="text-center text-[11px] font-semibold text-slate-400 py-1">
                      In Progress
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Cosmetic Hand Styles & Badges */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="broadcast-card rounded-2xl p-5 lg:col-span-7 space-y-4">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <Award className="h-5 w-5 text-emerald-400" />
            Cosmetic Hand Styles
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {HAND_STYLE_CATALOGUE.map((style) => {
              const unlocked = progression.unlockedHandStyles.includes(style.id);
              const equipped = equippedHandStyle === style.id;
              const canAfford =
                progression.level >= style.minLevel && progression.coins >= style.costCoins;

              return (
                <div
                  key={style.id}
                  className={`rounded-2xl p-4 ring-1 flex items-center gap-3 ${
                    equipped
                      ? 'bg-emerald-400/15 ring-emerald-400'
                      : 'bg-white/5 ring-white/10'
                  }`}
                >
                  <HandIllustration number={4} handStyle={style.id} size="sm" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold text-white truncate">{style.name}</div>
                    <div className="text-[11px] text-slate-400">{style.description}</div>
                    <div className="mt-2">
                      {equipped ? (
                        <span className="text-xs font-bold text-emerald-300">Equipped</span>
                      ) : unlocked ? (
                        <button
                          type="button"
                          onClick={() => onEquipHandStyle(style.id)}
                          className="min-h-[44px] rounded-lg bg-emerald-400 px-3.5 py-2 text-xs font-bold text-navy-950 hover:bg-emerald-300"
                        >
                          Equip
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onUnlockHandStyle(style.id)}
                          className="min-h-[44px] inline-flex items-center gap-1 rounded-lg bg-amber-400/20 px-3.5 py-2 text-xs font-bold text-amber-200 ring-1 ring-amber-400/40 hover:bg-amber-400/30 disabled:opacity-45"
                        >
                          <Lock className="h-3 w-3" />
                          {style.costCoins}c · Lv.{style.minLevel}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="broadcast-card rounded-2xl p-5 lg:col-span-5 space-y-4">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <Trophy className="h-5 w-5 text-amber-400" />
            Trophy &amp; Badge Cabinet
          </h2>
          <div className="space-y-2.5">
            {BADGE_DEFINITIONS.map((b) => {
              const earned = progression.badges.includes(b.id);
              return (
                <div
                  key={b.id}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 ring-1 ${
                    earned
                      ? 'bg-amber-400/12 ring-amber-400/40'
                      : 'bg-white/[0.02] ring-white/8 opacity-55'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold text-white">{b.name}</div>
                    <div className="text-[11px] text-slate-400">{b.description}</div>
                  </div>
                  {earned ? (
                    <CheckCircle2 className="h-4 w-4 text-amber-300 shrink-0" />
                  ) : (
                    <Lock className="h-4 w-4 text-slate-500 shrink-0" />
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
