import type { InningsState, MatchRulesConfig, ParticipantId } from '../types';
import { createInnings } from './innings';

export interface SuperOverEvaluation {
  isTied: boolean;
  canPlayAnotherSuperOver: boolean;
  winner: ParticipantId | 'DRAW' | null;
}

/**
 * Evaluates whether the two completed innings (regular or current Super Over round)
 * ended in a tie, whether another Super Over should start, or if max rounds reached -> Draw.
 */
export function evaluateCompletedPair(
  firstInnings: InningsState,
  secondInnings: InningsState,
  currentSuperOverRound: number,
  config: MatchRulesConfig
): SuperOverEvaluation {
  if (secondInnings.runs > firstInnings.runs) {
    return {
      isTied: false,
      canPlayAnotherSuperOver: false,
      winner: secondInnings.battingSide,
    };
  }

  if (secondInnings.runs < firstInnings.runs) {
    return {
      isTied: false,
      canPlayAnotherSuperOver: false,
      winner: firstInnings.battingSide,
    };
  }

  // Tied!
  const nextRound = currentSuperOverRound + 1;
  if (nextRound <= config.maxSuperOvers) {
    return {
      isTied: true,
      canPlayAnotherSuperOver: true,
      winner: null,
    };
  }

  return {
    isTied: true,
    canPlayAnotherSuperOver: false,
    winner: 'DRAW',
  };
}

/**
 * Creates the first innings of a Super Over round.
 * By standard cricket rules, the team that batted second in the previous round bats first in the Super Over.
 */
export function createSuperOverFirstInnings(
  previousSecondBatter: ParticipantId,
  superOverRound: number,
  config: MatchRulesConfig
): InningsState {
  const bowlingSide: ParticipantId = previousSecondBatter === 'PLAYER' ? 'AI' : 'PLAYER';
  return createInnings({
    inningsNumber: 1,
    battingSide: previousSecondBatter,
    bowlingSide,
    config,
    target: null,
    isSuperOver: true,
    superOverRound,
  });
}
