import { describe, expect, it } from 'vitest';
import type { MatchResultSummary } from '../../types';
import {
  claimDailyChallengeReward,
  generateDailyChallenges,
  updateDailyChallengesFromMatch,
} from '../../challenges/dailyChallenges';
import {
  awardMatchProgression,
  createDefaultProgression,
  unlockHandStyle,
} from '../progression';
import {
  GULLY_KNOCKOUT_TOURNAMENT,
  applyCareerMatchResult,
  applyTournamentMatchResult,
  createDefaultCareerState,
  restartTournament,
} from '../careerData';

function makeResult(overrides: Partial<MatchResultSummary> = {}): MatchResultSummary {
  return {
    winner: 'PLAYER',
    marginText: 'You won by 5 runs',
    reason: 'DEFENDED_TARGET',
    playerRuns: 22,
    playerWickets: 0,
    playerBalls: 6,
    aiRuns: 17,
    aiWickets: 2,
    aiBalls: 6,
    playerFours: 2,
    playerSixes: 2,
    superOverPlayed: false,
    superOverRounds: 0,
    durationMs: 20_000,
    ...overrides,
  };
}

describe('Phase 4: Daily Challenges, Progression, Career & Tournaments', () => {
  it('updates daily challenges from real matches and prevents duplicate reward claims', () => {
    const today = '2026-12-05';
    let challenges = generateDailyChallenges(today);
    // Force a deterministic item we know is in catalogue
    challenges = {
      dateKey: today,
      items: [
        { id: 'SCORE_20_MATCH', progress: 0, target: 20, completed: false, claimed: false },
        { id: 'HIT_3_BOUNDARIES', progress: 0, target: 3, completed: false, claimed: false },
        { id: 'UNBEATEN_WIN', progress: 0, target: 1, completed: false, claimed: false },
      ],
    };

    const res = makeResult();
    challenges = updateDailyChallengesFromMatch(challenges, res, new Date('2026-12-05T12:00:00Z').getTime());
    expect(challenges.items.every((i) => i.completed)).toBe(true);

    let prog = createDefaultProgression();
    const c1 = claimDailyChallengeReward({
      challenges,
      progression: prog,
      challengeId: 'SCORE_20_MATCH',
    });
    expect(c1.claimed).toBe(true);
    expect(c1.progression.coins).toBe(40);
    expect(c1.progression.xp).toBe(75);

    // Duplicate claim rejected
    const c2 = claimDailyChallengeReward({
      challenges: c1.challenges,
      progression: c1.progression,
      challengeId: 'SCORE_20_MATCH',
    });
    expect(c2.claimed).toBe(false);
    expect(c2.progression.coins).toBe(40);
  });

  it('awards XP/coins/badges and enforces hand style unlock requirements', () => {
    let prog = createDefaultProgression();
    prog = awardMatchProgression(prog, makeResult({ superOverPlayed: true }), 'm-1');
    // Duplicate matchId rejected
    const dup = awardMatchProgression(prog, makeResult(), 'm-1');
    expect(dup.xp).toBe(prog.xp);

    expect(prog.badges).toContain('FIRST_WIN');
    expect(prog.badges).toContain('BOUNDARY_KING');
    expect(prog.badges).toContain('SUPER_OVER_HERO');

    // Add second match so level >= 2 and coins >= 60
    prog = awardMatchProgression(prog, makeResult({ playerRuns: 40 }), 'm-2');
    expect(prog.level).toBeGreaterThanOrEqual(2);
    expect(prog.coins).toBeGreaterThanOrEqual(60);

    const unlocked = unlockHandStyle(prog, 'GOLD_PRO');
    expect(unlocked.ok).toBe(true);
    expect(unlocked.progression.unlockedHandStyles).toContain('GOLD_PRO');
  });

  it('advances Career stages and Gully Knockout Tournament bracket', () => {
    let career = createDefaultCareerState();
    let prog = createDefaultProgression();

    // 2 wins in GULLY unlock CLUB
    ({ career, progression: prog } = applyCareerMatchResult({
      career,
      progression: prog,
      stageId: 'GULLY',
      result: makeResult(),
    }));
    expect(career.unlockedStages).not.toContain('CLUB');

    ({ career, progression: prog } = applyCareerMatchResult({
      career,
      progression: prog,
      stageId: 'GULLY',
      result: makeResult(),
    }));
    expect(career.unlockedStages).toContain('CLUB');
    expect(career.currentStage).toBe('CLUB');
    expect(prog.badges).toContain('CLUB_PROMOTION');

    // Tournament 3-round run
    career = restartTournament(career, GULLY_KNOCKOUT_TOURNAMENT.id);
    ({ career, progression: prog } = applyTournamentMatchResult({
      career,
      progression: prog,
      tournamentId: GULLY_KNOCKOUT_TOURNAMENT.id,
      result: makeResult(),
      matchId: 't-1',
    }));
    expect(career.tournaments[GULLY_KNOCKOUT_TOURNAMENT.id].currentRound).toBe(2);

    ({ career, progression: prog } = applyTournamentMatchResult({
      career,
      progression: prog,
      tournamentId: GULLY_KNOCKOUT_TOURNAMENT.id,
      result: makeResult(),
      matchId: 't-2',
    }));
    expect(career.tournaments[GULLY_KNOCKOUT_TOURNAMENT.id].currentRound).toBe(3);

    ({ career, progression: prog } = applyTournamentMatchResult({
      career,
      progression: prog,
      tournamentId: GULLY_KNOCKOUT_TOURNAMENT.id,
      result: makeResult(),
      matchId: 't-3',
    }));
    expect(career.tournaments[GULLY_KNOCKOUT_TOURNAMENT.id].status).toBe('WON');
    expect(career.tournaments[GULLY_KNOCKOUT_TOURNAMENT.id].championshipsWon).toBe(1);
    expect(prog.badges).toContain('CUP_CHAMPION');
  });
});
