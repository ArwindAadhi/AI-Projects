import type {
  CricketRole,
  GestureNumber,
  MatchRulesConfig,
  ParticipantId,
  TossCall,
  TossState,
} from '../types';
import { isGestureEnabled } from './gameRules';

export function createInitialTossState(caller: ParticipantId = 'PLAYER'): TossState {
  return {
    caller,
    call: null,
    playerNumber: null,
    aiNumber: null,
    sum: null,
    winner: null,
    winnerChoice: null,
    attempts: 0,
  };
}

/**
 * Resolves the toss given caller's odd/even call and both players' numbers.
 * GDD Section 4.2: Both submit a toss number from the active enabled gesture set;
 * sum parity determines the winner.
 */
export function resolveToss(
  toss: TossState,
  call: TossCall,
  playerNumber: GestureNumber,
  aiNumber: GestureNumber,
  config: MatchRulesConfig
): TossState {
  if (!isGestureEnabled(playerNumber, config)) {
    throw new Error(`Invalid player toss number ${playerNumber} for current config`);
  }
  if (!isGestureEnabled(aiNumber, config)) {
    throw new Error(`Invalid AI toss number ${aiNumber} for current config`);
  }

  const sum = playerNumber + aiNumber;
  const parity: TossCall = sum % 2 === 0 ? 'EVEN' : 'ODD';
  const callerWon = parity === call;
  const winner: ParticipantId = callerWon
    ? toss.caller
    : toss.caller === 'PLAYER'
      ? 'AI'
      : 'PLAYER';

  return {
    ...toss,
    call,
    playerNumber,
    aiNumber,
    sum,
    winner,
    attempts: toss.attempts + 1,
  };
}

/**
 * Sets the toss winner's choice (BAT or BOWL) and returns who bats first.
 */
export function applyTossDecision(
  toss: TossState,
  choice: CricketRole
): { toss: TossState; firstBatter: ParticipantId; firstBowler: ParticipantId } {
  if (!toss.winner) {
    throw new Error('Cannot apply toss decision before toss is resolved');
  }

  const updatedToss: TossState = {
    ...toss,
    winnerChoice: choice,
  };

  const otherSide: ParticipantId = toss.winner === 'PLAYER' ? 'AI' : 'PLAYER';
  const firstBatter = choice === 'BAT' ? toss.winner : otherSide;
  const firstBowler = choice === 'BAT' ? otherSide : toss.winner;

  return {
    toss: updatedToss,
    firstBatter,
    firstBowler,
  };
}
