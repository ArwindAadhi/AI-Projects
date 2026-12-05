import React from 'react';
import { CheckCircle2, Lock, Play, RotateCcw, Trophy } from 'lucide-react';
import type {
  CareerStageId,
  CareerState,
  Difficulty,
  MatchRulesConfig,
  ProgressionState,
} from '../../types';
import {
  CAREER_STAGES,
  GULLY_KNOCKOUT_TOURNAMENT,
} from '../../career/careerData';

interface CareerScreenProps {
  career: CareerState;
  progression: ProgressionState;
  onStartCareerMatch: (params: {
    stageId: CareerStageId;
    difficulty: Difficulty;
    config: MatchRulesConfig;
  }) => void;
  onStartTournamentMatch: (params: {
    tournamentId: string;
    difficulty: Difficulty;
    config: MatchRulesConfig;
  }) => void;
  onRestartTournament: (tournamentId: string) => void;
}

export const CareerScreen: React.FC<CareerScreenProps> = ({
  career,
  progression,
  onStartCareerMatch,
  onStartTournamentMatch,
  onRestartTournament,
}) => {
  const cupState = career.tournaments[GULLY_KNOCKOUT_TOURNAMENT.id] ?? {
    id: GULLY_KNOCKOUT_TOURNAMENT.id,
    status: 'NOT_STARTED',
    currentRound: 1,
    winsInRun: 0,
    championshipsWon: 0,
  };
  const currentRoundDef =
    GULLY_KNOCKOUT_TOURNAMENT.rounds.find((r) => r.round === cupState.currentRound) ??
    GULLY_KNOCKOUT_TOURNAMENT.rounds[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Career Mode &amp; Tournaments
          </h1>
          <p className="text-sm text-slate-300">
            Progress from Gully Circuit to Premier &amp; National tiers using real match victories.
          </p>
        </div>

        <div className="rounded-xl bg-white/5 px-4 py-2.5 ring-1 ring-white/10 text-xs font-semibold text-slate-200">
          Rank: <strong className="text-emerald-300">{progression.title}</strong> · Lv.{' '}
          {progression.level}
        </div>
      </div>

      {/* Career Stage Progression Ladder */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {CAREER_STAGES.map((stage) => {
          const unlocked = career.unlockedStages.includes(stage.id);
          const isCurrent = career.currentStage === stage.id;
          const stats = career.stageStats[stage.id];
          const cleared = stats.wins >= stage.winsRequiredToAdvance;

          return (
            <div
              key={stage.id}
              className={`broadcast-card rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                isCurrent ? 'ring-2 ring-emerald-400 stadium-glow' : ''
              } ${!unlocked ? 'opacity-65' : ''}`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                    {stage.tierLabel}
                  </span>
                  {cleared ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      Qualified
                    </span>
                  ) : !unlocked ? (
                    <Lock className="h-4 w-4 text-slate-400" />
                  ) : null}
                </div>

                <h2 className="font-display text-xl font-bold text-white">{stage.name}</h2>
                <p className="text-xs text-slate-300 leading-relaxed">{stage.description}</p>

                <div className="grid grid-cols-3 gap-2 pt-1 text-center font-mono-num text-xs">
                  <div className="rounded-lg bg-white/5 p-2">
                    <div className="font-bold text-white">{stats.wins}</div>
                    <div className="text-[10px] text-slate-400">Wins</div>
                  </div>
                  <div className="rounded-lg bg-white/5 p-2">
                    <div className="font-bold text-white">{stats.matches}</div>
                    <div className="text-[10px] text-slate-400">Played</div>
                  </div>
                  <div className="rounded-lg bg-white/5 p-2">
                    <div className="font-bold text-emerald-300">{stats.runs}</div>
                    <div className="text-[10px] text-slate-400">Runs</div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] text-slate-400">
                  Advancement: <strong>{Math.min(stats.wins, stage.winsRequiredToAdvance)}/{stage.winsRequiredToAdvance}</strong> wins · Format: {stage.rules.ballsPerInnings}b/{stage.rules.wicketsPerInnings}w
                </div>
                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={() =>
                    onStartCareerMatch({
                      stageId: stage.id,
                      difficulty: stage.difficulty,
                      config: stage.rules,
                    })
                  }
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 py-3 font-display text-sm font-bold text-navy-950 hover:bg-emerald-300 disabled:opacity-40 transition"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {unlocked ? `Play ${stage.name}` : 'Locked'}
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Knockout Tournament Foundation + Playable Cup */}
      <section className="broadcast-card rounded-3xl p-6 space-y-5 gold-glow">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Trophy className="h-4 w-4" />
              Featured Tournament · {cupState.championshipsWon} Title
              {cupState.championshipsWon === 1 ? '' : 's'} Won
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              {GULLY_KNOCKOUT_TOURNAMENT.name}
            </h2>
            <p className="text-xs text-slate-300">
              {GULLY_KNOCKOUT_TOURNAMENT.subtitle} · Champion Prize: +{GULLY_KNOCKOUT_TOURNAMENT.championXp} XP &amp; +{GULLY_KNOCKOUT_TOURNAMENT.championCoins} Coins
            </p>
          </div>

          <div className="flex items-center gap-2">
            {cupState.status === 'ELIMINATED' || cupState.status === 'WON' ? (
              <button
                type="button"
                onClick={() => onRestartTournament(GULLY_KNOCKOUT_TOURNAMENT.id)}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 font-display text-sm font-bold text-navy-950 hover:bg-amber-300 transition"
              >
                <RotateCcw className="h-4 w-4" />
                {cupState.status === 'WON' ? 'Defend Trophy (New Cup)' : 'Retry Tournament'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onStartTournamentMatch({
                    tournamentId: GULLY_KNOCKOUT_TOURNAMENT.id,
                    difficulty: currentRoundDef.difficulty,
                    config: currentRoundDef.rules,
                  })
                }
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3 font-display text-sm font-bold text-navy-950 hover:bg-amber-300 transition"
              >
                <Play className="h-4 w-4 fill-current" />
                Play Round {cupState.currentRound} of 3
              </button>
            )}
          </div>
        </div>

        {/* Bracket Steps */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {GULLY_KNOCKOUT_TOURNAMENT.rounds.map((r) => {
            const completed =
              cupState.status === 'WON' || cupState.winsInRun >= r.round;
            const active =
              (cupState.status === 'NOT_STARTED' || cupState.status === 'IN_PROGRESS') &&
              cupState.currentRound === r.round;
            return (
              <div
                key={r.round}
                className={`rounded-2xl p-4 ring-1 ${
                  completed
                    ? 'bg-emerald-400/15 ring-emerald-400/50'
                    : active
                      ? 'bg-amber-400/15 ring-amber-400'
                      : 'bg-white/5 ring-white/10 opacity-65'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  <span>Round {r.round}</span>
                  <span>{completed ? 'WON' : active ? 'NEXT' : 'UPCOMING'}</span>
                </div>
                <div className="mt-1.5 text-sm font-bold text-white">{r.label}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {r.difficulty} AI · {r.rules.ballsPerInnings}b / {r.rules.wicketsPerInnings}w
                </div>
              </div>
            );
          })}
        </div>

        {cupState.status === 'ELIMINATED' && (
          <div className="rounded-xl bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-200 ring-1 ring-rose-400/35">
            Eliminated in Round {cupState.currentRound}. Click Retry Tournament to start a fresh bracket!
          </div>
        )}
        {cupState.status === 'WON' && (
          <div className="rounded-xl bg-emerald-400/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/40">
            Tournament Champion! Trophy &amp; rewards added to your profile.
          </div>
        )}
      </section>
    </div>
  );
};
