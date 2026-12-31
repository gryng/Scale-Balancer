import React, { useEffect, useState } from 'react';
import {
  ChoiceKey,
  PersonalState,
  PlayerRole,
  PublicCard,
  PublicRoomState,
} from '../../../shared/types';
import { getPhaseGuide, getRoleMeta } from '../utils/gameFlow';
import { BalanceScale } from './BalanceScale';
import { RevealSuspenseOverlay } from './RevealSuspenseOverlay';
import { TabletopCard } from './TabletopCard';
import { BalancerVerdictShowcase, ChallengerVerdictShowcase } from './VerdictShowcase';

interface PlayerGameViewProps {
  roomState: PublicRoomState;
  personal: PersonalState | null;
  myPlayerId: string | null;
  isHost: boolean;
  onOpenMenu: () => void;
  onProceedFromIntro: () => void;
  onRerollTheme: () => void;
  onSubmitChallengerChoice: (themeText: string, choiceA: string) => void;
  onSubmitBalancerChoice: (choiceB: string) => void;
  onSubmitAnswer: (choice: ChoiceKey) => void;
  onSelectCard: (cardId: string | null) => void;
  onDeclareAndFlip: (cardId: string, choice: ChoiceKey) => void;
  onRevealSingleRemaining: (cardId: string) => void;
  onRevealAllRemaining: () => void;
  onNextRound: () => void;
}

const PHONE_TILTS = [-2.0, 1.6, -1.4, 1.8, -1.6, 1.4];

