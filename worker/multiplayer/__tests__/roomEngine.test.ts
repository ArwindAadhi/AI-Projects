import { describe, expect, it } from 'vitest';
import {
  authenticateSeat,
  createAuthoritativeRoom,
  expireReconnectGrace,
  joinAuthoritativeRoom,
  requestRoomRematch,
  resolveCurrentRoomBall,
  sanitizeRoomState,
  setPlayerConnection,
  setPlayerReady,
  submitBallMove,
  submitTossCall,
  submitTossDecision,
  submitTossNumber,
} from '../roomEngine';

describe('Multiplayer Authoritative Room Engine', () => {
  function setupStartedRoom() {
    let room = createAuthoritativeRoom({
      roomCode: 'HCL123',
      hostName: 'Arwind',
      hostToken: 'host-tok',
      now: 1000,
    });
    const joined = joinAuthoritativeRoom(room, 'Friend', 'guest-tok', 1100);
    expect(joined.ok).toBe(true);
    if (!joined.ok) throw new Error('join failed');
    room = joined.room;
    room = setPlayerConnection(room, 'HOST', true, 1200);
    room = setPlayerConnection(room, 'GUEST', true, 1250);
    room = setPlayerReady(room, 'HOST', true, 1300).room;
    const readyRes = setPlayerReady(room, 'GUEST', true, 1350);
    expect(readyRes.matchStarted).toBe(true);
    return readyRes.room;
  }

  it('authenticates tokens, rejects full rooms, and keeps moves hidden until both lock', () => {
    let room = setupStartedRoom();
    expect(authenticateSeat(room, 'host-tok')).toBe('HOST');
    expect(authenticateSeat(room, 'guest-tok')).toBe('GUEST');
    expect(authenticateSeat(room, 'bad-tok')).toBeNull();

    const thirdJoin = joinAuthoritativeRoom(room, 'Third', 't3');
    expect(thirdJoin.ok).toBe(false);

    // Toss
    const callRes = submitTossCall(room, 'HOST', 'EVEN', 1400);
    expect(callRes.ok).toBe(true);
    if (!callRes.ok) return;
    room = callRes.room;

    // Host submits 2; Guest must NOT see Host's number yet
    const tHost = submitTossNumber(room, 'HOST', 2, 'req-t1', 1450);
    expect(tHost.ok && !tHost.resolved).toBe(true);
    if (!tHost.ok) return;
    room = tHost.room;

    const guestViewBefore = sanitizeRoomState(room, 'GUEST');
    expect(guestViewBefore.toss.hostSubmitted).toBe(true);
    expect(guestViewBefore.toss.hostNumber).toBeNull();

    // Guest submits 4 -> sum 6 (EVEN) -> HOST wins toss
    const tGuest = submitTossNumber(room, 'GUEST', 4, 'req-t2', 1500);
    expect(tGuest.ok && tGuest.resolved).toBe(true);
    if (!tGuest.ok) return;
    room = tGuest.room;
    expect(room.toss.winnerSeat).toBe('HOST');

    // Host chooses BAT
    const dec = submitTossDecision(room, 'HOST', 'BAT', 1550);
    expect(dec.ok).toBe(true);
    if (!dec.ok) return;
    room = dec.room;
    expect(room.lifecycle).toBe('LOCK_WINDOW');
    expect(room.currentBall).not.toBeNull();

    const ballId = room.currentBall!.ballId;

    // Reject disabled gesture 6 (default 1-5)
    const disabledAttempt = submitBallMove(room, 'HOST', ballId, 6, 'req-bad', 1600);
    expect(disabledAttempt.ok).toBe(false);

    // Reject late submission
    const lateAttempt = submitBallMove(
      room,
      'HOST',
      ballId,
      4,
      'req-late',
      room.currentBall!.lockDeadlineAt + 1000
    );
    expect(lateAttempt.ok).toBe(false);

    // Host locks 4
    const mHost = submitBallMove(room, 'HOST', ballId, 4, 'req-b1-h', 1650);
    expect(mHost.ok && mHost.resolvedBall === null).toBe(true);
    if (!mHost.ok) return;
    room = mHost.room;

    // Duplicate lock or duplicate requestId rejected
    expect(submitBallMove(room, 'HOST', ballId, 5, 'req-b1-h', 1700).ok).toBe(false);
    expect(submitBallMove(room, 'HOST', ballId, 5, 'req-b1-h2', 1700).ok).toBe(false);

    // Guest locks 2 -> ball resolves to 4 runs
    const mGuest = submitBallMove(room, 'GUEST', ballId, 2, 'req-b1-g', 1750);
    expect(mGuest.ok).toBe(true);
    if (!mGuest.ok) return;
    expect(mGuest.resolvedBall?.runsScored).toBe(4);
    expect(mGuest.room.innings[0].runs).toBe(4);
  });

  it('handles disconnect/reconnect grace and missed deadline policy', () => {
    let room = setupStartedRoom();
    const c = submitTossCall(room, 'HOST', 'ODD', 1400);
    if (!c.ok) throw new Error();
    room = c.room;
    const th = submitTossNumber(room, 'HOST', 1, 'th', 1410);
    if (!th.ok) throw new Error();
    room = th.room;
    const tg = submitTossNumber(room, 'GUEST', 2, 'tg', 1420);
    if (!tg.ok) throw new Error();
    room = tg.room;
    const dec = submitTossDecision(room, 'HOST', 'BAT', 1430);
    if (!dec.ok) throw new Error();
    room = dec.room;

    // Guest disconnects -> PAUSED_RECONNECT
    room = setPlayerConnection(room, 'GUEST', false, 1500);
    expect(room.status).toBe('PAUSED_RECONNECT');
    expect(room.reconnectGraceEndsAt).not.toBeNull();

    // Guest reconnects -> restored to IN_MATCH
    room = setPlayerConnection(room, 'GUEST', true, 2500);
    expect(room.status).toBe('IN_MATCH');
    expect(room.reconnectGraceEndsAt).toBeNull();

    // Batter (HOST) fails to lock by deadline -> dot ball consuming 1 legal ball
    const ballId = room.currentBall!.ballId;
    const gMove = submitBallMove(room, 'GUEST', ballId, 3, 'gm1', 2600);
    if (!gMove.ok) throw new Error();
    room = gMove.room;

    const expiredRes = resolveCurrentRoomBall(room, 8000);
    expect(expiredRes.resolution?.outcome).toBe('BATTER_MISSED_DOT');
    expect(expiredRes.room.innings[0].legalBallsBowled).toBe(1);

    // If disconnect expires -> connected player wins
    room = setPlayerConnection(expiredRes.room, 'GUEST', false, 9000);
    room = expireReconnectGrace(room, 40_000);
    expect(room.status).toBe('COMPLETED');
    expect(room.result?.winnerSeat).toBe('HOST');

    // Both vote rematch -> restarts at TOSS
    room = setPlayerConnection(room, 'GUEST', true, 41_000);
    const r1 = requestRoomRematch(room, 'HOST', 41_100);
    expect(r1.restarted).toBe(false);
    const r2 = requestRoomRematch(r1.room, 'GUEST', 41_200);
    expect(r2.restarted).toBe(true);
    expect(r2.room.lifecycle).toBe('TOSS');
  });
});
