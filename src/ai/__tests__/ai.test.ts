import { describe, expect, it } from 'vitest';
import { DEFAULT_MATCH_RULES, isGestureEnabled } from '../../engine/gameRules';
import { createInnings, applyBallToInnings } from '../../engine/innings';
import { resolveBall } from '../../engine/scoring';
import { chooseAINumber, chooseAITossDecision, chooseAITossNumber } from '../opponent';

describe('Computer Opponent AI', () => {
  it('only picks enabled gestures across all difficulties', () => {
    const cfg = DEFAULT_MATCH_RULES;
    const innings = createInnings({
      inningsNumber: 1,
      battingSide: 'PLAYER',
      bowlingSide: 'AI',
      config: cfg,
      target: null,
    });

    for (const difficulty of ['EASY', 'MEDIUM', 'HARD'] as const) {
      for (let i = 0; i < 30; i += 1) {
        const decision = chooseAINumber({
          difficulty,
          aiRole: 'BOWL',
          config: cfg,
          currentInnings: innings,
          allInnings: [innings],
          seed: 1000 + i,
        });
        expect(isGestureEnabled(decision.chosenNumber, cfg)).toBe(true);
        expect(decision.difficulty).toBe(difficulty);
      }
    }
  });

  it('supports 0 and 6 when enabled and is reproducible for a given seed', () => {
    const cfg = { ...DEFAULT_MATCH_RULES, enableZero: true, enableSix: true };
    let innings = createInnings({
      inningsNumber: 1,
      battingSide: 'PLAYER',
      bowlingSide: 'AI',
      config: cfg,
      target: null,
    });
    const b1 = resolveBall({
      ballId: 'b1',
      sequenceNumber: 1,
      currentLegalBalls: 0,
      inningsNumber: 1,
      isSuperOver: false,
      superOverRound: 0,
      battingSide: 'PLAYER',
      bowlingSide: 'AI',
      batterChoice: 6,
      bowlerChoice: 2,
      config: cfg,
      isChasing: false,
    });
    innings = applyBallToInnings(innings, b1);

    const d1 = chooseAINumber({
      difficulty: 'HARD',
      aiRole: 'BOWL',
      config: cfg,
      currentInnings: innings,
      allInnings: [innings],
      seed: 424242,
      now: 123456,
    });
    const d2 = chooseAINumber({
      difficulty: 'HARD',
      aiRole: 'BOWL',
      config: cfg,
      currentInnings: innings,
      allInnings: [innings],
      seed: 424242,
      now: 123456,
    });
    expect(d1).toEqual(d2);
    expect(d1.reason).toBe('hard_post_boundary_sequence');
  });

  it('picks valid toss numbers and roles', () => {
    const num = chooseAITossNumber(DEFAULT_MATCH_RULES, 99);
    expect(isGestureEnabled(num, DEFAULT_MATCH_RULES)).toBe(true);
    const role = chooseAITossDecision('HARD', 99);
    expect(['BAT', 'BOWL']).toContain(role);
  });
});