export const PlayerGameView: React.FC<PlayerGameViewProps> = ({
  roomState,
  personal,
  myPlayerId,
  isHost,
  onOpenMenu,
  onProceedFromIntro,
  onRerollTheme,
  onSubmitChallengerChoice,
  onSubmitBalancerChoice,
  onSubmitAnswer,
  onSelectCard,
  onDeclareAndFlip,
  onRevealSingleRemaining,
  onRevealAllRemaining,
  onNextRound,
}) => {
  const round = roomState.round;
  const role: PlayerRole | null =
    round && myPlayerId
      ? round.challengerId === myPlayerId
        ? 'CHALLENGER'
        : round.balancerId === myPlayerId
          ? 'BALANCER'
          : round.responderIds.includes(myPlayerId)
            ? 'RESPONDER'
            : null
      : personal?.role ?? null;
  const isChallenger = role === 'CHALLENGER';
  const isBalancer = role === 'BALANCER';
  const isResponder = role === 'RESPONDER';

  const activeThemeSlot =
    roomState.phase === 'THEME2_CHALLENGER' ||
    roomState.phase === 'THEME2_BALANCER' ||
    roomState.phase === 'THEME2_ANSWER'
      ? 2
      : 1;

  const serverThemeText =
    activeThemeSlot === 1 ? round?.theme1.themeText ?? '' : round?.theme2.themeText ?? '';

  const myAnswer =
    activeThemeSlot === 1 ? personal?.myAnswerTheme1 ?? null : personal?.myAnswerTheme2 ?? null;
  const hasAnswered =
    round && myPlayerId !== null
      ? (activeThemeSlot === 1 ? round.theme1 : round.theme2).answeredPlayerIds.includes(myPlayerId)
      : myAnswer !== null;

  const [themeInput, setThemeInput] = useState(serverThemeText);
  const [choiceAInput, setChoiceAInput] = useState('');
  const [choiceBInput, setChoiceBInput] = useState('');
  const [pickedChoice, setPickedChoice] = useState<ChoiceKey | null>(null);
  const [changingAnswer, setChangingAnswer] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showCardsInVerdict, setShowCardsInVerdict] = useState(false);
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

  useEffect(() => {
    setThemeInput(serverThemeText);
  }, [serverThemeText, roomState.phase, roomState.currentRound]);

  useEffect(() => {
    setChoiceAInput('');
    setChoiceBInput('');
    setPickedChoice(null);
    setChangingAnswer(false);
    setShowCardsInVerdict(false);
  }, [roomState.phase, roomState.currentRound]);

  useEffect(() => {
    setSubmitting(false);
  }, [
    roomState.phase,
    roomState.currentRound,
    serverThemeText,
    round?.selectedCardId,
    round?.pendingReveal?.cardId,
    hasAnswered,
    myAnswer,
  ]);

  useEffect(() => {
    if (!submitting) return;
    const t = setTimeout(() => setSubmitting(false), 2500);
    return () => clearTimeout(t);
  }, [submitting]);

  if (!round) return null;

  const activeTheme = activeThemeSlot === 1 ? round.theme1 : round.theme2;
  const responders = roomState.players.filter((p) => round.responderIds.includes(p.id));
  const isFinalRound = roomState.currentRound >= roomState.totalRounds;

  const theme1Answers = round.cards.filter((c) => c.slot === 1);
  const theme2Answers = round.cards.filter((c) => c.slot === 2);
  const pending = round.pendingReveal;
  const pendingTheme =
    pending?.slot === 1 ? round.theme1 : pending?.slot === 2 ? round.theme2 : null;
  const isMatchPoint = Boolean(
    pending &&
      round.cards.filter((c) => !c.revealed).length === 1 &&
      pending.streakBefore > 0
  );
  const suspenseTier: 0 | 1 | 2 | 3 = pending
    ? isMatchPoint || pending.streakBefore >= 3
      ? 3
      : (Math.min(pending.streakBefore, 2) as 0 | 1 | 2)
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

  const roleMeta = getRoleMeta(role, round.targetHalfCount, roomState.config.balancerPoints);
  const phaseGuide = getPhaseGuide(roomState);

  const canDeclare = isChallenger;
  const canRevealRemaining = isChallenger || isBalancer;
  const showDeclareDock = Boolean(
    roomState.phase === 'REVEAL' &&
      !pending &&
      round.streakActive &&
      selectedCard &&
      selectedTheme &&
      canDeclare
  );

  const isMyActionTurn =
    (roomState.phase === 'ROUND_INTRO' && isChallenger) ||
    ((roomState.phase === 'THEME1_CHALLENGER' || roomState.phase === 'THEME2_CHALLENGER') &&
      isChallenger) ||
    ((roomState.phase === 'THEME1_BALANCER' || roomState.phase === 'THEME2_BALANCER') &&
      isBalancer) ||
    ((roomState.phase === 'THEME1_ANSWER' || roomState.phase === 'THEME2_ANSWER') &&
      isResponder &&
      (!hasAnswered || changingAnswer)) ||
    (roomState.phase === 'REVEAL' && round.streakActive && !pending && canDeclare) ||
    (roomState.phase === 'CHALLENGER_VERDICT' && canRevealRemaining) ||
    (roomState.phase === 'ROUND_RESULT' && isHost);

  const handleChallengerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !themeInput.trim() || !choiceAInput.trim()) return;
    setSubmitting(true);
    onSubmitChallengerChoice(themeInput.trim(), choiceAInput.trim());
  };

  const handleBalancerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !choiceBInput.trim()) return;
    setSubmitting(true);
    onSubmitBalancerChoice(choiceBInput.trim());
  };

  const handleSubmitChoice = () => {
    if (submitting || !pickedChoice) return;
    setSubmitting(true);
    onSubmitAnswer(pickedChoice);
    setChangingAnswer(false);
  };

  const handlePhoneAnswerClick = (card: PublicCard) => {
    if (card.revealed || pending) return;
    if (roomState.phase === 'REVEAL' && round.streakActive && canDeclare) {
      onSelectCard(round.selectedCardId === card.cardId ? null : card.cardId);
    } else if (roomState.phase === 'CHALLENGER_VERDICT' && canRevealRemaining) {
      onRevealSingleRemaining(card.cardId);
    }
  };

  const revealedTotal = round.revealedCountA + round.revealedCountB;
  const fillAPct = revealedTotal > 0 ? Math.round((round.revealedCountA / revealedTotal) * 100) : 50;
  const fillBPct = 100 - fillAPct;

  const renderAnswersGrids = () => (
    <div className="phone-answers-stack">
      {[
        { slot: 1 as const, theme: round.theme1, answers: theme1Answers },
        { slot: 2 as const, theme: round.theme2, answers: theme2Answers },
      ].map(({ slot, theme, answers }) => (
        <div key={slot} className="phone-answer-zone">
          <div className="phone-answer-zone-head">
            <span className="phone-answer-zone-title">
              お題{slot}：{theme.themeText}
            </span>
            <div style={{ display: 'flex', gap: 5 }}>
              <span className="tag tag--a">A: {theme.choiceA}</span>
              <span className="tag tag--b">B: {theme.choiceB}</span>
            </div>
          </div>

          <div className="gm-zone-cards" style={{ gap: 10 }}>
            {answers.map((card, idx) => {
              const isSuspense = pending?.cardId === card.cardId;
              const isSelected = !isSuspense && round.selectedCardId === card.cardId;
              const interactive =
                !card.revealed &&
                !pending &&
                ((roomState.phase === 'REVEAL' && round.streakActive && canDeclare) ||
                  (roomState.phase === 'CHALLENGER_VERDICT' && canRevealRemaining));
              return (
                <TabletopCard
                  key={card.cardId}
                  card={card}
                  choiceAText={theme.choiceA ?? 'A'}
                  choiceBText={theme.choiceB ?? 'B'}
                  isSelected={isSelected}
                  isSuspense={isSuspense}
                  suspenseTier={isSuspense ? suspenseTier : 0}
                  suspenseDurationMs={isSuspense ? pending?.durationMs : undefined}
                  justRevealed={
                    card.revealed &&
                    round.lastRevealedCardId === card.cardId &&
                    roomState.phase === 'REVEAL'
                  }
                  interactive={interactive}
                  tiltDeg={PHONE_TILTS[(slot * 2 + idx) % PHONE_TILTS.length]}
                  compact
                  onClick={() => handlePhoneAnswerClick(card)}
                />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <main
      className={`phone-game-stage ${showDeclareDock ? 'phone-tabletop--with-dock' : ''}`}
      data-turn={isMyActionTurn ? 'act' : 'wait'}
      data-accent={roleMeta.accent}
    >
      {/* 1. ULTRA-SLIM 42px INTEGRATED GAME HUD */}
      <header className="game-hud">
        {roomState.phase === 'ROUND_INTRO' ? (
          <span className="game-hud-stage">
            ROUND {round.roundNumber} / {round.totalRounds}
          </span>
        ) : (
          <button
            type="button"
            className={`game-hud-role game-hud-role--${roleMeta.accent}`}
            onClick={onOpenMenu}
            title="スコア・メニューを開く"
          >
            <span aria-hidden="true">{roleMeta.icon}</span>
            <span>{roleMeta.shortTitle}</span>
          </button>
        )}

        {roomState.phase !== 'ROUND_INTRO' && (
          <span
            className={[
              'game-hud-stage',
              roomState.phase === 'REVEAL' && round.streakCount >= 3 ? 'game-hud-stage--hot' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {roomState.phase === 'REVEAL'
              ? `🔥 ${round.streakCount}連続`
              : `R${round.roundNumber} · ${phaseGuide.stageLabel}`}
          </span>
        )}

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

      {/* 2. SCENE STAGE (1 Screen = 1 Subject = 1 Action) */}
      <div key={`${roomState.currentRound}-${roomState.phase}`} className="game-scene">
        {/* ==================== ROUND_INTRO: 1 GIANT ROLE CARD ==================== */}
        {roomState.phase === 'ROUND_INTRO' && (
          <section className="stage-centered">
            <div className={`role-reveal-card role-reveal-card--${roleMeta.accent}`}>
              <span className="tcard-corner-idx tcard-corner-idx--tl">R{round.roundNumber}</span>
              <span className="tcard-corner-idx tcard-corner-idx--br">R{round.roundNumber}</span>
              <span className="role-reveal-kicker">あなたの役職</span>
              <div className="role-reveal-icon" aria-hidden="true">
                {roleMeta.icon}
              </div>
              <h1 className="role-reveal-title">{roleMeta.title}</h1>
              <p className="role-reveal-mission">{roleMeta.mission}</p>
            </div>

            <div className="matchup-whisper">
              <span className="tag tag--a">🔥 {round.challengerName}</span>
              <span className="matchup-whisper-x">×</span>
              <span className="tag tag--b">⚖ {round.balancerName}</span>
            </div>

            <div className="stage-bottom-cta">
              {isChallenger ? (
                <button
                  type="button"
                  id="btn-proceed-intro"
                  className="btn btn-primary btn-full btn-lg"
                  disabled={submitting}
                  onClick={() => {
                    if (submitting) return;
                    setSubmitting(true);
                    onProceedFromIntro();
                  }}
                >
                  {submitting ? '送信中…' : 'お題1へ ▶'}
                </button>
              ) : (
                <p className="wait-whisper" role="status">
                  {round.challengerName} が始めるのを待っています…
                </p>
              )}
            </div>
          </section>
        )}

        {/* ==================== THEME 1/2 CHALLENGER ==================== */}
        {(roomState.phase === 'THEME1_CHALLENGER' || roomState.phase === 'THEME2_CHALLENGER') && (
          isChallenger ? (
            <form onSubmit={handleChallengerSubmit} className="stage-centered stage-centered--form">
              {activeThemeSlot === 2 && (
                <div className="recap-mini-pill">
                  お題1：{round.theme1.choiceA} vs {round.theme1.choiceB}
                </div>
              )}

              <div className="theme-strip-inline">
                <textarea
                  id="input-theme-text"
                  className="theme-strip-input"
                  rows={2}
                  maxLength={60}
                  value={themeInput}
                  onChange={(e) => {
                    setSubmitting(false);
                    setThemeInput(e.target.value.replace(/\r?\n/g, ''));
                  }}
                  placeholder="お題を入力…"
                  aria-label="お題"
                  required
                />
                <button
                  type="button"
                  id="btn-reroll-theme"
                  className="theme-reroll-icon-btn"
                  title="別のお題にする"
                  aria-label="別のお題にする"
                  disabled={submitting}
                  onClick={() => {
                    if (submitting) return;
                    setSubmitting(true);
                    onRerollTheme();
                  }}
                >
                  🎲
                </button>
              </div>

              <div className="write-card write-card--a write-card--hero">
                <div className="write-card-inner">
                  <span className="tcard-corner-idx tcard-corner-idx--tl">A</span>
                  <span className="tcard-corner-idx tcard-corner-idx--br">A</span>
                  <span className="write-card-label">選択肢 A</span>
                  <input
                    id="input-choice-a"
                    className="card-ink-input"
                    type="text"
                    maxLength={30}
                    value={choiceAInput}
                    onChange={(e) => {
                      setSubmitting(false);
                      setChoiceAInput(e.target.value);
                    }}
                    placeholder="例：黒 ／ 旅行"
                    aria-label="選択肢A"
                    required
                  />
                </div>
              </div>

              <div className="stage-bottom-cta">
                <button
                  type="submit"
                  id="btn-submit-choice-a"
                  className="btn btn-choice-a btn-full btn-lg"
                  disabled={submitting || !themeInput.trim() || !choiceAInput.trim()}
                >
                  {submitting ? '送信中…' : '選択肢 A を決定 ▶'}
                </button>
              </div>
            </form>
          ) : (
            <section className="wait-stage" role="status">
              <div className="wait-card-float wait-card-float--a" aria-hidden="true">
                <span>A</span>
              </div>
              <h1 className="wait-stage-title">
                {round.challengerName} が選択肢 A を作成中…
              </h1>
              {activeTheme.themeText && (
                <p className="wait-stage-sub">「{activeTheme.themeText}」</p>
              )}
              {isBalancer && (
                <span className="wait-next-pill">次があなたの番です</span>
              )}
            </section>
          )
        )}

        {/* ==================== THEME 1/2 BALANCER ==================== */}
        {(roomState.phase === 'THEME1_BALANCER' || roomState.phase === 'THEME2_BALANCER') && (
          isBalancer ? (
            <form onSubmit={handleBalancerSubmit} className="stage-centered stage-centered--form">
              <div className="vs-ref-strip">
                <div className="vs-ref-theme">{activeTheme.themeText}</div>
                <div className="vs-ref-meta">
                  <span className="tag tag--a">A：{activeTheme.choiceA}</span>
                  <span className="vs-ref-goal">
                    目標 {round.targetHalfCount}:{round.targetHalfCount}
                  </span>
                </div>
              </div>

              <div className="write-card write-card--b write-card--hero">
                <div className="write-card-inner">
                  <span className="tcard-corner-idx tcard-corner-idx--tl">B</span>
                  <span className="tcard-corner-idx tcard-corner-idx--br">B</span>
                  <span className="write-card-label">選択肢 B</span>
                  <input
                    id="input-choice-b"
                    className="card-ink-input"
                    type="text"
                    maxLength={30}
                    value={choiceBInput}
                    onChange={(e) => {
                      setSubmitting(false);
                      setChoiceBInput(e.target.value);
                    }}
                    placeholder="半々に割れる対抗案"
                    aria-label="選択肢B"
                    required
                  />
                </div>
              </div>

              <div className="stage-bottom-cta">
                <button
                  type="submit"
                  id="btn-submit-choice-b"
                  className="btn btn-choice-b btn-full btn-lg"
                  disabled={submitting || !choiceBInput.trim()}
                >
                  {submitting ? '送信中…' : '選択肢 B を決定 ▶'}
                </button>
              </div>
            </form>
          ) : (
            <section className="wait-stage" role="status">
              <div className="wait-card-float wait-card-float--b" aria-hidden="true">
                <span>B</span>
              </div>
              <h1 className="wait-stage-title">
                {round.balancerName} が選択肢 B を作成中…
              </h1>
              <p className="wait-stage-sub">
                「{activeTheme.themeText}」 ／ A：{activeTheme.choiceA}
              </p>
              {isResponder && (
                <span className="wait-next-pill">次があなたの番です</span>
              )}
            </section>
          )
        )}

        {/* ==================== THEME 1/2 ANSWER ==================== */}
        {(roomState.phase === 'THEME1_ANSWER' || roomState.phase === 'THEME2_ANSWER') && (
          <section className="stage-centered">
            <div className="playmat-theme-title">
              <span className="playmat-theme-kicker">お題 {activeThemeSlot}</span>
              <h1 className="playmat-theme-heading">{activeTheme.themeText}</h1>
            </div>

            {isResponder ? (
              !hasAnswered || changingAnswer ? (
                <div className="hand-stage hand-stage--focused">
                  <div className="hand-fan" role="group" aria-label="選択肢AとBから選ぶ">
                    <button
                      type="button"
                      id="btn-answer-a"
                      className={[
                        'hand-card',
                        'hand-card--left',
                        pickedChoice === 'A' ? 'hand-card--picked' : '',
                        pickedChoice === 'B' ? 'hand-card--dimmed' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => {
                        setSubmitting(false);
                        setPickedChoice((prev) => (prev === 'A' ? null : 'A'));
                      }}
                    >
                      <div className="hand-card-face hand-card-face--a">
                        <span className="tcard-corner-idx tcard-corner-idx--tl">A</span>
                        <span className="tcard-corner-idx tcard-corner-idx--br">A</span>
                        <span className="hand-card-suit">A</span>
                        <span className="hand-card-text">{activeTheme.choiceA}</span>
                      </div>
                    </button>

                    <button
                      type="button"
                      id="btn-answer-b"
                      className={[
                        'hand-card',
                        'hand-card--right',
                        pickedChoice === 'B' ? 'hand-card--picked' : '',
                        pickedChoice === 'A' ? 'hand-card--dimmed' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => {
                        setSubmitting(false);
                        setPickedChoice((prev) => (prev === 'B' ? null : 'B'));
                      }}
                    >
                      <div className="hand-card-face hand-card-face--b">
                        <span className="tcard-corner-idx tcard-corner-idx--tl">B</span>
                        <span className="tcard-corner-idx tcard-corner-idx--br">B</span>
                        <span className="hand-card-suit">B</span>
                        <span className="hand-card-text">{activeTheme.choiceB}</span>
                      </div>
                    </button>
                  </div>

                  <div className="hand-action-slot">
                    {pickedChoice ? (
                      <>
                        <button
                          type="button"
                          id="btn-confirm-hand-card"
                          className={`btn btn-full btn-lg ${
                            pickedChoice === 'A' ? 'btn-choice-a' : 'btn-choice-b'
                          }`}
                          disabled={submitting}
                          onClick={handleSubmitChoice}
                        >
                          {submitting
                            ? '送信中…'
                            : `「${pickedChoice === 'A' ? activeTheme.choiceA : activeTheme.choiceB}」に決定 ▶`}
                        </button>
                        {changingAnswer && (
                          <button
                            type="button"
                            className="title-text-link"
                            onClick={() => {
                              setChangingAnswer(false);
                              setPickedChoice(null);
                            }}
                          >
                            戻る
                          </button>
                        )}
                      </>
                    ) : (
                      <p className="wait-whisper">好きな方をタップ</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="wait-stage" role="status">
                  <div className="secret-seal-circle" aria-hidden="true">🔒</div>
                  <h2 className="wait-stage-title">回答ロック完了</h2>
                  <div className="progress-dots-row" aria-label="回答状況">
                    {responders.map((r) => {
                      const done = activeTheme.answeredPlayerIds.includes(r.id);
                      return (
                        <span
                          key={r.id}
                          className={`progress-dot ${done ? 'progress-dot--done' : ''}`}
                          title={r.name}
                        />
                      );
                    })}
                  </div>
                  <p className="wait-stage-sub">
                    {activeTheme.answeredPlayerIds.length} / {round.responderIds.length} 人が回答済み
                  </p>
                  <button
                    type="button"
                    id="btn-change-answer"
                    className="title-text-link"
                    onClick={() => {
                      setSubmitting(false);
                      setPickedChoice(myAnswer);
                      setChangingAnswer(true);
                    }}
                  >
                    選び直す
                  </button>
                </div>
              )
            ) : (
              <div className="wait-stage" role="status">
                <div className="choice-versus-row" style={{ width: '100%' }}>
                  <div className="choice-versus-pill choice-versus-pill--a">
                    <span className="choice-versus-letter">A</span>
                    <strong>{activeTheme.choiceA}</strong>
                  </div>
                  <span className="choice-versus-vs">VS</span>
                  <div className="choice-versus-pill choice-versus-pill--b">
                    <span className="choice-versus-letter">B</span>
                    <strong>{activeTheme.choiceB}</strong>
                  </div>
                </div>

                <div className="big-counter">
                  <span className="big-counter-num">{activeTheme.answeredPlayerIds.length}</span>
                  <span className="big-counter-den">/ {round.responderIds.length}</span>
                </div>

                <div className="responder-progress-grid">
                  {responders.map((r) => {
                    const done = activeTheme.answeredPlayerIds.includes(r.id);
                    return (
                      <span
                        key={r.id}
                        className={`responder-chip ${done ? 'responder-chip--done' : ''}`}
                      >
                        <span>{done ? '✓' : '·'}</span>
                        <span>{r.name}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* ==================== REVEAL: CHALLENGER FAST VIEW / SPECTATOR SCALE ==================== */}
        {roomState.phase === 'REVEAL' && (
          <section className="phone-reveal-stage">
            {canDeclare ? (
              <>
                <div className="mini-balance-bar" aria-label={`現在 A ${round.revealedCountA} 対 B ${round.revealedCountB}`}>
                  <span className="mini-balance-count mini-balance-count--a">
                    A {round.revealedCountA}
                  </span>
                  <div className="mini-balance-track">
                    <div
                      className="mini-balance-fill mini-balance-fill--a"
                      style={{ width: `${fillAPct}%` }}
                    />
                    <div
                      className="mini-balance-fill mini-balance-fill--b"
                      style={{ width: `${fillBPct}%` }}
                    />
                    <span className="mini-balance-mid" aria-hidden="true">⚖</span>
                  </div>
                  <span className="mini-balance-count mini-balance-count--b">
                    {round.revealedCountB} B
                  </span>
                </div>

                {!pending && !selectedCard && (
                  <p className="wait-whisper" style={{ padding: 0 }}>
                    誰の答えから開くかタップ
                  </p>
                )}
              </>
            ) : (
              <>
                <BalanceScale
                  countA={round.revealedCountA}
                  countB={round.revealedCountB}
                  targetHalfCount={round.targetHalfCount}
                  totalCards={round.totalCards}
                  allRevealed={false}
                  overweightPenaltyTarget={round.overweightPenaltyTarget}
                  lastRevealedChoice={lastRevealedCard?.actualChoice ?? null}
                  lastRevealedKey={round.lastRevealedCardId}
                  compact
                />
                {!pending && (
                  <p className="wait-whisper" style={{ padding: 0 }}>
                    {round.challengerName} が予想中…
                  </p>
                )}
              </>
            )}

            {!pending && justCorrectStreak !== null && (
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

            {!pending && round.streakActive && selectedCard && selectedTheme && !canDeclare && (
              <div className="table-action-plaque">
                <div style={{ fontSize: '0.94rem', fontWeight: 800 }}>
                  {selectedCard.playerName} さん ／ お題{selectedCard.slot}
                </div>
                <p className="field-hint">
                  {round.challengerName} の宣言待ち…
                </p>
              </div>
            )}

            {renderAnswersGrids()}
          </section>
        )}

        {/* ==================== ACT 1 & ACT 2 VERDICT (Focused Celebration) ==================== */}
        {(roomState.phase === 'CHALLENGER_VERDICT' || roomState.phase === 'ROUND_RESULT') && (
          <section className="phone-reveal-stage">
            <BalanceScale
              countA={round.revealedCountA}
              countB={round.revealedCountB}
              targetHalfCount={round.targetHalfCount}
              totalCards={round.totalCards}
              allRevealed={roomState.phase === 'ROUND_RESULT'}
              overweightPenaltyTarget={round.overweightPenaltyTarget}
              lastRevealedChoice={lastRevealedCard?.actualChoice ?? null}
              lastRevealedKey={round.lastRevealedCardId}
              compact
            />

            {roomState.phase === 'CHALLENGER_VERDICT' && (
              <ChallengerVerdictShowcase
                round={round}
                canProceed={canRevealRemaining}
                onProceedToBalancer={() => {
                  if (submitting) return;
                  setSubmitting(true);
                  onRevealAllRemaining();
                }}
                compact
              />
            )}

            {roomState.phase === 'ROUND_RESULT' && (
              <BalancerVerdictShowcase
                round={round}
                isHost={isHost}
                isFinalRound={isFinalRound}
                onNextRound={() => {
                  if (submitting) return;
                  setSubmitting(true);
                  onNextRound();
                }}
                compact
              />
            )}

            <button
              type="button"
              className="verdict-cards-toggle"
              onClick={() => setShowCardsInVerdict((v) => !v)}
            >
              {showCardsInVerdict
                ? 'みんなの答えを閉じる ▴'
                : `みんなの答えを見る（全${round.totalCards}個） ▾`}
            </button>

            {showCardsInVerdict && renderAnswersGrids()}
          </section>
        )}
      </div>

      {/* REVEAL: Sticky Bottom Declaration Dock for Challenger */}
      {showDeclareDock && selectedCard && selectedTheme && (
        <div className="phone-declare-dock" role="region" aria-label="予想の宣言">
          <div className="phone-declare-dock-head">
            <div className="phone-declare-dock-title">
              {selectedCard.playerName} さん ／ お題{selectedCard.slot}「{selectedTheme.themeText}」
            </div>
            <button
              type="button"
              className="phone-declare-dock-close"
              aria-label="選択を解除"
              disabled={submitting}
              onClick={() => onSelectCard(null)}
            >
              ×
            </button>
          </div>
          <div className="phone-declare-dock-actions">
            <button
              type="button"
              id="btn-declare-a"
              className="btn btn-choice-a btn-full btn-lg"
              disabled={submitting}
              onClick={() => {
                if (submitting) return;
                setSubmitting(true);
                onDeclareAndFlip(selectedCard.cardId, 'A');
              }}
            >
              {submitting ? '送信中…' : `A「${selectedTheme.choiceA}」と予想！`}
            </button>
            <button
              type="button"
              id="btn-declare-b"
              className="btn btn-choice-b btn-full btn-lg"
              disabled={submitting}
              onClick={() => {
                if (submitting) return;
                setSubmitting(true);
                onDeclareAndFlip(selectedCard.cardId, 'B');
              }}
            >
              {submitting ? '送信中…' : `B「${selectedTheme.choiceB}」と予想！`}
            </button>
          </div>
        </div>
      )}

      {/* Escalating 3D Peel-Tease-Hold Suspense Spotlight */}
      {roomState.phase === 'REVEAL' && pending && (
        <RevealSuspenseOverlay
          pending={pending}
          themeText={pendingTheme?.themeText ?? ''}
          predictedText={getChoiceText(pending.slot, pending.predictedChoice)}
          isMatchPoint={isMatchPoint}
          isHost={isHost}
          compact
        />
      )}
    </main>
  );
};
