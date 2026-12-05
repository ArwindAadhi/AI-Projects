import type {
  AIDecisionLog,
  BallOutcomeType,
  BallResolution,
  GestureNumber,
  MatchRulesConfig,
  ParticipantId,
} from '../types';
import { isGestureEnabled } from './gameRules';

export interface ResolveBallInput {
  ballId: string;
  sequenceNumber: number;
  currentLegalBalls: number;
  inningsNumber: number;
  isSuperOver: boolean;
  superOverRound: number;
  battingSide: ParticipantId;
  bowlingSide: ParticipantId;
  batterChoice: GestureNumber | null;
  bowlerChoice: GestureNumber | null;
  config: MatchRulesConfig;
  isChasing: boolean;
  runsNeededAfterThis?: number;
  timestamp?: number;
  aiDecisionLog?: AIDecisionLog;
  commentarySeed?: number;
}

const COMMENTARY_POOL = {
  WICKET: [
    'BOWLED! Dead-on match — stumps are shattered!',
    'OUT! The bowler read that mind completely!',
    'CAUGHT & BOWLED! Matched numbers send the batter walking!',
    'TIMBER! Clean match and a huge breakthrough!',
  ],
  ZERO_WICKET: [
    'BOTH SHOWED ZERO! Unbelievable — batter is OUT!',
    'DOUBLE ZERO! Right through the gate — WICKET!',
  ],
  SIX: [
    'SIX! Massive strike soaring over long-on!',
    'MAXIMUM! Cleanly into the top tier!',
    'HUGE SIX! That sounded sweet right off the middle!',
  ],
  FOUR: [
    "That's a FOUR! Pierces the gap like a bullet!",
    'CRACKING FOUR! Races away to the boundary rope!',
    'FOUR RUNS! Pure timing and placement!',
  ],
  FIVE: [
    'FIVE! Quick running and overthrows bring five!',
    'BIG FIVE! Maximum hustle on the pitch!',
  ],
  RUNS_1_3: [
    'Beautiful shot! Solid rotation of strike.',
    'Smart cricket — tucked away cleanly for runs.',
    'Crisp placement! Keeps the scoreboard ticking.',
    'Well played! Finds the gap without taking a risk.',
  ],
  DOT: [
    'Dot ball! Tight defense with zero.',
    'Safe play — defended cleanly, no run.',
  ],
  BATTER_MISSED: [
    'Swing and a miss! Batter failed to lock in time — dot ball.',
    'No gesture locked by batter! Consumes a legal ball, no runs.',
  ],
  BOWLER_MISSED: [
    'No-ball / bowler miss! Replayed ball — no legal ball consumed.',
    'Bowler failed to lock in time! Ball forfeited and replayed.',
  ],
  BOTH_MISSED: [
    'Dead ball! Neither side locked in time — ball is void.',
    'Void delivery! Both missed the lock window; replay the ball.',
  ],
  CHASE_WIN: [
    'GREAT CHASE! Wins it in style!',
    'VICTORY SEALED! The target is smashed!',
  ],
};

function pickCommentary(
  list: string[],
  seed: number
): string {
  const idx = Math.abs(seed) % list.length;
  return list[idx];
}

/**
 * Pure deterministic ball resolution implementing GDD Section 4.1 & 4.3.
 */
export function resolveBall(input: ResolveBallInput): BallResolution {
  const {
    ballId,
    sequenceNumber,
    currentLegalBalls,
    inningsNumber,
    isSuperOver,
    superOverRound,
    battingSide,
    bowlingSide,
    batterChoice,
    bowlerChoice,
    config,
    isChasing,
    runsNeededAfterThis,
    timestamp = Date.now(),
    aiDecisionLog,
    commentarySeed = sequenceNumber,
  } = input;

  const validBatter = isGestureEnabled(batterChoice, config) ? batterChoice : null;
  const validBowler = isGestureEnabled(bowlerChoice, config) ? bowlerChoice : null;

  let outcome: BallOutcomeType;
  let runsScored = 0;
  let isWicket = false;
  let consumesLegalBall = true;
  let commentary: string;

  // Missed or invalid gesture policy (GDD Section 4.3)
  if (validBatter === null && validBowler === null) {
    outcome = 'VOID_BOTH_MISSED';
    runsScored = 0;
    isWicket = false;
    consumesLegalBall = false;
    commentary = pickCommentary(COMMENTARY_POOL.BOTH_MISSED, commentarySeed);
  } else if (validBatter === null) {
    outcome = 'BATTER_MISSED_DOT';
    runsScored = 0;
    isWicket = false;
    consumesLegalBall = true;
    commentary = pickCommentary(COMMENTARY_POOL.BATTER_MISSED, commentarySeed);
  } else if (validBowler === null) {
    outcome = 'BOWLER_FORFEIT_REPLAY';
    runsScored = 0;
    isWicket = false;
    consumesLegalBall = false;
    commentary = pickCommentary(COMMENTARY_POOL.BOWLER_MISSED, commentarySeed);
  } else if (validBatter === validBowler) {
    // Matching numbers -> batter is out, 0 runs added
    outcome = 'WICKET';
    runsScored = 0;
    isWicket = true;
    consumesLegalBall = true;
    commentary =
      validBatter === 0
        ? pickCommentary(COMMENTARY_POOL.ZERO_WICKET, commentarySeed)
        : pickCommentary(COMMENTARY_POOL.WICKET, commentarySeed);
  } else if (validBatter === 0) {
    // 0 enabled, batter shows 0 and numbers differ -> dot ball, 0 runs
    outcome = 'DOT';
    runsScored = 0;
    isWicket = false;
    consumesLegalBall = true;
    commentary = pickCommentary(COMMENTARY_POOL.DOT, commentarySeed);
  } else {
    // Batter number differs from bowler number -> batter scores batterChoice
    outcome = 'RUNS';
    runsScored = validBatter;
    isWicket = false;
    consumesLegalBall = true;

    if (isChasing && typeof runsNeededAfterThis === 'number' && runsScored >= runsNeededAfterThis) {
      commentary = pickCommentary(COMMENTARY_POOL.CHASE_WIN, commentarySeed);
    } else if (runsScored === 6) {
      commentary = pickCommentary(COMMENTARY_POOL.SIX, commentarySeed);
    } else if (runsScored === 5) {
      commentary = pickCommentary(COMMENTARY_POOL.FIVE, commentarySeed);
    } else if (runsScored === 4) {
      commentary = pickCommentary(COMMENTARY_POOL.FOUR, commentarySeed);
    } else {
      commentary = pickCommentary(COMMENTARY_POOL.RUNS_1_3, commentarySeed);
    }
  }

  return {
    ballId,
    sequenceNumber,
    legalBallNumber: consumesLegalBall ? currentLegalBalls + 1 : null,
    inningsNumber,
    isSuperOver,
    superOverRound,
    battingSide,
    bowlingSide,
    batterChoice: validBatter,
    bowlerChoice: validBowler,
    outcome,
    runsScored,
    isWicket,
    consumesLegalBall,
    commentary,
    timestamp,
    aiDecisionLog,
  };
}
