import { GameManager } from '../../server/gameManager';
import { PersonalState, PublicRoomState } from '../../shared/types';
import { SessionInfo } from './hooks/useFirestoreGame';

export type PreviewScene =
  | 'lobby'
  | 'gm_intro'
  | 'gm_secret_setup'
  | 'gm_theme_answer'
  | 'gm_reveal'
  | 'gm_suspense_hot'
  | 'gm_miss'
  | 'gm_perfect'
  | 'gm_remaining_reach'
  | 'gm_balanced'
  | 'gm_fail'
  | 'gm_overweight_a'
  | 'gm_overweight_b'
  | 'player_intro'
  | 'player_wait'
  | 'player_write'
  | 'player_write_t2'
  | 'player_balancer'
  | 'player_balancer_t2'
  | 'player_answer'
  | 'player_challenger'
  | 'player_suspense_hot'
  | 'player_remaining_reach'
  | 'player_verdict'
  | 'results';

export function buildDevPreview(scene: PreviewScene): {
  session: SessionInfo;
  roomState: PublicRoomState;
  personal: PersonalState | null;
} {
  const gm = new GameManager(
    { onRoomUpdate: () => {}, onSoundCue: () => {} },
    { revealSuspenseMs: 0 }
  );

  gm.createRoom('host-gm', 'GM', 'monitor', { cycles: 1, balancerPoints: 3 }, 'DEMO');
  const p1 = gm.joinRoom('s1', 'DEMO', 'アリス');
  const p2 = gm.joinRoom('s2', 'DEMO', 'ボブ');
  const p3 = gm.joinRoom('s3', 'DEMO', 'チャーリー');
  const p4 = gm.joinRoom('s4', 'DEMO', 'デイブ');
  const p5 = gm.joinRoom('s5', 'DEMO', 'エヴァ');

  const monitorSession: SessionInfo = {
    roomCode: 'DEMO',
    role: 'monitor',
    playerId: null,
    playerName: 'ゲームマスター',
    token: 'demo',
    isHost: true,
  };

  if (scene === 'lobby') {
    const playerId = p1.ok ? p1.playerId : null;
    const roomState = gm.getPublicState('DEMO')!;
    gm.destroy();
    return {
      session: {
        roomCode: 'DEMO',
        role: 'player',
        playerId,
        playerName: 'アリス',
        token: 'demo',
        isHost: true,
      },
      roomState,
      personal: null,
    };
  }

  gm.startGame('host-gm', 'DEMO');

  if (scene === 'gm_intro') {
    const roomState = gm.getPublicState('DEMO')!;
    gm.destroy();
    return { session: monitorSession, roomState, personal: null };
  }

  if (scene === 'player_intro') {
    // Show ROUND_INTRO from Balancer (Bob)'s phone!
    const playerId = p2.ok ? p2.playerId : null;
    const roomState = gm.getPublicState('DEMO')!;
    const personal = playerId ? gm.getPersonalState('DEMO', playerId) : null;
    gm.destroy();
    return {
      session: {
        roomCode: 'DEMO',
        role: 'player',
        playerId,
        playerName: 'ボブ',
        token: 'demo',
        isHost: false,
      },
      roomState,
      personal,
    };
  }

  gm.proceedFromIntro('s1', 'DEMO');

  if (scene === 'gm_secret_setup') {
    // A1 locked, B1 active (Balancer), A2 active (Challenger), B2 waiting
    gm.submitChallengerChoice('s1', 'DEMO', '好きな色', '黒');
    const roomState = gm.getPublicState('DEMO')!;
    gm.destroy();
    return { session: monitorSession, roomState, personal: null };
  }

  if (scene === 'player_wait') {
    // Show Responder (Charlie) waiting during secret setup after A1 locked (zero spoilers!)
    gm.submitChallengerChoice('s1', 'DEMO', '好きな色', '黒');
    const playerId = p3.ok ? p3.playerId : null;
    const roomState = gm.getPublicState('DEMO')!;
    const personal = playerId ? gm.getPersonalState('DEMO', playerId) : null;
    gm.destroy();
    return {
      session: {
        roomCode: 'DEMO',
        role: 'player',
        playerId,
        playerName: 'チャーリー',
        token: 'demo',
        isHost: false,
      },
      roomState,
      personal,
    };
  }

  if (scene === 'gm_overweight_a') {
    const p3Id = p3.ok ? p3.playerId : '';
    const p4Id = p4.ok ? p4.playerId : '';
    const p5Id = p5.ok ? p5.playerId : '';

    gm.submitChallengerChoice('s1', 'DEMO', '好きな色', '黒');
    gm.submitBalancerChoice('s2', 'DEMO', '黄土色');
    gm.submitChallengerChoice('s1', 'DEMO', '休みができたら何がしたい？', '温泉旅行');
    gm.submitBalancerChoice('s2', 'DEMO', '確定申告');

    gm.submitAnswer('s3', 'DEMO', 'A');
    gm.submitAnswer('s4', 'DEMO', 'A');
    gm.submitAnswer('s5', 'DEMO', 'A');
    gm.submitAnswer('s3', 'DEMO', 'A');
    gm.submitAnswer('s4', 'DEMO', 'A');
    gm.submitAnswer('s5', 'DEMO', 'A');

    // Challenger nails all 6 A's (+6pt) -> Act 2 A-Overweight slams scale & drops 6 -> 5 pt (-1 PT)!
    gm.declareAndFlipCard('s1', 'DEMO', `t1:${p3Id}`, 'A');
    gm.declareAndFlipCard('s1', 'DEMO', `t1:${p4Id}`, 'A');
    gm.declareAndFlipCard('s1', 'DEMO', `t1:${p5Id}`, 'A');
    gm.declareAndFlipCard('s1', 'DEMO', `t2:${p3Id}`, 'A');
    gm.declareAndFlipCard('s1', 'DEMO', `t2:${p4Id}`, 'A');
    gm.declareAndFlipCard('s1', 'DEMO', `t2:${p5Id}`, 'A');
    gm.revealAllRemainingCards('s1', 'DEMO');

    const roomState = gm.getPublicState('DEMO')!;
    gm.destroy();
    return { session: monitorSession, roomState, personal: null };
  }

  if (scene === 'gm_overweight_b') {
    const socketById = new Map<string, string>();
    if (p1.ok) socketById.set(p1.playerId, 's1');
    if (p2.ok) socketById.set(p2.playerId, 's2');
    if (p3.ok) socketById.set(p3.playerId, 's3');
    if (p4.ok) socketById.set(p4.playerId, 's4');
    if (p5.ok) socketById.set(p5.playerId, 's5');

    // Round 1: Alice earns 3pt as Challenger so later when she's Balancer in Round 5 she drops 3 -> 2 pt
    const p3Id = p3.ok ? p3.playerId : '';
    const p4Id = p4.ok ? p4.playerId : '';
    const p5Id = p5.ok ? p5.playerId : '';
    gm.submitChallengerChoice('s1', 'DEMO', '好きな色', '黒');
    gm.submitBalancerChoice('s2', 'DEMO', '青');
    gm.submitChallengerChoice('s1', 'DEMO', '休みができたら？', '旅行');
    gm.submitBalancerChoice('s2', 'DEMO', '爆睡');
    gm.submitAnswer('s3', 'DEMO', 'A');
    gm.submitAnswer('s4', 'DEMO', 'A');
    gm.submitAnswer('s5', 'DEMO', 'B');
    gm.submitAnswer('s3', 'DEMO', 'A');
    gm.submitAnswer('s4', 'DEMO', 'B');
    gm.submitAnswer('s5', 'DEMO', 'B');
    gm.declareAndFlipCard('s1', 'DEMO', `t1:${p3Id}`, 'A');
    gm.declareAndFlipCard('s1', 'DEMO', `t1:${p4Id}`, 'A');
    gm.declareAndFlipCard('s1', 'DEMO', `t1:${p5Id}`, 'B');
    gm.declareAndFlipCard('s1', 'DEMO', `t2:${p4Id}`, 'A'); // miss -> +3pt for Alice
    gm.revealAllRemainingCards('s1', 'DEMO');
    gm.nextRound('host-gm', 'DEMO');

    // Fast-forward Rounds 2..4 so Round 5 has Eva (Challenger) & Alice (Balancer with 3pt)
    for (let r = 2; r <= 4; r++) {
      gm.proceedFromIntro('host-gm', 'DEMO');
      const st = gm.getPublicState('DEMO')!;
      const rd = st.round!;
      const cSock = socketById.get(rd.challengerId)!;
      const bSock = socketById.get(rd.balancerId)!;
      const rSocks = rd.responderIds.map((id) => socketById.get(id)!);
      gm.submitChallengerChoice(cSock, 'DEMO', `お題${r}-1`, '案A');
      gm.submitBalancerChoice(bSock, 'DEMO', '案B');
      gm.submitChallengerChoice(cSock, 'DEMO', `お題${r}-2`, '案C');
      gm.submitBalancerChoice(bSock, 'DEMO', '案D');
      gm.submitAnswer(rSocks[0], 'DEMO', 'A');
      gm.submitAnswer(rSocks[1], 'DEMO', 'B');
      gm.submitAnswer(rSocks[2], 'DEMO', 'A');
      gm.submitAnswer(rSocks[0], 'DEMO', 'B');
      gm.submitAnswer(rSocks[1], 'DEMO', 'A');
      gm.submitAnswer(rSocks[2], 'DEMO', 'B');
      // Miss on first card (actual A, guess B) -> 0pt & proceed
      gm.declareAndFlipCard(cSock, 'DEMO', `t1:${rd.responderIds[0]}`, 'B');
      gm.revealAllRemainingCards('host-gm', 'DEMO');
      gm.nextRound('host-gm', 'DEMO');
    }

    // Round 5: Eva (Challenger) vs Alice (Balancer, 3pt) -> ALL 6 cards are B!
    gm.proceedFromIntro('host-gm', 'DEMO');
    const st5 = gm.getPublicState('DEMO')!;
    const rd5 = st5.round!;
    const cSock5 = socketById.get(rd5.challengerId)!;
    const bSock5 = socketById.get(rd5.balancerId)!;
    const rSocks5 = rd5.responderIds.map((id) => socketById.get(id)!);

    gm.submitChallengerChoice(cSock5, 'DEMO', '朝ごはんといえば', 'シリアル');
    gm.submitBalancerChoice(bSock5, 'DEMO', '白米');
    gm.submitChallengerChoice(cSock5, 'DEMO', '嬉しいプレゼント', '観葉植物');
    gm.submitBalancerChoice(bSock5, 'DEMO', '現金');
    for (const rs of rSocks5) gm.submitAnswer(rs, 'DEMO', 'B');
    for (const rs of rSocks5) gm.submitAnswer(rs, 'DEMO', 'B');

    // Challenger gets 2 right then misses 1 -> Act 2 B-Overweight slams scale & drops Alice 3 -> 2 pt (-1 PT)!
    gm.declareAndFlipCard(cSock5, 'DEMO', `t1:${rd5.responderIds[0]}`, 'B');
    gm.declareAndFlipCard(cSock5, 'DEMO', `t1:${rd5.responderIds[1]}`, 'B');
    gm.declareAndFlipCard(cSock5, 'DEMO', `t2:${rd5.responderIds[0]}`, 'A'); // miss
    gm.revealAllRemainingCards('host-gm', 'DEMO');

    const roomState = gm.getPublicState('DEMO')!;
    gm.destroy();
    return { session: monitorSession, roomState, personal: null };
  }

  if (scene === 'player_write') {
    const playerId = p1.ok ? p1.playerId : null;
    const roomState = gm.getPublicState('DEMO')!;
    const personal = playerId ? gm.getPersonalState('DEMO', playerId) : null;
    gm.destroy();
    return {
      session: {
        roomCode: 'DEMO',
        role: 'player',
        playerId,
        playerName: 'アリス',
        token: 'demo',
        isHost: false,
      },
      roomState,
      personal,
    };
  }

  gm.submitChallengerChoice('s1', 'DEMO', '好きな色', '黒');

  if (scene === 'player_write_t2') {
    // Challenger immediately writing Theme 2 while Balancer has NOT finished B1 yet!
    const playerId = p1.ok ? p1.playerId : null;
    const roomState = gm.getPublicState('DEMO')!;
    const personal = playerId ? gm.getPersonalState('DEMO', playerId) : null;
    gm.destroy();
    return {
      session: {
        roomCode: 'DEMO',
        role: 'player',
        playerId,
        playerName: 'アリス',
        token: 'demo',
        isHost: false,
      },
      roomState,
      personal,
    };
  }

  if (scene === 'player_balancer') {
    const playerId = p2.ok ? p2.playerId : null;
    const roomState = gm.getPublicState('DEMO')!;
    const personal = playerId ? gm.getPersonalState('DEMO', playerId) : null;
    gm.destroy();
    return {
      session: {
        roomCode: 'DEMO',
        role: 'player',
        playerId,
        playerName: 'ボブ',
        token: 'demo',
        isHost: false,
      },
      roomState,
      personal,
    };
  }

  gm.submitBalancerChoice('s2', 'DEMO', '青');
  gm.submitChallengerChoice('s1', 'DEMO', '休みができたら何がしたい？', '旅行');

  if (scene === 'player_balancer_t2') {
    // Balancer writing Theme 2 B with Theme 1 recap pill
    const playerId = p2.ok ? p2.playerId : null;
    const roomState = gm.getPublicState('DEMO')!;
    const personal = playerId ? gm.getPersonalState('DEMO', playerId) : null;
    gm.destroy();
    return {
      session: {
        roomCode: 'DEMO',
        role: 'player',
        playerId,
        playerName: 'ボブ',
        token: 'demo',
        isHost: false,
      },
      roomState,
      personal,
    };
  }

  gm.submitBalancerChoice('s2', 'DEMO', '爆睡');

  if (scene === 'gm_theme_answer') {
    gm.submitAnswer('s4', 'DEMO', 'A');
    gm.submitAnswer('s5', 'DEMO', 'B');
    const roomState = gm.getPublicState('DEMO')!;
    gm.destroy();
    return { session: monitorSession, roomState, personal: null };
  }

  if (scene === 'player_answer') {
    gm.submitAnswer('s4', 'DEMO', 'A');
    gm.submitAnswer('s5', 'DEMO', 'B');
    const playerId = p3.ok ? p3.playerId : null;
    const roomState = gm.getPublicState('DEMO')!;
    const personal = playerId ? gm.getPersonalState('DEMO', playerId) : null;
    gm.destroy();
    return {
      session: {
        roomCode: 'DEMO',
        role: 'player',
        playerId,
        playerName: 'チャーリー',
        token: 'demo',
        isHost: false,
      },
      roomState,
      personal,
    };
  }

  // Theme 1: A, A, B
  gm.submitAnswer('s3', 'DEMO', 'A');
  gm.submitAnswer('s4', 'DEMO', 'A');
  gm.submitAnswer('s5', 'DEMO', 'B');

  // For gm_fail: Theme 2 = A, A, B => Total 4A : 2B (unbalanced!)
  // For all other scenes: Theme 2 = A, B, B => Total 3A : 3B (50/50!)
  gm.submitAnswer('s3', 'DEMO', 'A');
  gm.submitAnswer('s4', 'DEMO', scene === 'gm_fail' ? 'A' : 'B');
  gm.submitAnswer('s5', 'DEMO', 'B');

  const p3Id = p3.ok ? p3.playerId : '';
  const p4Id = p4.ok ? p4.playerId : '';
  const p5Id = p5.ok ? p5.playerId : '';

  gm.declareAndFlipCard('s1', 'DEMO', `t1:${p3Id}`, 'A');
  gm.declareAndFlipCard('s1', 'DEMO', `t1:${p5Id}`, 'B');
  gm.declareAndFlipCard('s1', 'DEMO', `t1:${p4Id}`, 'A');

  if (scene === 'gm_remaining_reach' || scene === 'player_remaining_reach') {
    gm.destroy();
    const stepGm = new GameManager(
      { onRoomUpdate: () => {}, onSoundCue: () => {} },
      { revealSuspenseMs: 1050 }
    );
    stepGm.createRoom('host-gm', 'GM', 'monitor', { cycles: 1, balancerPoints: 3 }, 'DEMO');
    const sp1 = stepGm.joinRoom('s1', 'DEMO', 'アリス');
    stepGm.joinRoom('s2', 'DEMO', 'ボブ');
    const sp3 = stepGm.joinRoom('s3', 'DEMO', 'チャーリー');
    const sp4 = stepGm.joinRoom('s4', 'DEMO', 'デイブ');
    const sp5 = stepGm.joinRoom('s5', 'DEMO', 'エヴァ');
    const s3Id = sp3.ok ? sp3.playerId : '';
    const s4Id = sp4.ok ? sp4.playerId : '';
    const s5Id = sp5.ok ? sp5.playerId : '';

    stepGm.startGame('host-gm', 'DEMO');
    stepGm.proceedFromIntro('s1', 'DEMO');
    stepGm.submitChallengerChoice('s1', 'DEMO', '好きな色', '黒');
    stepGm.submitBalancerChoice('s2', 'DEMO', '青');
    stepGm.submitChallengerChoice('s1', 'DEMO', '休みができたら何がしたい？', '旅行');
    stepGm.submitBalancerChoice('s2', 'DEMO', '爆睡');
    stepGm.submitAnswer('s3', 'DEMO', 'A');
    stepGm.submitAnswer('s4', 'DEMO', 'A');
    stepGm.submitAnswer('s5', 'DEMO', 'B');
    stepGm.submitAnswer('s3', 'DEMO', 'A');
    stepGm.submitAnswer('s4', 'DEMO', 'B');
    stepGm.submitAnswer('s5', 'DEMO', 'B');

    stepGm.declareAndFlipCard('s1', 'DEMO', `t1:${s3Id}`, 'A');
    stepGm.flushPendingReveal('DEMO');
    stepGm.declareAndFlipCard('s1', 'DEMO', `t1:${s5Id}`, 'B');
    stepGm.flushPendingReveal('DEMO');
    stepGm.declareAndFlipCard('s1', 'DEMO', `t1:${s4Id}`, 'A');
    stepGm.flushPendingReveal('DEMO');
    // Miss on 4th card (t2:s4 actual B, predicted A) -> 2 remaining (t2:s3=A, t2:s5=B)
    stepGm.declareAndFlipCard('s1', 'DEMO', `t2:${s4Id}`, 'A');
    stepGm.flushPendingReveal('DEMO');

    // Start sequential reveal and step right up to final 50:50 REACH card (3A:2B, needing B!)
    stepGm.revealAllRemainingCards('s1', 'DEMO');
    stepGm.flushNextRemainingReveal('DEMO'); // flip t2:s3 (A) -> 3A:2B
    stepGm.flushNextRemainingReveal('DEMO'); // enter anticipation on final card t2:s5!

    const roomState = stepGm.getPublicState('DEMO')!;
    const playerId = sp1.ok ? sp1.playerId : null;
    const personal = playerId ? stepGm.getPersonalState('DEMO', playerId) : null;
    stepGm.destroy();

    if (scene === 'player_remaining_reach') {
      return {
        session: {
          roomCode: 'DEMO',
          role: 'player',
          playerId,
          playerName: 'アリス',
          token: 'demo',
          isHost: false,
        },
        roomState,
        personal,
      };
    }
    return { session: monitorSession, roomState, personal: null };
  }

  if (scene === 'gm_suspense_hot' || scene === 'player_suspense_hot') {
    gm.destroy();
    const hotGm = new GameManager(
      { onRoomUpdate: () => {}, onSoundCue: () => {} },
      { revealSuspenseMs: 1050 }
    );
    hotGm.createRoom('host-gm', 'GM', 'monitor', { cycles: 1, balancerPoints: 3 }, 'DEMO');
    const hp1 = hotGm.joinRoom('s1', 'DEMO', 'アリス');
    hotGm.joinRoom('s2', 'DEMO', 'ボブ');
    const hp3 = hotGm.joinRoom('s3', 'DEMO', 'チャーリー');
    const hp4 = hotGm.joinRoom('s4', 'DEMO', 'デイブ');
    const hp5 = hotGm.joinRoom('s5', 'DEMO', 'エヴァ');
    const h3 = hp3.ok ? hp3.playerId : '';
    const h4 = hp4.ok ? hp4.playerId : '';
    const h5 = hp5.ok ? hp5.playerId : '';

    hotGm.startGame('host-gm', 'DEMO');
    hotGm.proceedFromIntro('s1', 'DEMO');
    hotGm.submitChallengerChoice('s1', 'DEMO', '好きな色', '黒');
    hotGm.submitBalancerChoice('s2', 'DEMO', '青');
    hotGm.submitChallengerChoice('s1', 'DEMO', '休みができたら何がしたい？', '旅行');
    hotGm.submitBalancerChoice('s2', 'DEMO', '爆睡');
    hotGm.submitAnswer('s3', 'DEMO', 'A');
    hotGm.submitAnswer('s4', 'DEMO', 'A');
    hotGm.submitAnswer('s5', 'DEMO', 'B');
    hotGm.submitAnswer('s3', 'DEMO', 'A');
    hotGm.submitAnswer('s4', 'DEMO', 'B');
    hotGm.submitAnswer('s5', 'DEMO', 'B');

    hotGm.declareAndFlipCard('s1', 'DEMO', `t1:${h3}`, 'A');
    hotGm.flushPendingReveal('DEMO');
    hotGm.declareAndFlipCard('s1', 'DEMO', `t1:${h5}`, 'B');
    hotGm.flushPendingReveal('DEMO');
    hotGm.declareAndFlipCard('s1', 'DEMO', `t1:${h4}`, 'A');
    hotGm.flushPendingReveal('DEMO');

    // 4th card in active suspense (streakBefore: 3 -> durationMs: 2950!)
    hotGm.declareAndFlipCard('s1', 'DEMO', `t2:${h4}`, 'A');
    const roomState = hotGm.getPublicState('DEMO')!;
    const playerId = hp1.ok ? hp1.playerId : null;
    const personal = playerId ? hotGm.getPersonalState('DEMO', playerId) : null;
    hotGm.destroy();

    if (scene === 'player_suspense_hot') {
      return {
        session: {
          roomCode: 'DEMO',
          role: 'player',
          playerId,
          playerName: 'アリス',
          token: 'demo',
          isHost: false,
        },
        roomState,
        personal,
      };
    }
    return {
      session: {
        roomCode: 'DEMO',
        role: 'monitor',
        playerId: null,
        playerName: 'ゲームマスター',
        token: 'demo',
        isHost: true,
      },
      roomState,
      personal: null,
    };
  }

  if (scene === 'gm_reveal') {
    gm.selectCard('s1', 'DEMO', `t2:${p4Id}`);
    const roomState = gm.getPublicState('DEMO')!;
    gm.destroy();
    return {
      session: {
        roomCode: 'DEMO',
        role: 'monitor',
        playerId: null,
        playerName: 'ゲームマスター',
        token: 'demo',
        isHost: true,
      },
      roomState,
      personal: null,
    };
  }

  if (scene === 'player_challenger') {
    gm.selectCard('s1', 'DEMO', `t2:${p4Id}`);
    const playerId = p1.ok ? p1.playerId : null;
    const roomState = gm.getPublicState('DEMO')!;
    const personal = playerId ? gm.getPersonalState('DEMO', playerId) : null;
    gm.destroy();
    return {
      session: {
        roomCode: 'DEMO',
        role: 'player',
        playerId,
        playerName: 'アリス',
        token: 'demo',
        isHost: false,
      },
      roomState,
      personal,
    };
  }

  if (scene === 'gm_perfect') {
    // Challenger nails all 6 cards -> Act 1 PERFECT!!
    gm.declareAndFlipCard('s1', 'DEMO', `t2:${p3Id}`, 'A');
    gm.declareAndFlipCard('s1', 'DEMO', `t2:${p4Id}`, 'B');
    gm.declareAndFlipCard('s1', 'DEMO', `t2:${p5Id}`, 'B');
    const roomState = gm.getPublicState('DEMO')!;
    gm.destroy();
    return {
      session: {
        roomCode: 'DEMO',
        role: 'monitor',
        playerId: null,
        playerName: 'ゲームマスター',
        token: 'demo',
        isHost: true,
      },
      roomState,
      personal: null,
    };
  }

  if (scene === 'gm_miss') {
    // Challenger misses 4th card -> Act 1 MISS!!
    gm.declareAndFlipCard('s1', 'DEMO', `t2:${p4Id}`, 'A'); // actual B -> MISS!
    const roomState = gm.getPublicState('DEMO')!;
    gm.destroy();
    return {
      session: {
        roomCode: 'DEMO',
        role: 'monitor',
        playerId: null,
        playerName: 'ゲームマスター',
        token: 'demo',
        isHost: true,
      },
      roomState,
      personal: null,
    };
  }

  if (scene === 'gm_fail') {
    // Miss on 4th card (actual A, guess B) -> Act 2 Balancer FAIL (4A : 2B)
    gm.declareAndFlipCard('s1', 'DEMO', `t2:${p4Id}`, 'B');
    gm.revealAllRemainingCards('s1', 'DEMO');
    const roomState = gm.getPublicState('DEMO')!;
    gm.destroy();
    return {
      session: {
        roomCode: 'DEMO',
        role: 'monitor',
        playerId: null,
        playerName: 'ゲームマスター',
        token: 'demo',
        isHost: true,
      },
      roomState,
      personal: null,
    };
  }

  if (scene === 'player_verdict') {
    gm.declareAndFlipCard('s1', 'DEMO', `t2:${p4Id}`, 'A');
    gm.revealAllRemainingCards('s1', 'DEMO');
    const playerId = p2.ok ? p2.playerId : null;
    const roomState = gm.getPublicState('DEMO')!;
    const personal = playerId ? gm.getPersonalState('DEMO', playerId) : null;
    gm.destroy();
    return {
      session: {
        roomCode: 'DEMO',
        role: 'player',
        playerId,
        playerName: 'ボブ',
        token: 'demo',
        isHost: false,
      },
      roomState,
      personal,
    };
  }

  if (scene === 'results') {
    const socketById = new Map<string, string>();
    if (p1.ok) socketById.set(p1.playerId, 's1');
    if (p2.ok) socketById.set(p2.playerId, 's2');
    if (p3.ok) socketById.set(p3.playerId, 's3');
    if (p4.ok) socketById.set(p4.playerId, 's4');
    if (p5.ok) socketById.set(p5.playerId, 's5');

    // Finish Round 1
    gm.declareAndFlipCard('s1', 'DEMO', `t2:${p4Id}`, 'A');
    gm.revealAllRemainingCards('s1', 'DEMO');
    gm.nextRound('host-gm', 'DEMO');

    // Fast-forward Rounds 2..5
    for (let r = 2; r <= 5; r++) {
      gm.proceedFromIntro('host-gm', 'DEMO');
      const st = gm.getPublicState('DEMO')!;
      const rd = st.round!;
      const cSock = socketById.get(rd.challengerId)!;
      const bSock = socketById.get(rd.balancerId)!;
      const rSocks = rd.responderIds.map((id) => socketById.get(id)!);
      gm.submitChallengerChoice(cSock, 'DEMO', `お題${r}-1`, '案A');
      gm.submitBalancerChoice(bSock, 'DEMO', '案B');
      gm.submitChallengerChoice(cSock, 'DEMO', `お題${r}-2`, '案C');
      gm.submitBalancerChoice(bSock, 'DEMO', '案D');
      gm.submitAnswer(rSocks[0], 'DEMO', 'A');
      gm.submitAnswer(rSocks[1], 'DEMO', 'B');
      gm.submitAnswer(rSocks[2], 'DEMO', r % 2 === 0 ? 'A' : 'B');
      gm.submitAnswer(rSocks[0], 'DEMO', 'B');
      gm.submitAnswer(rSocks[1], 'DEMO', 'A');
      gm.submitAnswer(rSocks[2], 'DEMO', r % 2 === 0 ? 'B' : 'A');
      gm.declareAndFlipCard(cSock, 'DEMO', `t1:${rd.responderIds[0]}`, 'A');
      gm.declareAndFlipCard(cSock, 'DEMO', `t1:${rd.responderIds[1]}`, 'A'); // miss on 2nd
      gm.revealAllRemainingCards('host-gm', 'DEMO');
      gm.nextRound('host-gm', 'DEMO');
    }

    const playerId = p1.ok ? p1.playerId : null;
    const roomState = gm.getPublicState('DEMO')!;
    gm.destroy();
    return {
      session: {
        roomCode: 'DEMO',
        role: 'player',
        playerId,
        playerName: 'アリス',
        token: 'demo',
        isHost: true,
      },
      roomState,
      personal: null,
    };
  }

  // gm_balanced: Act 2 Balancer 50:50 SUCCESS!
  gm.declareAndFlipCard('s1', 'DEMO', `t2:${p4Id}`, 'A');
  gm.revealAllRemainingCards('s1', 'DEMO');
  const roomState = gm.getPublicState('DEMO')!;
  gm.destroy();
  return {
    session: {
      roomCode: 'DEMO',
      role: 'monitor',
      playerId: null,
      playerName: 'ゲームマスター',
      token: 'demo',
      isHost: true,
    },
    roomState,
    personal: null,
  };
}
