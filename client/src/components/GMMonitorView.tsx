import React, { useEffect, useState } from 'react';
import { ChoiceKey, PublicCard, PublicRoomState } from '../../../shared/types';
import { getPhaseGuide } from '../utils/gameFlow';
import { BalanceScale } from './BalanceScale';
import { RevealSuspenseOverlay } from './RevealSuspenseOverlay';
import { TabletopCard } from './TabletopCard';
import {
  BalancerVerdictShowcase,
  ChallengerVerdictShowcase,
  RemainingRevealBanner,
} from './VerdictShowcase';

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
  const [justCorrectStreak, setJustCorrectStreak] = useState<number | null>(null);
  const lastRevealedId = round?.lastRevealedCardId ?? null;
  const lastRevealedIsCorrect =
    lastRevealedId && round
      ? round.cards.find((c) => c.cardId === lastRevealedId)?.isCorrect ?? null
      : null;

  useEffect(() => {
    if (
      roomState.phase !== 'REVEAL' ||
      !lastRevealedId ||
      lastRevealedIsCorrect !== true ||
      !round?.streakCount
    ) {
      return;
    }
    setJustCorrectStreak(round.streakCount);
    const t = setTimeout(() => setJustCorrectStreak(null), 1300);
    return () => clearTimeout(t);
  }, [roomState.phase, lastRevealedId, lastRevealedIsCorrect, round?.streakCount]);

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
  const unrevealedCount = round.cards.filter((c) => !c.revealed).length;
  const pending = round.pendingReveal;
  const pendingTheme =
    pending?.slot === 1 ? round.theme1 : pending?.slot === 2 ? round.theme2 : null;
  const isMatchPoint = Boolean(
    pending && unrevealedCount === 1 && pending.streakBefore > 0
  );
  const suspenseTier: 0 | 1 | 2 | 3 = pending
    ? isMatchPoint || pending.streakBefore >= 3
      ? 3
      : (Math.min(pending.streakBefore, 2) as 0 | 1 | 2)
    : 0;

  const remainingReveal = round.remainingReveal;
  const remainingTier: 0 | 1 | 2 | 3 = remainingReveal
    ? remainingReveal.tension === 'reach' || remainingReveal.tension === 'overweight'
      ? 3
      : remainingReveal.tension === 'normal'
        ? 1
        : 0
    : 0;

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

  const isSetupPhase =
    roomState.phase === 'THEME1_CHALLENGER' ||
    roomState.phase === 'THEME1_BALANCER' ||
    roomState.phase === 'THEME2_CHALLENGER' ||
    roomState.phase === 'THEME2_BALANCER';
  const isAnswering =
    roomState.phase === 'THEME1_ANSWER' || roomState.phase === 'THEME2_ANSWER';

  const handleAnswerTileClick = (card: PublicCard) => {
    if (!isHost || card.revealed || pending || remainingReveal) return;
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
            const isRemainingTarget = remainingReveal?.activeCardId === card.cardId;
            const isCardSuspense = isSuspense || isRemainingTarget;
            const isSelected = !isCardSuspense && round.selectedCardId === card.cardId;
            const interactive =
              isHost &&
              !card.revealed &&
              !pending &&
              !remainingReveal &&
              (roomState.phase === 'REVEAL' || roomState.phase === 'CHALLENGER_VERDICT');
            const tilt = ORGANIC_TILTS[(slot * 3 + idx) % ORGANIC_TILTS.length];
            return (
              <TabletopCard
                key={card.cardId}
                card={card}
                choiceAText={themeObj.choiceA ?? 'A'}
                choiceBText={themeObj.choiceB ?? 'B'}
                isSelected={isSelected}
                isSuspense={isCardSuspense}
                suspenseTier={isSuspense ? suspenseTier : isRemainingTarget ? remainingTier : 0}
                suspenseDurationMs={
                  isSuspense
                    ? pending?.durationMs
                    : isRemainingTarget
                      ? remainingReveal?.durationMs
                      : undefined
                }
                suspenseLabel={
                  isRemainingTarget &&
                  remainingReveal?.tension === 'reach' &&
                  unrevealedCount === 1
                    ? '運命の1枚…'
                    : undefined
                }
                justRevealed={
                  card.revealed &&
                  round.lastRevealedCardId === card.cardId &&
                  (roomState.phase === 'REVEAL' || roomState.phase === 'CHALLENGER_VERDICT')
                }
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

        {/* MINIMAL INTEGRATED TOP BAR */}
        <header className="gm-topbar">
          <div className="gm-topbar-left">
            <span className="gm-room-round-pill">
              <span aria-hidden="true">⚖</span>
              <span className="mono">{roomState.roomCode}</span>
              <span className="gm-pill-dot" aria-hidden="true">·</span>
              <span>ROUND {round.roundNumber}/{round.totalRounds}</span>
            </span>
          </div>

          <span className={`gm-stage-pill gm-stage-pill--${phaseGuide.accent}`}>
            {phaseGuide.stageLabel}
          </span>

          <button
            type="button"
            id="btn-open-menu"
            className="game-hud-menu-btn"
            onClick={onOpenMenu}
            aria-label="メニューを開く"
          >
            ☰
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

        {/* ==================== ROUND_INTRO ==================== */}
        {roomState.phase === 'ROUND_INTRO' && (
          <section className="gm-center-body">
            <h1 className="gm-round-ceremony-title">ROUND {round.roundNumber}</h1>

            <div className="gm-role-trio">
              <div className="gm-role-poster gm-role-poster--a">
                <span className="gm-role-poster-badge">🔥 挑戦者</span>
                <div className="gm-role-poster-name">{round.challengerName}</div>
                <p className="gm-role-poster-desc">選択肢Aを決め、連続正解を狙う</p>
              </div>

              <span className="gm-vs-medallion" aria-hidden="true">VS</span>

              <div className="gm-role-poster gm-role-poster--b">
                <span className="gm-role-poster-badge">⚖ 調整師</span>
                <div className="gm-role-poster-name">{round.balancerName}</div>
                <p className="gm-role-poster-desc">
                  合計 <strong>{round.targetHalfCount}:{round.targetHalfCount}</strong> で +{roomState.config.balancerPoints}点
                </p>
              </div>
            </div>

            <div className="gm-responders-strip">
              <span className="tag tag--brass">✋ 回答者</span>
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
                style={{ minWidth: 260 }}
                onClick={onProceedFromIntro}
              >
                秘密のお題づくりをはじめる ▶
              </button>
            ) : (
              <p className="wait-whisper">{round.challengerName} の開始待ち…</p>
            )}
          </section>
        )}

        {/* ==================== SECRET PIPELINED SETUP (ZERO SPOILERS) ==================== */}
        {isSetupPhase && (
          <section className="gm-center-body" aria-label="秘密のお題づくり進捗">
            <div className="gm-secret-header">
              <div className="gm-secret-lock" aria-hidden="true">🔒</div>
              <h1 className="gm-secret-title">秘密のお題づくり</h1>
              <p className="gm-secret-sub">お題 1・2 がすべて揃うまで秘密です！</p>
            </div>

            <div className="gm-secret-grid">
              {[
                { slot: 1 as const, data: round.theme1 },
                { slot: 2 as const, data: round.theme2 },
              ].map(({ slot, data }) => {
                const aDone = Boolean(data.choiceA);
                const bDone = Boolean(data.choiceB);
                const aActive = !aDone && (slot === 1 || Boolean(round.theme1.choiceA));
                const bActive = aDone && !bDone && (slot === 1 || Boolean(round.theme1.choiceB));
                return (
                  <div key={slot} className="gm-secret-card">
                    <div className="gm-secret-card-head">
                      <span className="theme-card-kicker">お題 {slot}</span>
                      <span className="gm-secret-card-state">
                        {aDone && bDone ? '✓ 準備完了' : 'ひみつ'}
                      </span>
                    </div>

                    <div className="gm-secret-slots">
                      <div
                        className={[
                          'gm-secret-slot',
                          'gm-secret-slot--a',
                          aDone
                            ? 'gm-secret-slot--done'
                            : aActive
                              ? 'gm-secret-slot--active'
                              : 'gm-secret-slot--wait',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        <div className="gm-secret-slot-who">
                          <span className="gm-choice-letter">A</span>
                          <span>🔥 {round.challengerName}</span>
                        </div>
                        <span className="gm-secret-slot-status">
                          {aDone ? '🔒 決定済み' : aActive ? '作成中…' : 'お題1のあと'}
                        </span>
                      </div>

                      <div
                        className={[
                          'gm-secret-slot',
                          'gm-secret-slot--b',
                          bDone
                            ? 'gm-secret-slot--done'
                            : bActive
                              ? 'gm-secret-slot--active'
                              : 'gm-secret-slot--wait',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        <div className="gm-secret-slot-who">
                          <span className="gm-choice-letter">B</span>
                          <span>⚖ {round.balancerName}</span>
                        </div>
                        <span className="gm-secret-slot-status">
                          {bDone ? '🔒 決定済み' : bActive ? '作成中…' : 'A待ち'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="gm-responders-strip">
              <span className="tag tag--brass">✋ 回答者</span>
              {responders.map((r) => (
                <span key={r.id} className="responder-chip">
                  {r.name}
                </span>
              ))}
              <span className="gm-secret-ready-hint">2つ揃い次第スタート！</span>
            </div>
          </section>
        )}

        {/* ==================== THEME 1 & 2 ANSWERING STAGE ==================== */}
        {isAnswering && (
          <section className="gm-center-body">
            {activeThemeSlot === 2 && (
              <div className="prev-theme-pill">
                <span className="tag">お題1</span>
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
              <div className="gm-choice-board gm-choice-board--a">
                <div className="gm-choice-board-head">
                  <span className="gm-choice-letter">A</span>
                  <span>{round.challengerName}</span>
                </div>
                <div className="gm-choice-board-value">
                  {activeTheme.choiceA ?? '考え中…'}
                </div>
              </div>

              <span className="gm-vs-medallion" aria-hidden="true">VS</span>

              <div className="gm-choice-board gm-choice-board--b">
                <div className="gm-choice-board-head">
                  <span className="gm-choice-letter">B</span>
                  <span>{round.balancerName}</span>
                </div>
                <div className="gm-choice-board-value">
                  {activeTheme.choiceB ?? '考え中…'}
                </div>
              </div>
            </div>

            <div className="gm-answer-progress-box">
              <span className="hero-eyebrow">
                {activeTheme.answeredPlayerIds.length} / {round.responderIds.length} 人が回答済み
              </span>
              <div className="responder-progress-grid">
                {responders.map((r) => {
                  const done = activeTheme.answeredPlayerIds.includes(r.id);
                  return (
                    <div
                      key={r.id}
                      className={`responder-chip ${done ? 'responder-chip--done' : ''}`}
                      style={{ padding: '8px 16px', fontSize: '0.9rem' }}
                    >
                      <span>{done ? '✓' : '·'}</span>
                      <span>{r.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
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

              {/* REVEAL: Brief Correct-Streak Payoff Burst */}
              {roomState.phase === 'REVEAL' && !pending && justCorrectStreak !== null && (
                <div
                  className={`correct-payoff-toast ${
                    justCorrectStreak >= 3 ? 'correct-payoff-toast--hot' : ''
                  }`}
                  role="status"
                  aria-live="polite"
                >
                  ✨ 正解！！ {justCorrectStreak}問連続！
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

              {/* ACT 1: CHALLENGER VERDICT / SEQUENTIAL 50:50 REVEAL */}
              {roomState.phase === 'CHALLENGER_VERDICT' &&
                (remainingReveal ? (
                  <RemainingRevealBanner round={round} />
                ) : (
                  <ChallengerVerdictShowcase
                    round={round}
                    canProceed={isHost}
                    onProceedToBalancer={onRevealAllRemaining}
                  />
                ))}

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

      {/* Escalating 3D Peel-Tease-Hold Suspense Spotlight */}
      {roomState.phase === 'REVEAL' && pending && (
        <RevealSuspenseOverlay
          pending={pending}
          themeText={pendingTheme?.themeText ?? ''}
          predictedText={getChoiceText(pending.slot, pending.predictedChoice)}
          isMatchPoint={isMatchPoint}
          isHost={isHost}
        />
      )}
    </main>
  );
};
