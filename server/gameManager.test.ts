import assert from 'node:assert/strict';
import test from 'node:test';
import { GameManager, normalizeRoomCode } from './gameManager';
import { SoundCue } from '../shared/types';

function createTestHarness(revealSuspenseMs = 0) {
  const cues: SoundCue[] = [];
  const gm = new GameManager(
    {
      onRoomUpdate: () => {},
      onSoundCue: (_code, cue) => {
        cues.push(cue);
      },
    },
    { revealSuspenseMs }
  );
  return { gm, cues };
}

test('5-player 2-act climax: Challenger MISS locks score first -> then Balancer 50/50 verdict updates Balancer score', () => {
  const { gm, cues } = createTestHarness(0);
  const created = gm.createRoom('host-gm', 'GM', 'monitor', { cycles: 1, balancerPoints: 3 }, 'TEST');
  const code = created.roomCode;

  const p1 = gm.joinRoom('s1', code, 'アリス');
  const p2 = gm.joinRoom('s2', code, 'ボブ');
  const p3 = gm.joinRoom('s3', code, 'チャーリー');
  const p4 = gm.joinRoom('s4', code, 'デイブ');
  const p5 = gm.joinRoom('s5', code, 'エヴァ');
  assert.ok(p1.ok && p2.ok && p3.ok && p4.ok && p5.ok);

  assert.equal(gm.startGame('host-gm', code).ok, true);
  assert.equal(gm.proceedFromIntro('s1', code).ok, true);
  assert.equal(gm.submitChallengerChoice('s1', code, '好きな色', '黒').ok, true);
  assert.equal(gm.submitBalancerChoice('s2', code, '青').ok, true);
  assert.equal(gm.submitChallengerChoice('s1', code, '休みができたら？', '旅行').ok, true);
  assert.equal(gm.submitBalancerChoice('s2', code, '爆睡').ok, true);

  // Responder 3 picks B first, then corrects to A before lock
  assert.equal(gm.submitAnswer('s3', code, 'B').ok, true);
  assert.equal(gm.submitAnswer('s3', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s4', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s5', code, 'B').ok, true);

  // Theme 2: A, B, B => Total 3A / 3B!
  assert.equal(gm.submitAnswer('s3', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s4', code, 'B').ok, true);
  assert.equal(gm.submitAnswer('s5', code, 'B').ok, true);

  const c1 = `t1:${p3.playerId}`; // A
  const c2 = `t1:${p5.playerId}`; // B
  const c3 = `t2:${p4.playerId}`; // B (challenger guesses A -> MISS!)

  assert.equal(gm.declareAndFlipCard('s1', code, c1, 'A').ok, true);
  assert.equal(gm.declareAndFlipCard('s1', code, c2, 'B').ok, true);
  assert.equal(gm.declareAndFlipCard('s1', code, c3, 'A').ok, true);

  // ACT 1: CHALLENGER_VERDICT! Challenger's +2 score is ALREADY applied, Balancer is STILL 0!
  let st = gm.getPublicState(code)!;
  assert.equal(st.phase, 'CHALLENGER_VERDICT');
  assert.equal(st.round!.challengerVerdict?.outcome, 'MISS');
  assert.equal(st.round!.challengerVerdict?.scoreBefore, 0);
  assert.equal(st.round!.challengerVerdict?.scoreAfter, 2);
  assert.equal(st.players.find((p) => p.name === 'アリス')!.score, 2);
  assert.equal(st.players.find((p) => p.name === 'ボブ')!.score, 0);
  assert.equal(st.round!.balancerVerdict, null);

  // ACT 2: Reveal remaining cards -> Balancer 50/50 verdict!
  assert.equal(gm.revealAllRemainingCards('s1', code).ok, true);
  const st2 = gm.getPublicState(code)!;
  assert.equal(st2.phase, 'ROUND_RESULT');
  assert.equal(st2.round!.balancerVerdict?.success, true);
  assert.equal(st2.round!.balancerVerdict?.scoreBefore, 0);
  assert.equal(st2.round!.balancerVerdict?.scoreAfter, 3);
  assert.equal(st2.players.find((p) => p.name === 'ボブ')!.score, 3);
  assert.ok(cues.includes('scale_balanced'));
});

test('Perfect sweep pauses on CHALLENGER_VERDICT (PERFECT!) before Balancer verdict, and overweight penalties apply in Act 2', () => {
  const { gm, cues } = createTestHarness(0);
  const created = gm.createRoom('s1', 'P1', 'player', { cycles: 1, balancerPoints: 3 }, 'OVER');
  const code = created.roomCode;
  const j2 = gm.joinRoom('s2', code, 'P2');
  const j3 = gm.joinRoom('s3', code, 'P3');
  assert.ok(j2.ok && j3.ok);

  assert.equal(gm.startGame('s1', code).ok, true);

  // Round 1: All-A (2A / 0B), P1 gets PERFECT SWEEP!
  assert.equal(gm.proceedFromIntro('s1', code).ok, true);
  assert.equal(gm.submitChallengerChoice('s1', code, 'T1', '超人気A').ok, true);
  assert.equal(gm.submitBalancerChoice('s2', code, '微妙B').ok, true);
  assert.equal(gm.submitChallengerChoice('s1', code, 'T2', '超人気A2').ok, true);
  assert.equal(gm.submitBalancerChoice('s2', code, '微妙B2').ok, true);
  assert.equal(gm.submitAnswer('s3', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s3', code, 'A').ok, true);

  assert.equal(gm.declareAndFlipCard('s1', code, `t1:${j3.playerId}`, 'A').ok, true);
  assert.equal(gm.declareAndFlipCard('s1', code, `t2:${j3.playerId}`, 'A').ok, true);

  // ACT 1: Pauses on CHALLENGER_VERDICT with outcome PERFECT and +2 score!
  let st = gm.getPublicState(code)!;
  assert.equal(st.phase, 'CHALLENGER_VERDICT');
  assert.equal(st.round!.challengerVerdict?.outcome, 'PERFECT');
  assert.equal(st.round!.challengerVerdict?.scoreAfter, 2);
  assert.equal(st.players.find((p) => p.name === 'P1')!.score, 2);
  assert.ok(cues.includes('challenger_perfect'));

  // ACT 2: Proceed to Balancer verdict -> All-A overweight penalty docks P1 -1 (2 -> 1)!
  assert.equal(gm.revealAllRemainingCards('s1', code).ok, true);
  st = gm.getPublicState(code)!;
  assert.equal(st.phase, 'ROUND_RESULT');
  assert.equal(st.round!.overweightPenaltyTarget, 'CHALLENGER');
  assert.equal(st.round!.balancerVerdict?.challengerPenaltyDelta, -1);
  assert.equal(st.players.find((p) => p.name === 'P1')!.score, 1);
  assert.ok(cues.includes('overweight_crash'));

  // Round 2: 1A / 1B so P3 Balancer earns +3pt
  assert.equal(gm.nextRound('s1', code).ok, true);
  assert.equal(gm.proceedFromIntro('s2', code).ok, true);
  assert.equal(gm.submitChallengerChoice('s2', code, 'T3', 'A3').ok, true);
  assert.equal(gm.submitBalancerChoice('s3', code, 'B3').ok, true);
  assert.equal(gm.submitChallengerChoice('s2', code, 'T4', 'A4').ok, true);
  assert.equal(gm.submitBalancerChoice('s3', code, 'B4').ok, true);
  assert.equal(gm.submitAnswer('s1', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s1', code, 'B').ok, true);
  assert.equal(gm.declareAndFlipCard('s2', code, `t1:${created.playerId}`, 'A').ok, true);
  assert.equal(gm.declareAndFlipCard('s2', code, `t2:${created.playerId}`, 'B').ok, true);
  assert.equal(gm.revealAllRemainingCards('s2', code).ok, true);
  assert.equal(gm.getPublicState(code)!.players.find((p) => p.name === 'P3')!.score, 3);

  // Round 3: All-B (0A / 2B) -> P1 Balancer (currently 1pt) penalized -1 -> 0pt!
  assert.equal(gm.nextRound('s1', code).ok, true);
  assert.equal(gm.proceedFromIntro('s3', code).ok, true);
  assert.equal(gm.submitChallengerChoice('s3', code, 'T5', 'A5').ok, true);
  assert.equal(gm.submitBalancerChoice('s1', code, '最強B5').ok, true);
  assert.equal(gm.submitChallengerChoice('s3', code, 'T6', 'A6').ok, true);
  assert.equal(gm.submitBalancerChoice('s1', code, '最強B6').ok, true);
  assert.equal(gm.submitAnswer('s2', code, 'B').ok, true);
  assert.equal(gm.submitAnswer('s2', code, 'B').ok, true);
  assert.equal(gm.declareAndFlipCard('s3', code, `t1:${j2.playerId}`, 'B').ok, true);
  assert.equal(gm.declareAndFlipCard('s3', code, `t2:${j2.playerId}`, 'B').ok, true);
  assert.equal(gm.revealAllRemainingCards('s3', code).ok, true);

  st = gm.getPublicState(code)!;
  assert.equal(st.phase, 'ROUND_RESULT');
  assert.equal(st.round!.overweightPenaltyTarget, 'BALANCER');
  assert.equal(st.round!.balancerVerdict?.scoreBefore, 1);
  assert.equal(st.round!.balancerVerdict?.scoreAfter, 0);
  assert.equal(st.round!.balancerVerdict?.delta, -1);
  assert.equal(st.players.find((p) => p.name === 'P1')!.score, 0);

  gm.destroy();
});

test('Suspense pendingReveal blocks duplicate flips and resolves cleanly', () => {
  const { gm, cues } = createTestHarness(1000);
  const created = gm.createRoom('s1', 'P1', 'player', { cycles: 1, balancerPoints: 3 }, 'SUSP');
  const code = created.roomCode;
  const j2 = gm.joinRoom('s2', code, 'P2');
  const j3 = gm.joinRoom('s3', code, 'P3');
  assert.ok(j2.ok && j3.ok);

  assert.equal(gm.startGame('s1', code).ok, true);
  assert.equal(gm.proceedFromIntro('s1', code).ok, true);
  assert.equal(gm.submitChallengerChoice('s1', code, 'T1', 'A1').ok, true);
  assert.equal(gm.submitBalancerChoice('s2', code, 'B1').ok, true);
  assert.equal(gm.submitChallengerChoice('s1', code, 'T2', 'A2').ok, true);
  assert.equal(gm.submitBalancerChoice('s2', code, 'B2').ok, true);
  assert.equal(gm.submitAnswer('s3', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s3', code, 'B').ok, true);

  const cardId = `t1:${j3.playerId}`;
  assert.equal(gm.declareAndFlipCard('s1', code, cardId, 'A').ok, true);

  let st = gm.getPublicState(code)!;
  assert.ok(st.round!.pendingReveal);
  assert.ok(cues.includes('reveal_drumroll'));
  assert.equal(gm.declareAndFlipCard('s1', code, cardId, 'B').ok, false);

  assert.equal(gm.flushPendingReveal(code), true);
  st = gm.getPublicState(code)!;
  assert.equal(st.round!.pendingReveal, null);
  assert.equal(st.round!.cards.find((c) => c.cardId === cardId)!.revealed, true);
  assert.equal(st.round!.streakCount, 1);

  gm.destroy();
});

test('normalizeRoomCode handles full-width Japanese IME input and joinRoom is idempotent on retries', () => {
  assert.equal(normalizeRoomCode(' ａｂ３４ '), 'AB34');
  assert.equal(normalizeRoomCode('ＡＢ-３４!'), 'AB34');

  const { gm } = createTestHarness(0);
  gm.createRoom('host', 'GM', 'monitor', { cycles: 1, balancerPoints: 3 }, 'AB34');

  // First join with full-width code + client-generated token
  const first = gm.joinRoom('peer-1', 'ａｂ３４', 'iPad', 'tok_client_abc');
  assert.ok(first.ok);
  assert.equal(first.token, 'tok_client_abc');

  // Retry #1 on the same DataConnection (e.g., join_ack retry interval)
  const retrySameSocket = gm.joinRoom('peer-1', 'AB34', 'iPad', 'tok_client_abc');
  assert.ok(retrySameSocket.ok);
  assert.equal(retrySameSocket.playerId, first.playerId);

  // Retry #2 on a fresh Peer after an ICE stall (new socketId, same client token)
  const retryNewPeer = gm.joinRoom('peer-2', 'AB34', 'iPad', 'tok_client_abc');
  assert.ok(retryNewPeer.ok);
  assert.equal(retryNewPeer.playerId, first.playerId);

  const st = gm.getPublicState('AB34')!;
  assert.equal(st.players.length, 1);
  assert.equal(st.players[0].connected, true);

  gm.destroy();
});

test('hostRole player cannot hijack other roles turns, while hostRole monitor can assist', () => {
  const { gm } = createTestHarness(0);

  // 1. 4-player room with hostRole === 'player' (s1 is Host)
  const created = gm.createRoom('s1', 'HostP1', 'player', { cycles: 1, balancerPoints: 3 }, 'ROLE');
  const code = created.roomCode;
  const p2 = gm.joinRoom('s2', code, 'P2');
  const p3 = gm.joinRoom('s3', code, 'P3');
  const p4 = gm.joinRoom('s4', code, 'P4');
  assert.ok(p2.ok && p3.ok && p4.ok);

  assert.equal(gm.startGame('s1', code).ok, true);

  // Round 1: s1 Challenger, s2 Balancer, s3 & s4 Responders
  assert.equal(gm.proceedFromIntro('s1', code).ok, true);
  assert.equal(gm.submitChallengerChoice('s1', code, 'T1', 'A1').ok, true);
  assert.equal(gm.getPublicState(code)!.phase, 'THEME1_CHALLENGER');

  // Host (Challenger) MUST NOT hijack Balancer's turn and prematurely start answering
  assert.equal(gm.submitBalancerChoice('s1', code, '横取りB').ok, false);
  assert.equal(gm.getPublicState(code)!.phase, 'THEME1_CHALLENGER');

  // Finish Round 1 legitimately
  assert.equal(gm.submitBalancerChoice('s2', code, 'B1').ok, true);
  assert.equal(gm.submitChallengerChoice('s1', code, 'T2', 'A2').ok, true);
  assert.equal(gm.submitBalancerChoice('s1', code, '横取りB2').ok, false);
  assert.equal(gm.submitBalancerChoice('s2', code, 'B2').ok, true);
  assert.equal(gm.getPublicState(code)!.phase, 'THEME1_ANSWER');
  assert.equal(gm.submitAnswer('s3', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s4', code, 'B').ok, true);
  assert.equal(gm.getPublicState(code)!.phase, 'THEME2_ANSWER');
  assert.equal(gm.submitAnswer('s3', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s4', code, 'B').ok, true);
  assert.equal(gm.declareAndFlipCard('s1', code, `t1:${p3.playerId}`, 'B').ok, true); // miss
  assert.equal(gm.revealAllRemainingCards('s1', code).ok, true);
  assert.equal(gm.getPublicState(code)!.phase, 'ROUND_RESULT');

  // Room-level host control nextRound still works for player-host
  assert.equal(gm.nextRound('s1', code).ok, true);
  assert.equal(gm.getPublicState(code)!.phase, 'ROUND_INTRO');

  // Round 2: s2 Challenger, s3 Balancer, s1 & s4 Responders
  assert.equal(gm.proceedFromIntro('s1', code).ok, false);
  assert.equal(gm.proceedFromIntro('s2', code).ok, true);

  assert.equal(gm.rerollTheme('s1', code).ok, false);
  assert.equal(gm.submitChallengerChoice('s1', code, 'T3', 'A3').ok, false);
  assert.equal(gm.submitChallengerChoice('s2', code, 'T3', 'A3').ok, true);

  assert.equal(gm.submitBalancerChoice('s1', code, 'B3').ok, false);
  assert.equal(gm.submitBalancerChoice('s3', code, 'B3').ok, true);

  assert.equal(gm.submitChallengerChoice('s2', code, 'T4', 'A4').ok, true);
  assert.equal(gm.submitBalancerChoice('s3', code, 'B4').ok, true);

  // s1 IS a responder in Round 2 -> CAN answer!
  assert.equal(gm.submitAnswer('s1', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s4', code, 'B').ok, true);
  assert.equal(gm.submitAnswer('s1', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s4', code, 'B').ok, true);

  assert.equal(gm.getPublicState(code)!.phase, 'REVEAL');
  const cardForHost = `t1:${created.playerId}`;
  assert.equal(gm.selectCard('s1', code, cardForHost).ok, false);
  assert.equal(gm.declareAndFlipCard('s1', code, cardForHost, 'A').ok, false);

  // Challenger s2 misses -> CHALLENGER_VERDICT
  assert.equal(gm.declareAndFlipCard('s2', code, cardForHost, 'B').ok, true);
  assert.equal(gm.getPublicState(code)!.phase, 'CHALLENGER_VERDICT');
  assert.equal(gm.revealSingleRemainingCard('s1', code, `t2:${p4.playerId}`).ok, false);
  assert.equal(gm.revealAllRemainingCards('s1', code).ok, false);

  // Challenger s2 or Balancer s3 can advance Act 1 -> Act 2
  assert.equal(gm.revealAllRemainingCards('s3', code).ok, true);
  assert.equal(gm.getPublicState(code)!.phase, 'ROUND_RESULT');
  assert.equal(gm.nextRound('s1', code).ok, true);

  // 2. 3-player room with hostRole === 'monitor' (host-gm CAN assist!)
  const mon = gm.createRoom('host-gm', 'GM', 'monitor', { cycles: 1, balancerPoints: 3 }, 'GMOK');
  const mCode = mon.roomCode;
  const mp1 = gm.joinRoom('ms1', mCode, 'M1');
  const mp2 = gm.joinRoom('ms2', mCode, 'M2');
  const mp3 = gm.joinRoom('ms3', mCode, 'M3');
  assert.ok(mp1.ok && mp2.ok && mp3.ok);

  assert.equal(gm.startGame('host-gm', mCode).ok, true);
  assert.equal(gm.proceedFromIntro('host-gm', mCode).ok, true);
  assert.equal(gm.submitChallengerChoice('ms1', mCode, 'MT1', 'MA1').ok, true);
  assert.equal(gm.submitBalancerChoice('ms2', mCode, 'MB1').ok, true);
  assert.equal(gm.submitChallengerChoice('ms1', mCode, 'MT2', 'MA2').ok, true);
  assert.equal(gm.submitBalancerChoice('ms2', mCode, 'MB2').ok, true);
  assert.equal(gm.submitAnswer('ms3', mCode, 'A').ok, true);
  assert.equal(gm.submitAnswer('ms3', mCode, 'B').ok, true);

  assert.equal(gm.selectCard('host-gm', mCode, `t1:${mp3.playerId}`).ok, true);
  assert.equal(gm.declareAndFlipCard('host-gm', mCode, `t1:${mp3.playerId}`, 'B').ok, true); // miss
  assert.equal(gm.revealAllRemainingCards('host-gm', mCode).ok, true);
  assert.equal(gm.nextRound('host-gm', mCode).ok, true);

  gm.destroy();
});

test('reveal suspense duration strictly escalates with streak and peaks at 3400ms on match point', () => {
  const { gm } = createTestHarness(1050);
  gm.createRoom('host-gm', 'GM', 'monitor', { cycles: 1, balancerPoints: 3 }, 'DOKI');
  const code = 'DOKI';

  const p1 = gm.joinRoom('s1', code, 'P1');
  const p2 = gm.joinRoom('s2', code, 'P2');
  const p3 = gm.joinRoom('s3', code, 'P3');
  const p4 = gm.joinRoom('s4', code, 'P4');
  const p5 = gm.joinRoom('s5', code, 'P5');
  assert.ok(p1.ok && p2.ok && p3.ok && p4.ok && p5.ok);

  assert.equal(gm.startGame('host-gm', code).ok, true);
  assert.equal(gm.proceedFromIntro('s1', code).ok, true);
  assert.equal(gm.submitChallengerChoice('s1', code, 'T1', 'A1').ok, true);
  assert.equal(gm.submitBalancerChoice('s2', code, 'B1').ok, true);
  assert.equal(gm.submitChallengerChoice('s1', code, 'T2', 'A2').ok, true);
  assert.equal(gm.submitBalancerChoice('s2', code, 'B2').ok, true);
  assert.equal(gm.submitAnswer('s3', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s4', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s5', code, 'B').ok, true);
  assert.equal(gm.submitAnswer('s3', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s4', code, 'B').ok, true);
  assert.equal(gm.submitAnswer('s5', code, 'B').ok, true);

  const sequence: Array<[string, 'A' | 'B', number]> = [
    [`t1:${p3.playerId}`, 'A', 1350],
    [`t1:${p4.playerId}`, 'A', 1850],
    [`t1:${p5.playerId}`, 'B', 2450],
    [`t2:${p3.playerId}`, 'A', 2950],
    [`t2:${p4.playerId}`, 'B', 3130],
    [`t2:${p5.playerId}`, 'B', 3400], // final card match point
  ];

  let prev = 0;
  for (const [cardId, guess, expectedMs] of sequence) {
    assert.equal(gm.declareAndFlipCard('s1', code, cardId, guess).ok, true);
    const pending = gm.getPublicState(code)!.round!.pendingReveal;
    assert.ok(pending, `Expected pendingReveal for ${cardId}`);
    assert.equal(pending.durationMs, expectedMs);
    assert.ok(pending.durationMs > prev);
    prev = pending.durationMs;
    assert.equal(gm.flushPendingReveal(code), true);
  }

  assert.equal(gm.getPublicState(code)!.phase, 'CHALLENGER_VERDICT');
  assert.equal(gm.getPublicState(code)!.round!.challengerVerdict?.outcome, 'PERFECT');

  gm.destroy();
});

test('pipelined secret setup lets Challenger advance T1->T2 without waiting for Balancer and gates answers until all 4 choices are set', () => {
  const { gm } = createTestHarness(0);
  gm.createRoom('host-gm', 'GM', 'monitor', { cycles: 1, balancerPoints: 3 }, 'PIPE');
  const code = 'PIPE';

  const p1 = gm.joinRoom('s1', code, 'P1');
  const p2 = gm.joinRoom('s2', code, 'P2');
  const p3 = gm.joinRoom('s3', code, 'P3');
  const p4 = gm.joinRoom('s4', code, 'P4');
  assert.ok(p1.ok && p2.ok && p3.ok && p4.ok);

  assert.equal(gm.startGame('host-gm', code).ok, true);
  assert.equal(gm.proceedFromIntro('s1', code).ok, true);

  // Both theme texts pre-picked and distinct
  let st = gm.getPublicState(code)!;
  assert.ok(st.round!.theme1.themeText);
  assert.ok(st.round!.theme2.themeText);
  assert.notEqual(st.round!.theme1.themeText, st.round!.theme2.themeText);

  // Reroll slot 1 keeps theme1 and theme2 distinct
  const origT1 = st.round!.theme1.themeText;
  assert.equal(gm.rerollTheme('s1', code).ok, true);
  st = gm.getPublicState(code)!;
  assert.notEqual(st.round!.theme1.themeText, origT1);
  assert.notEqual(st.round!.theme1.themeText, st.round!.theme2.themeText);

  // Balancer cannot submit before A1
  assert.equal(gm.submitBalancerChoice('s2', code, '早すぎるB').ok, false);

  // Challenger locks A1 -> stays in THEME1_CHALLENGER, immediately works on T2!
  assert.equal(gm.submitChallengerChoice('s1', code, 'お題1', '案A1').ok, true);
  assert.equal(gm.getPublicState(code)!.phase, 'THEME1_CHALLENGER');
  assert.equal(gm.submitAnswer('s3', code, 'A').ok, false);

  // Reroll slot 2 keeps theme1 and theme2 distinct
  const origT2 = gm.getPublicState(code)!.round!.theme2.themeText;
  assert.equal(gm.rerollTheme('s1', code).ok, true);
  st = gm.getPublicState(code)!;
  assert.notEqual(st.round!.theme2.themeText, origT2);
  assert.notEqual(st.round!.theme2.themeText, st.round!.theme1.themeText);

  // Challenger immediately locks A2 BEFORE Balancer submits B1!
  assert.equal(gm.submitChallengerChoice('s1', code, 'お題2', '案A2').ok, true);
  assert.equal(gm.getPublicState(code)!.phase, 'THEME1_CHALLENGER');
  assert.equal(gm.submitChallengerChoice('s1', code, 'お題3', '過剰A3').ok, false);
  assert.equal(gm.rerollTheme('s1', code).ok, false);
  assert.equal(gm.submitAnswer('s3', code, 'A').ok, false);

  // Balancer submits B1 -> still waiting for B2, answers still blocked
  assert.equal(gm.submitBalancerChoice('s2', code, '案B1').ok, true);
  assert.equal(gm.getPublicState(code)!.phase, 'THEME1_CHALLENGER');
  assert.equal(gm.submitAnswer('s3', code, 'A').ok, false);

  // Balancer submits B2 -> immediately unlocks THEME1_ANSWER!
  assert.equal(gm.submitBalancerChoice('s2', code, '案B2').ok, true);
  assert.equal(gm.getPublicState(code)!.phase, 'THEME1_ANSWER');

  // Theme 1 answers -> transitions straight to THEME2_ANSWER -> REVEAL
  assert.equal(gm.submitAnswer('s3', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s4', code, 'B').ok, true);
  assert.equal(gm.getPublicState(code)!.phase, 'THEME2_ANSWER');
  assert.equal(gm.submitAnswer('s3', code, 'B').ok, true);
  assert.equal(gm.submitAnswer('s4', code, 'A').ok, true);
  assert.equal(gm.getPublicState(code)!.phase, 'REVEAL');

  gm.destroy();
});

test('sequential 1-by-1 remaining card reveal builds 50:50 reach suspense before ROUND_RESULT', () => {
  const { gm, cues } = createTestHarness(1050);
  gm.createRoom('host-gm', 'GM', 'monitor', { cycles: 1, balancerPoints: 3 }, 'STEP');
  const code = 'STEP';

  const p1 = gm.joinRoom('s1', code, 'P1');
  const p2 = gm.joinRoom('s2', code, 'P2');
  const p3 = gm.joinRoom('s3', code, 'P3');
  const p4 = gm.joinRoom('s4', code, 'P4');
  const p5 = gm.joinRoom('s5', code, 'P5');
  assert.ok(p1.ok && p2.ok && p3.ok && p4.ok && p5.ok);

  assert.equal(gm.startGame('host-gm', code).ok, true);
  assert.equal(gm.proceedFromIntro('s1', code).ok, true);
  assert.equal(gm.submitChallengerChoice('s1', code, 'T1', 'A1').ok, true);
  assert.equal(gm.submitChallengerChoice('s1', code, 'T2', 'A2').ok, true);
  assert.equal(gm.submitBalancerChoice('s2', code, 'B1').ok, true);
  assert.equal(gm.submitBalancerChoice('s2', code, 'B2').ok, true);

  // T1: A, A, B; T2: A, B, B => Total 3A : 3B
  assert.equal(gm.submitAnswer('s3', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s4', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s5', code, 'B').ok, true);
  assert.equal(gm.submitAnswer('s3', code, 'A').ok, true);
  assert.equal(gm.submitAnswer('s4', code, 'B').ok, true);
  assert.equal(gm.submitAnswer('s5', code, 'B').ok, true);

  // Open 1st card (A) & miss 2nd card (B, guessed A) -> 4 remaining (t1:p4=A, t2:p3=A, t2:p4=B, t2:p5=B)
  assert.equal(gm.declareAndFlipCard('s1', code, `t1:${p3.playerId}`, 'A').ok, true);
  assert.equal(gm.flushPendingReveal(code), true);
  assert.equal(gm.declareAndFlipCard('s1', code, `t1:${p5.playerId}`, 'A').ok, true);
  assert.equal(gm.flushPendingReveal(code), true);

  assert.equal(gm.getPublicState(code)!.phase, 'CHALLENGER_VERDICT');
  cues.length = 0;

  // Start sequential 1-by-1 reveal
  assert.equal(gm.revealAllRemainingCards('s1', code).ok, true);
  assert.equal(gm.revealAllRemainingCards('s1', code).ok, false); // duplicate blocked

  let st = gm.getPublicState(code)!;
  assert.equal(st.phase, 'CHALLENGER_VERDICT');
  assert.equal(st.round!.remainingReveal?.stepIndex, 1);
  assert.equal(st.round!.remainingReveal?.totalSteps, 4);
  assert.equal(st.round!.remainingReveal?.activeCardId, `t1:${p4.playerId}`);

  // Step 1: flip t1:p4 (A) -> 2A:1B
  assert.equal(gm.flushNextRemainingReveal(code), true);
  st = gm.getPublicState(code)!;
  assert.equal(st.round!.remainingReveal?.activeCardId, null);
  assert.equal(st.round!.revealedCountA, 2);
  assert.equal(st.round!.revealedCountB, 1);

  // Step 2 anticipation -> t2:p3 (A) -> 3A:1B
  assert.equal(gm.flushNextRemainingReveal(code), true);
  assert.equal(gm.getPublicState(code)!.round!.remainingReveal?.activeCardId, `t2:${p3.playerId}`);
  assert.equal(gm.flushNextRemainingReveal(code), true);
  st = gm.getPublicState(code)!;
  assert.equal(st.round!.revealedCountA, 3);
  assert.equal(st.round!.revealedCountB, 1);
  assert.equal(st.round!.remainingReveal?.tension, 'reach');
  assert.equal(st.round!.remainingReveal?.neededChoice, 'B');

  // Step 3 anticipation (2 remaining, reach needing B!) -> t2:p4 (B) -> 3A:2B
  assert.equal(gm.flushNextRemainingReveal(code), true);
  st = gm.getPublicState(code)!;
  assert.equal(st.round!.remainingReveal?.tension, 'reach');
  assert.equal(st.round!.remainingReveal?.durationMs, 1350);
  assert.equal(gm.flushNextRemainingReveal(code), true);
  assert.equal(gm.getPublicState(code)!.round!.revealedCountB, 2);

  // Step 4 anticipation (final card, reach needing B -> 2100ms + reveal_drumroll!)
  cues.length = 0;
  assert.equal(gm.flushNextRemainingReveal(code), true);
  st = gm.getPublicState(code)!;
  assert.equal(st.round!.remainingReveal?.stepIndex, 4);
  assert.equal(st.round!.remainingReveal?.activeCardId, `t2:${p5.playerId}`);
  assert.equal(st.round!.remainingReveal?.tension, 'reach');
  assert.equal(st.round!.remainingReveal?.neededChoice, 'B');
  assert.equal(st.round!.remainingReveal?.durationMs, 2100);
  assert.ok(cues.includes('reveal_drumroll'));

  // Flip final card (B) -> landing beat (3A:3B)
  assert.equal(gm.flushNextRemainingReveal(code), true);
  st = gm.getPublicState(code)!;
  assert.equal(st.phase, 'CHALLENGER_VERDICT');
  assert.equal(st.round!.revealedCountA, 3);
  assert.equal(st.round!.revealedCountB, 3);
  assert.equal(st.round!.remainingReveal?.activeCardId, null);
  assert.ok(cues.includes('reveal_remaining'));

  // Final landing beat finishes -> ROUND_RESULT + scale_balanced!
  assert.equal(gm.flushNextRemainingReveal(code), true);
  st = gm.getPublicState(code)!;
  assert.equal(st.phase, 'ROUND_RESULT');
  assert.equal(st.round!.remainingReveal, null);
  assert.equal(st.round!.balancerVerdict?.success, true);
  assert.ok(cues.includes('scale_balanced'));

  gm.destroy();
});


