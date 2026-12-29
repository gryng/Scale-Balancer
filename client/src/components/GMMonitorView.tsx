import React from 'react';
import { ChoiceKey, PublicCard, PublicRoomState } from '../../../shared/types';
import { getPhaseGuide, ROUND_STEPS } from '../utils/gameFlow';
import { BalanceScale } from './BalanceScale';
import { TabletopCard } from './TabletopCard';
import { BalancerVerdictShowcase, ChallengerVerdictShowcase } from './VerdictShowcase';

interface GMMonitorViewProps {
  roomState: PublicRoomState;
  isHost: boolean;
  onOpenMenu: () => void;
  onProceedFromIntro: () => void;
  onSelectCard: (cardId: string | null) => void;
  onDeclareAndFlip: (cardId: string, choice: ChoiceKey) => void;
  onRevealSingleRemaining: (cardId: string) => void;
  onRevealAllRemaining: () => void;
  onNextRound: () => void;
}

const ORGANIC_TILTS = [-2.2, 1.6, -1.2, 2.0, -1.8, 1.4, -1.0, 1.8];

export const GMMonitorView: React.FC<GMMonitorViewProps> = ({
  roomState,
  isHost,
  onOpenMenu,
  onProceedFromIntro,
  onSelectCard,
  onDeclareAndFlip,
  onRevealSingleRemaining,
  onRevealAllRemaining,
  onNextRound,
}) => {
  const round = roomState.round;
  if (!round) return null;

  const responders = roomState.players.filter((p) => round.responderIds.includes(p.id));
  const sortedPlayers = [...roomState.players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.maxStreak - a.maxStreak;
  });

  const activeThemeSlot =
    roomState.phase === 'THEME2_CHALLENGER' ||
    roomState.phase === 'THEME2_BALANCER' ||
    roomState.phase === 'THEME2_ANSWER'
      ? 2
      : 1;
  const activeTheme = activeThemeSlot === 1 ? round.theme1 : round.theme2;
  const isFinalRound = roomState.currentRound >= roomState.totalRounds;

  const theme1Answers = round.cards.filter((c) => c.slot === 1);
  const theme2Answers = round.cards.filter((c) => c.slot === 2);
  const pending = round.pendingReveal;

  const selectedCard: PublicCard | null =
    round.selectedCardId
      ? round.cards.find((c) => c.cardId === round.selectedCardId) ?? null
      : null;
  const selectedTheme =
    selectedCard?.slot === 1 ? round.theme1 : selectedCard?.slot === 2 ? round.theme2 : null;

  const lastRevealedCard = round.lastRevealedCardId
    ? round.cards.find((c) => c.cardId === round.lastRevealedCardId) ?? null
    : null;

  const getChoiceText = (slot: 1 | 2, choice: ChoiceKey | null) => {
    if (!choice) return '';
    const t = slot === 1 ? round.theme1 : round.theme2;
    return choice === 'A' ? t.choiceA ?? 'A' : t.choiceB ?? 'B';
  };

  const phaseGuide = getPhaseGuide(roomState);

  const isTableArenaPhase =
    roomState.phase === 'REVEAL' ||
    roomState.phase === 'CHALLENGER_VERDICT' ||
    roomState.phase === 'ROUND_RESULT';

  const isChallengerTyping =
    roomState.phase === 'THEME1_CHALLENGER' || roomState.phase === 'THEME2_CHALLENGER';
  const isBalancerTyping =
    roomState.phase === 'THEME1_BALANCER' || roomState.phase === 'THEME2_BALANCER';
  const isAnswering =
    roomState.phase === 'THEME1_ANSWER' || roomState.phase === 'THEME2_ANSWER';

  const handleAnswerTileClick = (card: PublicCard) => {
    if (!isHost || card.revealed || pending) return;
    if (roomState.phase === 'REVEAL' && round.streakActive) {
      onSelectCard(round.selectedCardId === card.cardId ? null : card.cardId);
    } else if (roomState.phase === 'CHALLENGER_VERDICT') {
      onRevealSingleRemaining(card.cardId);
    }
  };

  const renderAnswerZone = (slot: 1 | 2, answers: PublicCard[]) => {
    const themeObj = slot === 1 ? round.theme1 : round.theme2;
    return (
      <section className="gm-table-zone" aria-label={`お題${slot}のみんなの答え`}>
        <div className="gm-zone-plaque">
          <span className="theme-card-kicker">お題 {slot}</span>
          <div className="gm-zone-theme-text">{themeObj.themeText}</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            <span className="tag tag--a">A: {themeObj.choiceA}</span>
            <span className="tag tag--b">B: {themeObj.choiceB}</span>
          </div>
        </div>

        <div className="gm-zone-cards">
          {answers.map((card, idx) => {
            const isSuspense = pending?.cardId === card.cardId;
            const isSelected = !isSuspense && round.selectedCardId === card.cardId;
            const interactive =
              isHost &&
              !card.revealed &&
              !pending &&
              (roomState.phase === 'REVEAL' || roomState.phase === 'CHALLENGER_VERDICT');
            const tilt = ORGANIC_TILTS[(slot * 3 + idx) % ORGANIC_TILTS.length];
            return (
              <TabletopCard
                key={card.cardId}
                card={card}
                choiceAText={themeObj.choiceA ?? 'A'}
                choiceBText={themeObj.choiceB ?? 'B'}
                isSelected={isSelected}
                isSuspense={isSuspense}
                interactive={interactive}
                tiltDeg={tilt}
                onClick={() => handleAnswerTileClick(card)}
              />
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <main className="tabletop-wood-frame">
      <div className="tabletop-mat">
        <span className="mat-corner-pin mat-corner-pin--tl" aria-hidden="true" />
        <span className="mat-corner-pin mat-corner-pin--tr" aria-hidden="true" />
        <span className="mat-corner-pin mat-corner-pin--bl" aria-hidden="true" />
        <span className="mat-corner-pin mat-corner-pin--br" aria-hidden="true" />

        {/* INTEGRATED TOP BAR: Brand + 5-Step Progress + Menu (Zero overlap at any screen size!) */}
        <header className="gm-topbar">
          <div className="gm-topbar-left">
            <div className="brand-pill">
              <span className="brand-emblem" aria-hidden="true">⚖</span>
              <span className="brand-title">SCALE BALANCER</span>
              <span className="room-chip">{roomState.roomCode}</span>
            </div>
            <div className="gm-round-badge">
              ROUND {round.roundNumber} / {round.totalRounds}
            </div>
          </div>

          <nav className="step-rail" aria-label="ラウンド進行ステップ">
            {ROUND_STEPS.map((s) => {
              const state =
                s.index < phaseGuide.stepIndex
                  ? 'done'
                  : s.index === phaseGuide.stepIndex
                    ? 'active'
                    : 'upcoming';
              return (
                <div key={s.index} className={`step-node step-node--${state}`}>
                  <span className="step-dot">{state === 'done' ? '✓' : s.index}</span>
                  <span className="step-label">{s.shortLabel}</span>
                </div>
              );
            })}
          </nav>

          <button
            type="button"
            id="btn-open-menu"
            className="menu-trigger"
            onClick={onOpenMenu}
            aria-label="メニューを開く"
          >
            <span>MENU</span>
            <span aria-hidden="true">☰</span>
          </button>
        </header>

        {/* SCORE COASTERS RAIL */}
        <div className="gm-score-rail" aria-label="プレイヤースコア一覧">
          {sortedPlayers.map((p) => {
            const isC = p.id === round.challengerId;
            const isB = p.id === round.balancerId;

            let liveDelta: number | null = null;
            if (roomState.phase === 'CHALLENGER_VERDICT' && isC && round.challengerVerdict) {
              liveDelta = round.challengerVerdict.earnedPoints;
            } else if (roomState.phase === 'ROUND_RESULT' && round.balancerVerdict) {
              if (isB && round.balancerVerdict.delta !== 0) {
                liveDelta = round.balancerVerdict.delta;
              } else if (isC && round.balancerVerdict.challengerPenaltyDelta !== 0) {
                liveDelta = round.balancerVerdict.challengerPenaltyDelta;
              }
            }

            const showPulse = liveDelta !== null && liveDelta !== 0;

            return (
              <div
                key={p.id}
                className={[
                  'score-coaster',
                  isC ? 'score-coaster--challenger' : '',
                  isB ? 'score-coaster--balancer' : '',
                  showPulse ? 'score-coaster--pulse' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <span className={`status-dot ${p.connected ? '' : 'status-dot--off'}`} />
                <span className="coaster-name">{p.name}</span>
                {isC && <span className="tag tag--a coaster-role-tag">🔥 挑戦者</span>}
                {isB && <span className="tag tag--b coaster-role-tag">⚖ 調整師</span>}
                <span className="coaster-pts">{p.score}</span>
                {showPulse && (
                  <span
                    className={`coaster-delta-tag ${liveDelta! < 0 ? 'coaster-delta-tag--down' : ''}`}
                  >
                    {liveDelta! > 0 ? `+${liveDelta}` : liveDelta}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* GM MC NARRATION BANNER (Guides the room step by step!) */}
        {!isTableArenaPhase && (
          <div className={`gm-mc-banner gm-mc-banner--${phaseGuide.accent}`} role="status">
            <span className="gm-mc-icon" aria-hidden="true">🎙</span>
            <div className="gm-mc-texts">
              <div className="gm-mc-headline">{phaseGuide.gmHeadline}</div>
              <div className="gm-mc-sub">{phaseGuide.gmSubtext}</div>
            </div>
          </div>
        )}

        {/* ==================== STEP 1: ROUND_INTRO (ROUND X CEREMONY) ==================== */}
        {roomState.phase === 'ROUND_INTRO' && (
          <section className="gm-center-body">
            <div className="gm-round-ceremony">
              <span className="gm-round-ceremony-kicker">GAME MASTER ANNOUNCEMENT</span>
              <h1 className="gm-round-ceremony-title">ROUND {round.roundNumber}</h1>
            </div>

            <div className="gm-role-trio">
              <div className="gm-role-poster gm-role-poster--a">
                <span className="gm-role-poster-badge">🔥 挑戦者（選択肢A）</span>
                <div className="gm-role-poster-name">{round.challengerName}</div>
                <p className="gm-role-poster-desc">
                  お題の「選択肢A」を決め、最後にみんなの答えを連続で当てよう！
                </p>
              </div>

              <span className="gm-vs-medallion" aria-hidden="true">VS</span>

              <div className="gm-role-poster gm-role-poster--b">
                <span className="gm-role-poster-badge">⚖ 調整師（選択肢B）</span>
                <div className="gm-role-poster-name">{round.balancerName}</div>
                <p className="gm-role-poster-desc">
                  対抗の「選択肢B」で、2問合計 <strong>{round.targetHalfCount}:{round.targetHalfCount}（半々）</strong> にすれば +{roomState.config.balancerPoints}点！
                </p>
              </div>
            </div>

            <div className="gm-responders-strip">
              <span className="tag tag--brass">
                ✋ 回答者（{responders.length}人 × 2問 ＝ 合計 {round.totalCards}個）
              </span>
              {responders.map((r) => (
                <span key={r.id} className="responder-chip">
                  {r.name}
                </span>
              ))}
            </div>

            {isHost ? (
              <button
                type="button"
                id="gm-btn-start-round"
                className="btn btn-primary btn-lg"
                style={{ minWidth: 280 }}
                onClick={onProceedFromIntro}
              >
                お題1をはじめる ▶
              </button>
            ) : (
              <p className="field-hint" style={{ fontWeight: 700 }}>
                挑戦者（{round.challengerName}）が「お題1をはじめる」を押すと進行します
              </p>
            )}
          </section>
        )}

        {/* ==================== STEP 2 & 3: THEME 1 & 2 CREATION / ANSWERING ==================== */}
        {(isChallengerTyping || isBalancerTyping || isAnswering) && (
          <section className="gm-center-body">
            {activeThemeSlot === 2 && (
              <div className="prev-theme-pill">
                <span className="tag">お題1（回答完了・ひみつ）</span>
                <span>{round.theme1.themeText}</span>
                <span className="tag tag--a">A: {round.theme1.choiceA}</span>
                <span className="tag tag--b">B: {round.theme1.choiceB}</span>
              </div>
            )}

            <div className="physical-theme-card gm-theme-board">
              <span className="theme-card-kicker">お題 {activeThemeSlot} / 2</span>
              <h1 className="theme-card-heading gm-theme-heading">
                {activeTheme.themeText || 'お題を選定中…'}
              </h1>
            </div>

            <div className="gm-choices-duel">
              <div
                className={[
                  'gm-choice-board',
                  'gm-choice-board--a',
                  isChallengerTyping ? 'gm-choice-board--active' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <div className="gm-choice-board-head">
                  <span className="gm-choice-letter">A</span>
                  <span>挑戦者：{round.challengerName}</span>
                  {isChallengerTyping && <span className="gm-typing-pill">入力中…</span>}
                </div>
                <div className="gm-choice-board-value">
                  {activeTheme.choiceA ?? '選択肢Aを考え中…'}
                </div>
              </div>

              <span className="gm-vs-medallion" aria-hidden="true">VS</span>

              <div
                className={[
                  'gm-choice-board',
                  'gm-choice-board--b',
                  isBalancerTyping ? 'gm-choice-board--active' : '',
                  !activeTheme.choiceA && !activeTheme.choiceB ? 'gm-choice-board--dim' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <div className="gm-choice-board-head">
                  <span className="gm-choice-letter">B</span>
                  <span>調整師：{round.balancerName}</span>
                  {isBalancerTyping && <span className="gm-typing-pill">入力中…</span>}
                </div>
                <div className="gm-choice-board-value">
                  {activeTheme.choiceB ?? (activeTheme.choiceA ? '対抗案を考え中…' : '選択肢Aの決定待ち')}
                </div>
              </div>
            </div>

            {isAnswering && (
              <div className="gm-answer-progress-box">
                <span className="hero-eyebrow">
                  みんなの回答状況（{activeTheme.answeredPlayerIds.length} / {round.responderIds.length}人）
                </span>
                <div className="responder-progress-grid">
                  {responders.map((r) => {
                    const done = activeTheme.answeredPlayerIds.includes(r.id);
                    return (
                      <div
                        key={r.id}
                        className={`responder-chip ${done ? 'responder-chip--done' : ''}`}
                        style={{ padding: '9px 16px', fontSize: '0.9rem' }}
                      >
                        <span>{done ? '✅' : '⏳'}</span>
                        <span>{r.name}</span>
                        <span>{done ? '回答済み' : '考え中…'}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* ==================== STEP 4 & 5: REVEAL, ACT 1 VERDICT, & ACT 2 VERDICT ==================== */}
        {isTableArenaPhase && (
          <div className="gm-table-arena">
            {/* LEFT WING: Theme 1 Answers */}
            {renderAnswerZone(1, theme1Answers)}

            {/* CENTER STAGE: Streak Hero + 3D Scale + Action/Verdict */}
            <section className="gm-center-stage" aria-label="中央の天秤と進行ステージ">
              {roomState.phase === 'REVEAL' && (
                <div className="gm-phase-banner">
                  <div
                    className={[
                      'gm-streak-hero',
                      round.streakCount >= 3 ? 'gm-streak-hero--hot' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <div className="gm-streak-hero-meta">
                      <span className="gm-streak-hero-kicker">
                        🔥 挑戦者：{round.challengerName}
                      </span>
                      <span className="gm-streak-hero-label">
                        {round.streakCount >= 3 ? '🔥 連続正解' : '連続正解'}
                      </span>
                    </div>
                    <div className="gm-streak-hero-num-wrap">
                      <span className="gm-streak-hero-num">{round.streakCount}</span>
                      <span className="gm-streak-hero-unit">問</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Cute Low-Poly 3D Balance Scale */}
              <BalanceScale
                countA={round.revealedCountA}
                countB={round.revealedCountB}
                targetHalfCount={round.targetHalfCount}
                totalCards={round.totalCards}
                allRevealed={roomState.phase === 'ROUND_RESULT'}
                overweightPenaltyTarget={round.overweightPenaltyTarget}
                lastRevealedChoice={lastRevealedCard?.actualChoice ?? null}
                lastRevealedKey={round.lastRevealedCardId}
              />

              {/* REVEAL: Drumroll Suspense */}
              {roomState.phase === 'REVEAL' && pending && (
                <div className="table-action-plaque" role="status" aria-live="polite">
                  <span className="tag tag--brass">🥁 答えをオープンしています…！</span>
                  <div style={{ fontSize: '1.06rem', fontWeight: 800 }}>
                    {pending.playerName} さん（お題{pending.slot}）
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>挑戦者の予想：</span>
                    <span
                      className={`tag ${pending.predictedChoice === 'A' ? 'tag--a' : 'tag--b'}`}
                      style={{ fontSize: '0.92rem', padding: '5px 14px' }}
                    >
                      {pending.predictedChoice}「{getChoiceText(pending.slot, pending.predictedChoice)}」
                    </span>
                  </div>
                </div>
              )}

              {/* REVEAL: Active Answer Declaration */}
              {roomState.phase === 'REVEAL' && !pending && selectedCard && selectedTheme && (
                <div className="table-action-plaque">
                  <div style={{ fontSize: '0.94rem', fontWeight: 800 }}>
                    {selectedCard.playerName} さん ／ お題{selectedCard.slot}「{selectedTheme.themeText}」
                  </div>
                  {isHost ? (
                    <div style={{ display: 'flex', gap: 10, width: '100%', flexWrap: 'wrap', justifyContent: 'center' }}>
                      <button
                        type="button"
                        id="btn-declare-a"
                        className="btn btn-choice-a"
                        style={{ flex: 1, minWidth: 140 }}
                        onClick={() => onDeclareAndFlip(selectedCard.cardId, 'A')}
                      >
                        A「{selectedTheme.choiceA}」と予想！
                      </button>
                      <button
                        type="button"
                        id="btn-declare-b"
                        className="btn btn-choice-b"
                        style={{ flex: 1, minWidth: 140 }}
                        onClick={() => onDeclareAndFlip(selectedCard.cardId, 'B')}
                      >
                        B「{selectedTheme.choiceB}」と予想！
                      </button>
                    </div>
                  ) : (
                    <p className="field-hint">
                      挑戦者（{round.challengerName}）が予想を宣言しようとしています…
                    </p>
                  )}
                </div>
              )}

              {/* REVEAL: Gentle GM Prompt when no answer is selected yet */}
              {roomState.phase === 'REVEAL' && !pending && !selectedCard && (
                <div className="gm-reveal-hint-pill">
                  🎙 挑戦者「{round.challengerName}」は、左右の伏せられた答えから1つ選んで予想しよう！
                </div>
              )}

              {/* ACT 1: CHALLENGER VERDICT */}
              {roomState.phase === 'CHALLENGER_VERDICT' && (
                <ChallengerVerdictShowcase
                  round={round}
                  canProceed={isHost}
                  onProceedToBalancer={onRevealAllRemaining}
                />
              )}

              {/* ACT 2: BALANCER 50:50 VERDICT */}
              {roomState.phase === 'ROUND_RESULT' && (
                <BalancerVerdictShowcase
                  round={round}
                  isHost={isHost}
                  isFinalRound={isFinalRound}
                  onNextRound={onNextRound}
                />
              )}
            </section>

            {/* RIGHT WING: Theme 2 Answers */}
            {renderAnswerZone(2, theme2Answers)}
          </div>
        )}
      </div>
    </main>
  );
};
