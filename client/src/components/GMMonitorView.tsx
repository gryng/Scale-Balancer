import React from 'react';
import { ChoiceKey, PublicCard, PublicRoomState } from '../../../shared/types';
import { BalanceScale } from './BalanceScale';
import { TabletopCard } from './TabletopCard';
import { BalancerVerdictShowcase, ChallengerVerdictShowcase } from './VerdictShowcase';

interface GMMonitorViewProps {
  roomState: PublicRoomState;
  isHost: boolean;
  onProceedFromIntro: () => void;
  onSelectCard: (cardId: string | null) => void;
  onDeclareAndFlip: (cardId: string, choice: ChoiceKey) => void;
  onRevealSingleRemaining: (cardId: string) => void;
  onRevealAllRemaining: () => void;
  onNextRound: () => void;
}

const ORGANIC_TILTS = [-2.6, 1.8, -1.4, 2.4, -2.0, 1.5, -1.1, 2.1];

export const GMMonitorView: React.FC<GMMonitorViewProps> = ({
  roomState,
  isHost,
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

  const theme1Cards = round.cards.filter((c) => c.slot === 1);
  const theme2Cards = round.cards.filter((c) => c.slot === 2);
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

  const isTableArenaPhase =
    roomState.phase === 'REVEAL' ||
    roomState.phase === 'CHALLENGER_VERDICT' ||
    roomState.phase === 'ROUND_RESULT';

  const handleCardClick = (card: PublicCard) => {
    if (!isHost || card.revealed || pending) return;
    if (roomState.phase === 'REVEAL' && round.streakActive) {
      onSelectCard(round.selectedCardId === card.cardId ? null : card.cardId);
    } else if (roomState.phase === 'CHALLENGER_VERDICT') {
      onRevealSingleRemaining(card.cardId);
    }
  };

  const renderCardZone = (slot: 1 | 2, cards: PublicCard[]) => {
    const themeObj = slot === 1 ? round.theme1 : round.theme2;
    return (
      <section className="gm-table-zone" aria-label={`テーマ${slot}のカード場`}>
        <div className="gm-zone-plaque">
          <span className="theme-card-kicker">THEME {slot}</span>
          <div style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--ink-primary)' }}>
            {themeObj.themeText}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            <span className="tag tag--a">A: {themeObj.choiceA}</span>
            <span className="tag tag--b">B: {themeObj.choiceB}</span>
          </div>
        </div>

        <div className="gm-zone-cards">
          {cards.map((card, idx) => {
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
                onClick={() => handleCardClick(card)}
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

        {/* TOP EDGE: Wooden Score Coasters Rail (with Live Score Change Pulse!) */}
        <header className="gm-score-rail" aria-label="プレイヤースコア一覧">
          <div className="score-coaster" style={{ background: 'var(--brass-bright)', borderColor: 'var(--ink-primary)' }}>
            <span className="mono" style={{ fontSize: '0.78rem', fontWeight: 800 }}>
              ROUND {round.roundNumber} / {round.totalRounds}
            </span>
          </div>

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
                <span style={{ fontWeight: 800, fontSize: '0.88rem' }}>{p.name}</span>
                {isC && (
                  <span className="tag tag--a" style={{ padding: '2px 8px', fontSize: '0.66rem' }}>
                    挑戦者
                  </span>
                )}
                {isB && (
                  <span className="tag tag--b" style={{ padding: '2px 8px', fontSize: '0.66rem' }}>
                    調整師
                  </span>
                )}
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
        </header>

        {/* PHASE: ROUND_INTRO */}
        {roomState.phase === 'ROUND_INTRO' && (
          <section
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 28,
              position: 'relative',
              zIndex: 2,
            }}
          >
            <div className="gm-phase-banner">
              <span className="hero-eyebrow">ROUND {round.roundNumber} — ROLE DEAL</span>
              <h1 className="gm-phase-title">今回の担当役職が配られました</h1>
            </div>

            <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
              <div className="write-card write-card--a" style={{ width: 250, transform: 'rotate(-3deg)' }}>
                <div className="write-card-inner" style={{ minHeight: 200 }}>
                  <span className="tcard-corner-idx tcard-corner-idx--tl">A</span>
                  <span className="tcard-corner-idx tcard-corner-idx--br">A</span>
                  <span className="write-card-label">挑戦者（連続推理）</span>
                  <div style={{ fontSize: '1.65rem', fontWeight: 800 }}>{round.challengerName}</div>
                  <span style={{ fontSize: '0.76rem', opacity: 0.92, textAlign: 'center' }}>
                    連続正解した枚数が得点
                  </span>
                </div>
              </div>

              <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 700, color: 'var(--ink-secondary)' }}>
                VS
              </span>

              <div className="write-card write-card--b" style={{ width: 250, transform: 'rotate(3deg)' }}>
                <div className="write-card-inner" style={{ minHeight: 200 }}>
                  <span className="tcard-corner-idx tcard-corner-idx--tl">B</span>
                  <span className="tcard-corner-idx tcard-corner-idx--br">B</span>
                  <span className="write-card-label">調整師（50/50狙い）</span>
                  <div style={{ fontSize: '1.65rem', fontWeight: 800 }}>{round.balancerName}</div>
                  <span style={{ fontSize: '0.76rem', opacity: 0.92, textAlign: 'center' }}>
                    合計 {round.targetHalfCount}:{round.targetHalfCount} 達成で +{roomState.config.balancerPoints}点
                  </span>
                </div>
              </div>
            </div>

            <div className="responder-progress-grid">
              <span className="tag tag--brass">回答者（{responders.length}人 × 2テーマ＝{round.totalCards}枚）</span>
              {responders.map((r) => (
                <span key={r.id} className="responder-chip">
                  {r.name}
                </span>
              ))}
            </div>

            {isHost && (
              <button
                type="button"
                id="gm-btn-start-round"
                className="btn btn-primary btn-lg"
                style={{ minWidth: 260 }}
                onClick={onProceedFromIntro}
              >
                テーマ1のカードを配る
              </button>
            )}
          </section>
        )}

        {/* PHASE: THEME 1 & 2 CREATION / ANSWERING */}
        {(roomState.phase === 'THEME1_CHALLENGER' ||
          roomState.phase === 'THEME1_BALANCER' ||
          roomState.phase === 'THEME1_ANSWER' ||
          roomState.phase === 'THEME2_CHALLENGER' ||
          roomState.phase === 'THEME2_BALANCER' ||
          roomState.phase === 'THEME2_ANSWER') && (
          <section
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 24,
              position: 'relative',
              zIndex: 2,
            }}
          >
            {activeThemeSlot === 2 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                <span className="tag">テーマ1（伏せ済み）：{round.theme1.themeText}</span>
                <span className="tag tag--a">A: {round.theme1.choiceA}</span>
                <span className="tag tag--b">B: {round.theme1.choiceB}</span>
              </div>
            )}

            <div className="physical-theme-card" style={{ width: 'min(540px, 100%)' }}>
              <span className="theme-card-kicker">THEME {activeThemeSlot} / 2</span>
              <h1 className="theme-card-heading" style={{ fontSize: 'clamp(1.45rem, 3vw, 2.05rem)' }}>
                {activeTheme.themeText || 'テーマを選定中...'}
              </h1>
            </div>

            <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
              <div
                className="write-card write-card--a"
                style={{
                  width: 245,
                  transform: 'rotate(-2.5deg)',
                  opacity: activeTheme.choiceA ? 1 : 0.72,
                }}
              >
                <div className="write-card-inner" style={{ minHeight: 196 }}>
                  <span className="tcard-corner-idx tcard-corner-idx--tl">A</span>
                  <span className="tcard-corner-idx tcard-corner-idx--br">A</span>
                  <span className="write-card-label">挑戦者：{round.challengerName}</span>
                  <div style={{ fontSize: '1.65rem', fontWeight: 800, textAlign: 'center', wordBreak: 'break-word' }}>
                    {activeTheme.choiceA ?? '記入中…'}
                  </div>
                </div>
              </div>

              <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.45rem', fontWeight: 700, color: 'var(--ink-secondary)' }}>
                VS
              </span>

              <div
                className="write-card write-card--b"
                style={{
                  width: 245,
                  transform: 'rotate(2.5deg)',
                  opacity: activeTheme.choiceB ? 1 : 0.72,
                }}
              >
                <div className="write-card-inner" style={{ minHeight: 196 }}>
                  <span className="tcard-corner-idx tcard-corner-idx--tl">B</span>
                  <span className="tcard-corner-idx tcard-corner-idx--br">B</span>
                  <span className="write-card-label">調整師：{round.balancerName}</span>
                  <div style={{ fontSize: '1.65rem', fontWeight: 800, textAlign: 'center', wordBreak: 'break-word' }}>
                    {activeTheme.choiceB ?? (activeTheme.choiceA ? '対抗案を記入中…' : '待機中')}
                  </div>
                </div>
              </div>
            </div>

            {(roomState.phase === 'THEME1_ANSWER' || roomState.phase === 'THEME2_ANSWER') && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                <span className="hero-eyebrow">
                  回答カード提出状況（{activeTheme.answeredPlayerIds.length} / {round.responderIds.length}）
                </span>
                <div className="responder-progress-grid">
                  {responders.map((r) => {
                    const done = activeTheme.answeredPlayerIds.includes(r.id);
                    return (
                      <div
                        key={r.id}
                        className={`responder-chip ${done ? 'responder-chip--done' : ''}`}
                        style={{ padding: '10px 18px', fontSize: '0.92rem' }}
                      >
                        <span>{done ? '🃏' : '⏳'}</span>
                        <span>{r.name}</span>
                        <span>{done ? '伏せ完了' : '手札を選択中…'}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* PHASE: REVEAL, CHALLENGER_VERDICT (Act 1), & ROUND_RESULT (Act 2) */}
        {isTableArenaPhase && (
          <div className="gm-table-arena">
            {/* LEFT TABLE WING: Theme 1 Cards */}
            {renderCardZone(1, theme1Cards)}

            {/* CENTER TABLE STAGE */}
            <section className="gm-center-stage" aria-label="中央の天秤と進行ステージ">
              {/* During REVEAL: Giant Hero Streak Counter sits proudly above the 3D Scale */}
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
                        挑戦者：{round.challengerName}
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
                  <span className="tag tag--brass">🥁 カードをめくっています…！</span>
                  <div style={{ fontSize: '1.12rem', fontWeight: 800 }}>
                    {pending.playerName} さんのテーマ{pending.slot}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: '0.84rem', fontWeight: 700 }}>挑戦者の宣言：</span>
                    <span
                      className={`tag ${pending.predictedChoice === 'A' ? 'tag--a' : 'tag--b'}`}
                      style={{ fontSize: '0.94rem', padding: '5px 14px' }}
                    >
                      {pending.predictedChoice}「{getChoiceText(pending.slot, pending.predictedChoice)}」
                    </span>
                  </div>
                </div>
              )}

              {/* REVEAL: Active Card Declaration */}
              {roomState.phase === 'REVEAL' && !pending && selectedCard && selectedTheme && (
                <div className="table-action-plaque">
                  <div style={{ fontSize: '0.98rem', fontWeight: 800 }}>
                    {selectedCard.playerName} さん ／ テーマ{selectedCard.slot}「{selectedTheme.themeText}」
                  </div>
                  {isHost ? (
                    <div style={{ display: 'flex', gap: 10, width: '100%', flexWrap: 'wrap', justifyContent: 'center' }}>
                      <button
                        type="button"
                        id="btn-declare-a"
                        className="btn btn-choice-a"
                        style={{ flex: 1, minWidth: 150 }}
                        onClick={() => onDeclareAndFlip(selectedCard.cardId, 'A')}
                      >
                        A「{selectedTheme.choiceA}」宣言！
                      </button>
                      <button
                        type="button"
                        id="btn-declare-b"
                        className="btn btn-choice-b"
                        style={{ flex: 1, minWidth: 150 }}
                        onClick={() => onDeclareAndFlip(selectedCard.cardId, 'B')}
                      >
                        B「{selectedTheme.choiceB}」宣言！
                      </button>
                    </div>
                  ) : (
                    <p className="field-hint">
                      挑戦者（{round.challengerName}）が宣言しようとしています…
                    </p>
                  )}
                </div>
              )}

              {/* ACT 1: CHALLENGER VERDICT (PERFECT!! or MISS! + Challenger Score Roll!) */}
              {roomState.phase === 'CHALLENGER_VERDICT' && (
                <ChallengerVerdictShowcase
                  round={round}
                  canProceed={isHost}
                  onProceedToBalancer={onRevealAllRemaining}
                />
              )}

              {/* ACT 2: BALANCER 50:50 VERDICT (SUCCESS!! or FAIL! + Balancer Score Roll!) */}
              {roomState.phase === 'ROUND_RESULT' && (
                <BalancerVerdictShowcase
                  round={round}
                  isHost={isHost}
                  isFinalRound={isFinalRound}
                  onNextRound={onNextRound}
                />
              )}
            </section>

            {/* RIGHT TABLE WING: Theme 2 Cards */}
            {renderCardZone(2, theme2Cards)}
          </div>
        )}
      </div>
    </main>
  );
};
