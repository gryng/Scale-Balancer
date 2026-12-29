import React, { useEffect, useState } from 'react';
import {
  ChoiceKey,
  PersonalState,
  PlayerRole,
  PublicCard,
  PublicRoomState,
} from '../../../shared/types';
import { getPhaseGuide, getRoleMeta, ROUND_STEPS } from '../utils/gameFlow';
import { BalanceScale } from './BalanceScale';
import { TabletopCard } from './TabletopCard';
import { BalancerVerdictShowcase, ChallengerVerdictShowcase } from './VerdictShowcase';

interface PlayerGameViewProps {
  roomState: PublicRoomState;
  personal: PersonalState | null;
  myPlayerId: string | null;
  isHost: boolean;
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

  useEffect(() => {
    setThemeInput(serverThemeText);
  }, [serverThemeText, roomState.phase, roomState.currentRound]);

  useEffect(() => {
    setChoiceAInput('');
    setChoiceBInput('');
    setPickedChoice(null);
    setChangingAnswer(false);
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

  // Determine clearly whether THIS player needs to tap anything right now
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

  return (
    <main className={`phone-tabletop ${showDeclareDock ? 'phone-tabletop--with-dock' : ''}`}>
      {/* 1. UNMISTAKABLE ROLE IDENTITY BANNER (Always visible!) */}
      <header className={`player-role-banner player-role-banner--${roleMeta.accent}`}>
        <div className="player-role-banner-top">
          <div className="player-role-identity">
            <span className="player-role-icon" aria-hidden="true">
              {roleMeta.icon}
            </span>
            <div className="player-role-texts">
              <span className="player-role-kicker">ROUND {round.roundNumber} / {round.totalRounds} のあなたの役職</span>
              <strong className="player-role-title">{roleMeta.title}</strong>
            </div>
          </div>

          <span
            className={`turn-state-pill ${
              isMyActionTurn ? 'turn-state-pill--act' : 'turn-state-pill--wait'
            }`}
          >
            {isMyActionTurn ? '👇 出番' : '☕ 待機'}
          </span>
        </div>
        <p className="player-role-mission">{roleMeta.mission}</p>
      </header>

      {/* 2. COMPACT 5-STEP ROUND PROGRESS BAR */}
      <nav className="step-rail step-rail--compact" aria-label="ラウンド進行">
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

      {/* ==================== STEP 1: ROUND_INTRO (ROUND X SPLASH + PERSONAL ROLE) ==================== */}
      {roomState.phase === 'ROUND_INTRO' && (
        <section className="phone-stage-stack">
          <div className="round-splash-card">
            <span className="round-splash-eyebrow">NEW ROUND</span>
            <h1 className="round-splash-num">ROUND {round.roundNumber}</h1>
            <p className="round-splash-sub">
              全 {round.totalRounds} ラウンド中 {round.roundNumber} ラウンド目
            </p>
          </div>

          {/* Giant Personal Role Spotlight */}
          <div className={`my-role-spotlight my-role-spotlight--${roleMeta.accent}`}>
            <span className="my-role-spotlight-kicker">今回のあなたの役職</span>
            <div className="my-role-spotlight-main">
              <span aria-hidden="true">{roleMeta.icon}</span>
              <span>{roleMeta.title}</span>
            </div>
            <p className="my-role-spotlight-desc">{roleMeta.mission}</p>
          </div>

          {/* All Roles Summary */}
          <div className="role-summary-strip">
            <div className="role-summary-row">
              <span className="tag tag--a">🔥 挑戦者</span>
              <strong>
                {round.challengerName}
                {isChallenger ? '（あなた）' : ''}
              </strong>
            </div>
            <div className="role-summary-row">
              <span className="tag tag--b">⚖ 調整師</span>
              <strong>
                {round.balancerName}
                {isBalancer ? '（あなた）' : ''}
              </strong>
            </div>
            <div className="role-summary-row">
              <span className="tag tag--brass">✋ 回答者</span>
              <span style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                {responders.map((r) => r.name).join('・')}
              </span>
            </div>
          </div>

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
              {submitting ? '送信中…' : 'お題1をはじめる ▶'}
            </button>
          ) : (
            <div className="wait-card" role="status">
              <span className="wait-card-badge">☕ 今は操作不要（待機中）</span>
              <strong className="wait-card-title">
                挑戦者「{round.challengerName}」の開始を待っています
              </strong>
              <p className="wait-card-desc">
                お題1が始まるまで、画面はそのままでお待ちください。
              </p>
            </div>
          )}
        </section>
      )}

      {/* ==================== STEP 2 & 3A: CHALLENGER WRITES CHOICE A ==================== */}
      {(roomState.phase === 'THEME1_CHALLENGER' || roomState.phase === 'THEME2_CHALLENGER') && (
        <section className="phone-stage-stack">
          {activeThemeSlot === 2 && (
            <div className="prev-theme-pill">
              <span className="tag">お題1 完了</span>
              <span>{round.theme1.themeText}</span>
              <span className="tag tag--a">A: {round.theme1.choiceA}</span>
              <span className="tag tag--b">B: {round.theme1.choiceB}</span>
            </div>
          )}

          {isChallenger ? (
            <form onSubmit={handleChallengerSubmit} className="phone-stage-stack">
              <div className="turn-prompt-banner turn-prompt-banner--a">
                👇 あなたの出番！ お題{activeThemeSlot}と【選択肢A】を決めよう
              </div>

              {/* Theme Input Plaque */}
              <div className="write-card write-card--theme">
                <div className="write-card-inner">
                  <div
                    style={{
                      width: '100%',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span className="write-card-label">お題 {activeThemeSlot} / 2（自由に変更OK）</span>
                    <button
                      type="button"
                      id="btn-reroll-theme"
                      className="btn btn-secondary btn-sm"
                      disabled={submitting}
                      onClick={() => {
                        if (submitting) return;
                        setSubmitting(true);
                        onRerollTheme();
                      }}
                    >
                      🎲 別のお題
                    </button>
                  </div>
                  <textarea
                    id="input-theme-text"
                    className="card-ink-input"
                    rows={2}
                    maxLength={60}
                    value={themeInput}
                    onChange={(e) => {
                      setSubmitting(false);
                      setThemeInput(e.target.value.replace(/\r?\n/g, ''));
                    }}
                    placeholder="お題を入力…"
                    aria-label="お題"
                    style={{ resize: 'none', lineHeight: 1.4 }}
                    required
                  />
                </div>
              </div>

              {/* Coral Red Choice A Input Plaque */}
              <div className="write-card write-card--a">
                <div className="write-card-inner">
                  <span className="tcard-corner-idx tcard-corner-idx--tl">A</span>
                  <span className="tcard-corner-idx tcard-corner-idx--br">A</span>
                  <span className="write-card-label">挑戦者の【選択肢 A】を入力</span>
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
                    placeholder="例：黒 ／ 旅行 ／ 寿司"
                    aria-label="選択肢A"
                    required
                  />
                  <span style={{ fontSize: '0.75rem', opacity: 0.9 }}>
                    決めたら調整師（{round.balancerName}）へバトンタッチします
                  </span>
                </div>
              </div>

              <button
                type="submit"
                id="btn-submit-choice-a"
                className="btn btn-choice-a btn-full btn-lg"
                disabled={submitting || !themeInput.trim() || !choiceAInput.trim()}
              >
                {submitting ? '送信中…' : '選択肢Aを決定する ▶'}
              </button>
            </form>
          ) : (
            <div className="phone-stage-stack">
              <div className="physical-theme-card">
                <span className="theme-card-kicker">お題 {activeThemeSlot} / 2</span>
                <div className="theme-card-heading">
                  {activeTheme.themeText || 'お題を選んでいます…'}
                </div>
              </div>

              <div className="wait-card" role="status">
                <span className="wait-card-badge">☕ 今は操作不要（待機中）</span>
                <strong className="wait-card-title">
                  ⏳ 挑戦者「{round.challengerName}」が【選択肢A】を考えています
                </strong>
                <p className="wait-card-desc">
                  {isBalancer
                    ? '選択肢Aが決まったら、次はあなたの出番（対抗の選択肢B）です！'
                    : '選択肢AとBが決まったら、あなたの回答タイムになります。そのままお待ちください。'}
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ==================== STEP 2 & 3B: BALANCER WRITES CHOICE B ==================== */}
      {(roomState.phase === 'THEME1_BALANCER' || roomState.phase === 'THEME2_BALANCER') && (
        <section className="phone-stage-stack">
          {activeThemeSlot === 2 && (
            <div className="prev-theme-pill">
              <span className="tag">お題1 完了</span>
              <span>{round.theme1.themeText}</span>
              <span className="tag tag--a">A: {round.theme1.choiceA}</span>
              <span className="tag tag--b">B: {round.theme1.choiceB}</span>
            </div>
          )}

          <div className="physical-theme-card" style={{ padding: '16px 18px' }}>
            <span className="theme-card-kicker">お題 {activeThemeSlot} / 2</span>
            <div className="theme-card-heading" style={{ fontSize: '1.25rem' }}>
              {activeTheme.themeText}
            </div>
            <span className="tag tag--a" style={{ fontSize: '0.88rem', padding: '5px 14px', marginTop: 4 }}>
              挑戦者の選択肢 A：{activeTheme.choiceA}
            </span>
          </div>

          {isBalancer ? (
            <form onSubmit={handleBalancerSubmit} className="phone-stage-stack">
              <div className="turn-prompt-banner turn-prompt-banner--b">
                👇 あなたの出番！ 半々に割れそうな【選択肢B】を決めよう
              </div>

              <div className="write-card write-card--b">
                <div className="write-card-inner" style={{ minHeight: 214 }}>
                  <span className="tcard-corner-idx tcard-corner-idx--tl">B</span>
                  <span className="tcard-corner-idx tcard-corner-idx--br">B</span>
                  <span className="write-card-label">調整師の対抗【選択肢 B】を入力</span>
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
                    placeholder="ちょうど半々に割れる対抗案…"
                    aria-label="選択肢B"
                    required
                  />
                  <span style={{ fontSize: '0.75rem', opacity: 0.9 }}>
                    2問合計で A {round.targetHalfCount}：B {round.targetHalfCount} を狙おう！
                  </span>
                </div>
              </div>

              <button
                type="submit"
                id="btn-submit-choice-b"
                className="btn btn-choice-b btn-full btn-lg"
                disabled={submitting || !choiceBInput.trim()}
              >
                {submitting ? '送信中…' : '選択肢Bを決定する ▶'}
              </button>
            </form>
          ) : (
            <div className="wait-card" role="status">
              <span className="wait-card-badge">☕ 今は操作不要（待機中）</span>
              <strong className="wait-card-title">
                ⏳ 調整師「{round.balancerName}」が対抗の【選択肢B】を考えています
              </strong>
              <p className="wait-card-desc">
                {isResponder
                  ? '選択肢Bが決まったら、すぐあなたの回答タイムです！'
                  : '対抗案が決まるまで、そのままお待ちください。'}
              </p>
            </div>
          )}
        </section>
      )}

      {/* ==================== STEP 2 & 3C: RESPONDERS PICK A OR B ==================== */}
      {(roomState.phase === 'THEME1_ANSWER' || roomState.phase === 'THEME2_ANSWER') && (
        <section className="phone-stage-stack">
          <div className="physical-theme-card">
            <span className="theme-card-kicker">お題 {activeThemeSlot} / 2</span>
            <h1 className="theme-card-heading">{activeTheme.themeText}</h1>
          </div>

          {isResponder ? (
            !hasAnswered || changingAnswer ? (
              <div className="hand-stage" style={{ gap: 14 }}>
                <div className="turn-prompt-banner turn-prompt-banner--brass" style={{ width: '100%' }}>
                  👇 あなたの出番！ 好きな方をタップ
                </div>

                {/* Fanned 2-Choice Tactile Selector */}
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
                      <span className="hand-card-foot">選択肢 A</span>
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
                      <span className="hand-card-foot">選択肢 B</span>
                    </div>
                  </button>
                </div>

                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <button
                    type="button"
                    id="btn-confirm-hand-card"
                    className={`btn btn-full btn-lg ${
                      pickedChoice === 'A'
                        ? 'btn-choice-a'
                        : pickedChoice === 'B'
                          ? 'btn-choice-b'
                          : 'btn-primary'
                    }`}
                    disabled={submitting || !pickedChoice}
                    onClick={handleSubmitChoice}
                  >
                    {submitting
                      ? '送信中…'
                      : pickedChoice
                        ? `「${pickedChoice === 'A' ? activeTheme.choiceA : activeTheme.choiceB}」に決定して送る`
                        : 'まず A か B をタップ！'}
                  </button>
                  {changingAnswer && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ alignSelf: 'center' }}
                      onClick={() => {
                        setChangingAnswer(false);
                        setPickedChoice(null);
                      }}
                    >
                      変更せずに戻る
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="wait-card wait-card--done" role="status">
                <span className="wait-card-badge wait-card-badge--done">✅ 回答完了！ 今は操作不要</span>
                <div className="secret-seal-circle" aria-hidden="true">🔒</div>
                <strong className="wait-card-title">
                  あなたの答えを秘密で送信しました（{activeTheme.answeredPlayerIds.length} / {round.responderIds.length}人）
                </strong>
                <p className="wait-card-desc">
                  全員が答え終わるまでそのまま待機でOK！ 画面は隠されているので周囲に見られても安心です。
                </p>
                <button
                  type="button"
                  id="btn-change-answer"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setSubmitting(false);
                    setPickedChoice(myAnswer);
                    setChangingAnswer(true);
                  }}
                >
                  答えを選び直す
                </button>
              </div>
            )
          ) : (
            <div className="phone-stage-stack">
              <div className="choice-versus-row">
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

              <div className="wait-card" role="status">
                <span className="wait-card-badge">☕ 今は操作不要（待機中）</span>
                <strong className="wait-card-title">
                  ⏳ 回答者のみなさんが選んでいます（{activeTheme.answeredPlayerIds.length} / {round.responderIds.length}人）
                </strong>
                <p className="wait-card-desc">
                  {activeThemeSlot === 1
                    ? '全員が答え終わると、自動でお題2へ進みます。'
                    : '全員が答え終わると、いよいよ推理タイムが始まります！'}
                </p>
              </div>
            </div>
          )}

          {/* Responder Live Status Chips */}
          <div className="responder-progress-grid">
            {responders.map((r) => {
              const done = activeTheme.answeredPlayerIds.includes(r.id);
              return (
                <span key={r.id} className={`responder-chip ${done ? 'responder-chip--done' : ''}`}>
                  <span>{r.name}</span>
                  <span>{done ? '✓ 回答済み' : '考え中…'}</span>
                </span>
              );
            })}
          </div>
        </section>
      )}

      {/* ==================== STEP 4 & 5: REVEAL, ACT 1 VERDICT, & ACT 2 VERDICT ==================== */}
      {(roomState.phase === 'REVEAL' ||
        roomState.phase === 'CHALLENGER_VERDICT' ||
        roomState.phase === 'ROUND_RESULT') && (
        <section className="phone-stage-stack" style={{ alignItems: 'center' }}>
          {/* Turn Banner during REVEAL */}
          {roomState.phase === 'REVEAL' && (
            canDeclare ? (
              <div className="turn-prompt-banner turn-prompt-banner--a" style={{ width: '100%' }}>
                👇 あなたの出番！ 下の「みんなの答え」から1人を選んで予想しよう
              </div>
            ) : (
              <div className="wait-inline-pill" role="status">
                👀 観戦中（操作不要）：挑戦者「{round.challengerName}」が予想しています！
              </div>
            )
          )}

          {roomState.phase === 'REVEAL' && (
            <div
              className={[
                'streak-pill-banner',
                round.streakCount >= 3 ? 'streak-pill-banner--hot' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {round.streakCount >= 3 ? '🔥 ' : ''}連続正解：{round.streakCount}問連続
            </div>
          )}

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

          {/* REVEAL: Drumroll Suspense */}
          {roomState.phase === 'REVEAL' && pending && (
            <div className="table-action-plaque">
              <span className="tag tag--brass">🥁 答えをオープンしています…！</span>
              <div style={{ fontWeight: 800 }}>
                {pending.playerName} さん（お題{pending.slot}）
              </div>
              <span className={`tag ${pending.predictedChoice === 'A' ? 'tag--a' : 'tag--b'}`}>
                予想：{pending.predictedChoice}「{getChoiceText(pending.slot, pending.predictedChoice)}」
              </span>
            </div>
          )}

          {/* REVEAL: Waiting Plaque for non-Challengers when a card is selected */}
          {roomState.phase === 'REVEAL' &&
            !pending &&
            round.streakActive &&
            selectedCard &&
            selectedTheme &&
            !canDeclare && (
              <div className="table-action-plaque">
                <div style={{ fontSize: '0.96rem', fontWeight: 800 }}>
                  {selectedCard.playerName} さん ／ お題{selectedCard.slot}「{selectedTheme.themeText}」
                </div>
                <p className="field-hint">
                  ☕ 挑戦者「{round.challengerName}」が予想を宣言するのを待っています…
                </p>
              </div>
            )}

          {/* ACT 1: CHALLENGER VERDICT */}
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

          {/* ACT 2: BALANCER 50:50 VERDICT */}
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

          {/* Theme 1 & 2 Answers Grid */}
          {[
            { slot: 1 as const, theme: round.theme1, answers: theme1Answers },
            { slot: 2 as const, theme: round.theme2, answers: theme2Answers },
          ].map(({ slot, theme, answers }) => (
            <div key={slot} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                <span style={{ fontSize: '0.86rem', fontWeight: 800 }}>
                  お題{slot}：{theme.themeText}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <span className="tag tag--a">A: {theme.choiceA}</span>
                  <span className="tag tag--b">B: {theme.choiceB}</span>
                </div>
              </div>

              <div className="gm-zone-cards" style={{ gap: 12 }}>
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
        </section>
      )}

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
              {submitting ? '送信中…' : `A「${selectedTheme.choiceA}」と予想して開く！`}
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
              {submitting ? '送信中…' : `B「${selectedTheme.choiceB}」と予想して開く！`}
            </button>
          </div>
        </div>
      )}
    </main>
  );
};
