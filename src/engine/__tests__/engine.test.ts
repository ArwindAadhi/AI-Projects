import { describe, expect, it } from 'vitest';
import { DEFAULT_MATCH_RULES, getActiveGestureSet, isGestureEnabled } from '../gameRules';
import { resolveBall } from '../scoring';
import {
  advanceAfterBallResult,
  beginNextInningsFromBreak,
  chooseTossRole,
  createMatch,
  lockPlayerGestureAndResolve,
  startBall,
  startTossPhase,
  submitTossNumbers,
} from '../matchState';

describe('Game Rules & Active Gesture Set', () => {
  it('defaults to 1-5, 6 balls, 1 wicket', () => {
    expect(getActiveGestureSet(DEFAULT_MATCH_RULES)).toEqual([1, 2, 3, 4, 5]);
    expect(DEFAULT_MATCH_RULES.ballsPerInnings).toBe(6);
    expect(DEFAULT_MATCH_RULES.wicketsPerInnings).toBe(1);
    expect(isGestureEnabled(0, DEFAULT_MATCH_RULES)).toBe(false);
    expect(isGestureEnabled(6, DEFAULT_MATCH_RULES)).toBe(false);
  });

  it('enables 0 and 6 when configured', () => {
    const cfg = { ...DEFAULT_MATCH_RULES, enableZero: true, enableSix: true };
    expect(getActiveGestureSet(cfg)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(isGestureEnabled(0, cfg)).toBe(true);
    expect(isGestureEnabled(6, cfg)).toBe(true);
  });
});

describe('Ball Scoring & Missed Gestures', () => {
  const baseInput = {
    ballId: 'b1',
    sequenceNumber: 1,
    currentLegalBalls: 0,
    inningsNumber: 1,
    isSuperOver: false,
    superOverRound: 0,
    battingSide: 'PLAYER' as const,
    bowlingSide: 'AI' as const,
    config: DEFAULT_MATCH_RULES,
    isChasing: false,
  };

  it('awards batter runs when numbers differ', () => {
    const res = resolveBall({ ...baseInput, batterChoice: 4, bowlerChoice: 2 });
    expect(res.outcome).toBe('RUNS');
    expect(res.runsScored).toBe(4);
    expect(res.isWicket).toBe(false);
    expect(res.consumesLegalBall).toBe(true);
    expect(res.legalBallNumber).toBe(1);
  });

  it('awards wicket when numbers match', () => {
    const res = resolveBall({ ...baseInput, batterChoice: 3, bowlerChoice: 3 });
    expect(res.outcome).toBe('WICKET');
    expect(res.runsScored).toBe(0);
    expect(res.isWicket).toBe(true);
    expect(res.consumesLegalBall).toBe(true);
  });

  it('handles 0 enabled: 0 vs non-zero is dot ball; 0 vs 0 is wicket', () => {
    const cfgZero = { ...DEFAULT_MATCH_RULES, enableZero: true };
    const dot = resolveBall({ ...baseInput, config: cfgZero, batterChoice: 0, bowlerChoice: 4 });
    expect(dot.outcome).toBe('DOT');
    expect(dot.runsScored).toBe(0);
    expect(dot.isWicket).toBe(false);
    expect(dot.consumesLegalBall).toBe(true);

    const out = resolveBall({ ...baseInput, config: cfgZero, batterChoice: 0, bowlerChoice: 0 });
    expect(out.outcome).toBe('WICKET');
    expect(out.isWicket).toBe(true);
  });

  it('handles 6 enabled', () => {
    const cfgSix = { ...DEFAULT_MATCH_RULES, enableSix: true };
    const six = resolveBall({ ...baseInput, config: cfgSix, batterChoice: 6, bowlerChoice: 2 });
    expect(six.outcome).toBe('RUNS');
    expect(six.runsScored).toBe(6);
  });

  it('rejects disabled gestures (0 or 6 when disabled)', () => {
    const res = resolveBall({ ...baseInput, batterChoice: 6, bowlerChoice: 2 });
    expect(res.outcome).toBe('BATTER_MISSED_DOT');
    expect(res.runsScored).toBe(0);
    expect(res.consumesLegalBall).toBe(true);
  });

  it('applies Section 4.3 missed gesture rules accurately', () => {
    const batterMiss = resolveBall({ ...baseInput, batterChoice: null, bowlerChoice: 3 });
    expect(batterMiss.outcome).toBe('BATTER_MISSED_DOT');
    expect(batterMiss.isWicket).toBe(false);
    expect(batterMiss.consumesLegalBall).toBe(true);

    const bowlerMiss = resolveBall({ ...baseInput, batterChoice: 4, bowlerChoice: null });
    expect(bowlerMiss.outcome).toBe('BOWLER_FORFEIT_REPLAY');
    expect(bowlerMiss.runsScored).toBe(0);
    expect(bowlerMiss.isWicket).toBe(false);
    expect(bowlerMiss.consumesLegalBall).toBe(false);
    expect(bowlerMiss.legalBallNumber).toBeNull();

    const bothMiss = resolveBall({ ...baseInput, batterChoice: null, bowlerChoice: null });
    expect(bothMiss.outcome).toBe('VOID_BOTH_MISSED');
    expect(bothMiss.runsScored).toBe(0);
    expect(bothMiss.consumesLegalBall).toBe(false);
  });
});

describe('Match Lifecycle, Toss, Chase & Super Over', () => {
  it('resolves toss parity and lets winner pick bat or bowl', () => {
    let m = createMatch({ difficulty: 'EASY' });
    m = startTossPhase(m);
    m = submitTossNumbers(m, 'EVEN', 2, 4); // sum = 6 -> EVEN -> PLAYER wins
    expect(m.toss.winner).toBe('PLAYER');

    m = chooseTossRole(m, 'BAT');
    expect(m.lifecycle).toBe('INNINGS_SETUP');
    expect(m.innings[0].battingSide).toBe('PLAYER');
    expect(m.innings[0].bowlingSide).toBe('AI');
  });

  it('ends chase immediately when target is exceeded', () => {
    let m = createMatch({ difficulty: 'EASY' });
    m = startTossPhase(m);
    m = submitTossNumbers(m, 'ODD', 1, 2); // 3 -> ODD -> PLAYER wins
    m = chooseTossRole(m, 'BAT');

    // Innings 1: Player scores 5, then gets out on ball 2
    m = startBall(m, 2, undefined, 'b1');
    m = lockPlayerGestureAndResolve(m, 'b1', 5);
    expect(m.innings[0].runs).toBe(5);
    expect(m.innings[0].isComplete).toBe(false);

    m = startBall(m, 3, undefined, 'b2');
    m = lockPlayerGestureAndResolve(m, 'b2', 3); // Wicket -> all out (1 wicket)
    expect(m.innings[0].isComplete).toBe(true);
    expect(m.innings[0].completionReason).toBe('ALL_OUT');

    m = advanceAfterBallResult(m);
    expect(m.lifecycle).toBe('INNINGS_BREAK');
    expect(m.innings[1].target).toBe(6);
    expect(m.innings[1].battingSide).toBe('AI');

    m = beginNextInningsFromBreak(m);
    // Ball 1 of chase: AI bats 4, player bowls 1 -> AI 4
    m = startBall(m, 4, undefined, 'b3');
    m = lockPlayerGestureAndResolve(m, 'b3', 1);
    expect(m.innings[1].isComplete).toBe(false);

    // Ball 2 of chase: AI bats 3, player bowls 2 -> AI 7 >= target 6 -> immediate chase win!
    m = startBall(m, 3, undefined, 'b4');
    m = lockPlayerGestureAndResolve(m, 'b4', 2);
    expect(m.innings[1].isComplete).toBe(true);
    expect(m.innings[1].completionReason).toBe('TARGET_CHASED');

    m = advanceAfterBallResult(m);
    expect(m.lifecycle).toBe('MATCH_COMPLETE');
    expect(m.result?.winner).toBe('AI');
    expect(m.result?.reason).toBe('CHASE_SUCCESS');
  });

  it('triggers Super Over on tie and declares draw after maxSuperOvers', () => {
    let m = createMatch({
      difficulty: 'EASY',
      config: { ballsPerInnings: 6, wicketsPerInnings: 1, maxSuperOvers: 1 },
    });
    m = startTossPhase(m);
    m = submitTossNumbers(m, 'EVEN', 2, 2);
    m = chooseTossRole(m, 'BAT');

    // Innings 1: Player scores 4 then out
    m = startBall(m, 1, undefined, 'r1');
    m = lockPlayerGestureAndResolve(m, 'r1', 4);
    m = startBall(m, 2, undefined, 'r2');
    m = lockPlayerGestureAndResolve(m, 'r2', 2);
    m = advanceAfterBallResult(m);
    m = beginNextInningsFromBreak(m);

    // Innings 2: AI scores 4 then out -> Tied 4-4!
    m = startBall(m, 4, undefined, 'r3');
    m = lockPlayerGestureAndResolve(m, 'r3', 1);
    m = startBall(m, 2, undefined, 'r4');
    m = lockPlayerGestureAndResolve(m, 'r4', 2);
    m = advanceAfterBallResult(m);

    expect(m.lifecycle).toBe('INNINGS_BREAK');
    expect(m.superOverRound).toBe(1);
    expect(m.innings[2].isSuperOver).toBe(true);

    // Super Over Innings 1 (AI bats first): 3 then out
    m = beginNextInningsFromBreak(m);
    m = startBall(m, 3, undefined, 's1');
    m = lockPlayerGestureAndResolve(m, 's1', 1);
    m = startBall(m, 2, undefined, 's2');
    m = lockPlayerGestureAndResolve(m, 's2', 2);
    m = advanceAfterBallResult(m);
    m = beginNextInningsFromBreak(m);

    // Super Over Innings 2 (Player bats): 3 then out -> Still tied, maxSuperOvers=1 -> Draw!
    m = startBall(m, 1, undefined, 's3');
    m = lockPlayerGestureAndResolve(m, 's3', 3);
    m = startBall(m, 2, undefined, 's4');
    m = lockPlayerGestureAndResolve(m, 's4', 2);
    m = advanceAfterBallResult(m);

    expect(m.lifecycle).toBe('MATCH_COMPLETE');
    expect(m.result?.winner).toBe('DRAW');
    expect(m.result?.superOverPlayed).toBe(true);
  });

  it('rejects duplicate ballId lock attempts', () => {
    let m = createMatch({ difficulty: 'EASY' });
    m = startTossPhase(m);
    m = submitTossNumbers(m, 'EVEN', 2, 2);
    m = chooseTossRole(m, 'BAT');
    m = startBall(m, 2, undefined, 'unique-ball-1');
    m = lockPlayerGestureAndResolve(m, 'unique-ball-1', 4);

    expect(() => lockPlayerGestureAndResolve(m, 'unique-ball-1', 5)).toThrow();
  });
});
