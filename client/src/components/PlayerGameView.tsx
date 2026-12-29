import React, { useEffect, useState } from 'react';
import { ChoiceKey, PersonalState, PublicCard, PublicRoomState } from '../../../shared/types';
import { BalanceScale } from './BalanceScale';
import { TabletopCard } from './TabletopCard';
import { BalancerVerdictShowcase, ChallengerVerdictShowcase } from './VerdictShowcase';

interface PlayerGameViewProps {
  roomState: PublicRoomState;
  personal: PersonalState | null;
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

const PHONE_TILTS = [-2.2, 1.8, -1.5, 2.0, -1.8, 1.4];

export const PlayerGameView: React.FC<PlayerGameViewProps> = ({
  roomState,
  personal,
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
  const role = personal?.role ?? null;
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

  const [themeInput, setThemeInput] = useState(serverThemeText);
  const [choiceAInput, setChoiceAInput] = useState('');
  const [choiceBInput, setChoiceBInput] = useState('');
  const [pickedHandCard, setPickedHandCard] = useState<ChoiceKey | null>(null);
  const [changingAnswer, setChangingAnswer] = useState(false);

  useEffect(() => {
    setThemeInput(serverThemeText);
  }, [serverThemeText, roomState.phase, roomState.currentRound]);

  useEffect(() => {
    setChoiceAInput('');
    setChoiceBInput('');
    setPickedHandCard(null);
    setChangingAnswer(false);
  }, [roomState.phase, roomState.currentRound]);

  if (!round) return null;

  const activeTheme = activeThemeSlot === 1 ? round.theme1 : round.theme2;
  const myAnswer =
    activeThemeSlot === 1 ? personal?.myAnswerTheme1 ?? null : personal?.myAnswerTheme2 ?? null;
  const responders = roomState.players.filter((p) => round.responderIds.includes(p.id));
  const isFinalRound = roomState.currentRound >= roomState.totalRounds;
  const formatDelta = (delta: number) => (delta > 0 ? `+${delta}` : `${delta}`);

  const theme1Cards = round.cards.filter((c) => c.slot === 1);
  const theme2Cards = round.cards.filter((c) => c.slot === 2);
  const unrevealedCount = round.cards.filter((c) => !c.revealed).length;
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

  const roleBadge = isChallenger
    ? { label: '挑戦者（A）', cls: 'tag--a' }
    : isBalancer
      ? { label: '調整師（B）', cls: 'tag--b' }
      : { label: '回答者', cls: 'tag--brass' };

  const handleChallengerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!themeInput.trim() || !choiceAInput.trim()) return;
    onSubmitChallengerChoice(themeInput.trim(), choiceAInput.trim());
  };

  const handleBalancerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!choiceBInput.trim()) return;
    onSubmitBalancerChoice(choiceBInput.trim());
  };

  const handlePlaceHandCard = () => {
    if (!pickedHandCard) return;
    onSubmitAnswer(pickedHandCard);
    setPickedHandCard(null);
    setChangingAnswer(false);
  };

  const canDeclare = isChallenger || isHost;
  const canRevealRemaining = isChallenger || isBalancer || isHost;

  const handlePhoneCardClick = (card: PublicCard) => {
    if (card.revealed || pending) return;
    if (roomState.phase === 'REVEAL' && round.streakActive && canDeclare) {
      onSelectCard(round.selectedCardId === card.cardId ? null : card.cardId);
    } else if (roomState.phase === 'CHALLENGER_VERDICT' && canRevealRemaining) {
      onRevealSingleRemaining(card.cardId);
    }
  };

  return (
    <main className="phone-tabletop">
      {/* Subtle Floating Role & Round Ribbon */}
      <div className="phone-role-ribbon">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="tag">
            ROUND {round.roundNumber}/{round.totalRounds}
          </span>
          <span className={`tag ${roleBadge.cls}`}>あなた：{roleBadge.label}</span>
        </div>
        <span className="mono" style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--ink-muted)' }}>
          目標 {round.targetHalfCount}:{round.targetHalfCount}
        </span>
      </div>

      {/* PHASE: ROUND_INTRO */}
      {roomState.phase === 'ROUND_INTRO' && (
        <section
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 24,
            textAlign: 'center',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="hero-eyebrow">ROUND {round.roundNumber} ROLES</span>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>今回の役職カード</h1>
          </div>

          <div className="role-strip" style={{ textAlign: 'left' }}>
            <div className="role-badge-box role-badge-box--challenger">
              <span className="role-badge-caption">挑戦者（選択肢A・連続推理）</span>
              <span className="role-badge-name">
                {round.challengerName}
                {isChallenger ? '（あなた）' : ''}
              </span>
            </div>
            <div className="role-badge-box role-badge-box--balancer">
              <span className="role-badge-caption">調整師（選択肢B・50/50）</span>
              <span className="role-badge-name">
                {round.balancerName}
                {isBalancer ? '（あなた）' : ''}
              </span>
            </div>
          </div>

          <p className="field-hint" style={{ padding: '0 8px' }}>
            {isChallenger
              ? '2つのテーマで選択肢Aをカードに記入し、最後に全員のカードを連続で推理しましょう！'
              : isBalancer
                ? `2テーマ合計で A ${round.targetHalfCount}：B ${round.targetHalfCount} になるよう、対抗カードBを書き込みましょう！`
                : '2つのテーマで「自分に正直な方」の手札を1枚選んで場へ伏せましょう！'}
          </p>

          {isChallenger || isHost ? (
            <button
              type="button"
              id="btn-proceed-intro"
              className="btn btn-primary btn-full btn-lg"
              onClick={onProceedFromIntro}
            >
              テーマ1のカードを開く
            </button>
          ) : (
            <p className="field-hint">挑戦者（{round.challengerName}）の開始を待っています…</p>
          )}
        </section>
      )}

      {/* PHASE: THEME*_CHALLENGER — Write directly onto Physical Theme Card & Coral Red A Card */}
      {(roomState.phase === 'THEME1_CHALLENGER' || roomState.phase === 'THEME2_CHALLENGER') && (
        <section style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 22 }}>
          {activeThemeSlot === 2 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
              <span className="tag">テーマ1：{round.theme1.themeText}</span>
              <span className="tag tag--a">A: {round.theme1.choiceA}</span>
              <span className="tag tag--b">B: {round.theme1.choiceB}</span>
            </div>
          )}

          {isChallenger || isHost ? (
            <form
              onSubmit={handleChallengerSubmit}
              style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 22 }}
            >
              {/* Physical Cream Theme Card (editable + reroll dice) */}
              <div className="write-card write-card--theme" style={{ transform: 'rotate(0.8deg)' }}>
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
                    <span className="write-card-label">THEME CARD {activeThemeSlot} / 2</span>
                    <button
                      type="button"
                      id="btn-reroll-theme"
                      className="btn btn-secondary btn-sm"
                      onClick={onRerollTheme}
                    >
                      🎲 引き直す
                    </button>
                  </div>
                  <textarea
                    id="input-theme-text"
                    className="card-ink-input"
                    rows={2}
                    maxLength={60}
                    value={themeInput}
                    onChange={(e) => setThemeInput(e.target.value.replace(/\r?\n/g, ''))}
                    placeholder="お題をカードに記入…"
                    aria-label="テーマ"
                    style={{ resize: 'none', lineHeight: 1.4 }}
                    required
                  />
                </div>
              </div>

              {/* Physical Coral Red A Playing Card (write directly on card face!) */}
              <div className="write-card write-card--a" style={{ transform: 'rotate(-1.8deg)' }}>
                <div className="write-card-inner">
                  <span className="tcard-corner-idx tcard-corner-idx--tl">A</span>
                  <span className="tcard-corner-idx tcard-corner-idx--br">A</span>
                  <span className="write-card-label">挑戦者のカード A に書き込む</span>
                  <input
                    id="input-choice-a"
                    className="card-ink-input"
                    type="text"
                    maxLength={30}
                    value={choiceAInput}
                    onChange={(e) => setChoiceAInput(e.target.value)}
                    placeholder="例：黒 ／ 旅行 ／ 寿司"
                    aria-label="選択肢A"
                    required
                  />
                  <span style={{ fontSize: '0.74rem', opacity: 0.88 }}>
                    カードに直接書き込んで調整師へ渡します
                  </span>
                </div>
              </div>

              <button
                type="submit"
                id="btn-submit-choice-a"
                className="btn btn-choice-a btn-full btn-lg"
                style={{ marginTop: 'auto' }}
                disabled={!themeInput.trim() || !choiceAInput.trim()}
              >
                この A カードを場に出す
              </button>
            </form>
          ) : (
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 20,
                textAlign: 'center',
              }}
            >
              <div className="physical-theme-card">
                <span className="theme-card-kicker">THEME {activeThemeSlot} / 2</span>
                <div className="theme-card-heading">
                  {activeTheme.themeText || 'テーマを選んでいます…'}
                </div>
              </div>
              <p className="field-hint">
                挑戦者（{round.challengerName}）が選択肢Aをカードに書き込んでいます…
              </p>
            </div>
          )}
        </section>
      )}

      {/* PHASE: THEME*_BALANCER — Challenger's A Card on Mat + Write directly onto Turquoise B Card */}
      {(roomState.phase === 'THEME1_BALANCER' || roomState.phase === 'THEME2_BALANCER') && (
        <section style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 20 }}>
          {activeThemeSlot === 2 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
              <span className="tag">テーマ1参考：{round.theme1.themeText}</span>
              <span className="tag tag--a">A: {round.theme1.choiceA}</span>
              <span className="tag tag--b">B: {round.theme1.choiceB}</span>
            </div>
          )}

          {/* Theme + Challenger's Completed A Card resting on table */}
          <div className="physical-theme-card" style={{ padding: '16px 18px' }}>
            <span className="theme-card-kicker">THEME {activeThemeSlot} / 2</span>
            <div className="theme-card-heading" style={{ fontSize: '1.25rem' }}>
              {activeTheme.themeText}
            </div>
            <span className="tag tag--a" style={{ fontSize: '0.88rem', padding: '5px 14px', marginTop: 4 }}>
              挑戦者のカード A：{activeTheme.choiceA}
            </span>
          </div>

          {isBalancer || isHost ? (
            <form
              onSubmit={handleBalancerSubmit}
              style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 20 }}
            >
              {/* Physical Turquoise B Playing Card (write directly on card face!) */}
              <div className="write-card write-card--b" style={{ transform: 'rotate(1.6deg)' }}>
                <div className="write-card-inner" style={{ minHeight: 236 }}>
                  <span className="tcard-corner-idx tcard-corner-idx--tl">B</span>
                  <span className="tcard-corner-idx tcard-corner-idx--br">B</span>
                  <span className="write-card-label">調整師の対抗カード B に書き込む</span>
                  <input
                    id="input-choice-b"
                    className="card-ink-input"
                    type="text"
                    maxLength={30}
                    value={choiceBInput}
                    onChange={(e) => setChoiceBInput(e.target.value)}
                    placeholder="ちょうど半々に割れる対抗案…"
                    aria-label="選択肢B"
                    required
                  />
                  <span style={{ fontSize: '0.74rem', opacity: 0.88 }}>
                    合計 {round.targetHalfCount}:{round.targetHalfCount} を狙う一手を記入
                  </span>
                </div>
              </div>

              <button
                type="submit"
                id="btn-submit-choice-b"
                className="btn btn-choice-b btn-full btn-lg"
                style={{ marginTop: 'auto' }}
                disabled={!choiceBInput.trim()}
              >
                この B カードを場に出す
              </button>
            </form>
          ) : (
            <div style={{ textAlign: 'center', padding: '24px 10px' }}>
              <p className="field-hint">
                調整師（{round.balancerName}）が「{activeTheme.choiceA}」に対抗する B カードを書き込んでいます…
              </p>
            </div>
          )}
        </section>
      )}

      {/* PHASE: THEME*_ANSWER — FANNED 2-CARD HAND FOR RESPONDERS! */}
      {(roomState.phase === 'THEME1_ANSWER' || roomState.phase === 'THEME2_ANSWER') && (
        <section style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Physical Theme Card resting at top of mat */}
          <div className="physical-theme-card">
            <span className="theme-card-kicker">THEME {activeThemeSlot} / 2</span>
            <h1 className="theme-card-heading">{activeTheme.themeText}</h1>
          </div>

          {isResponder ? (
            myAnswer === null || changingAnswer ? (
              <div className="hand-stage">
                <p
                  className="field-hint"
                  style={{ textAlign: 'center', fontWeight: 700, color: 'var(--ink-primary)' }}
                >
                  {pickedHandCard
                    ? `「${pickedHandCard === 'A' ? activeTheme.choiceA : activeTheme.choiceB}」を持ち上げています`
                    : '手札の2枚から、正直な方のカードをタップして選ぼう'}
                </p>

                {/* Fanned 2-Card Physical Hand */}
                <div className="hand-fan" role="group" aria-label="2枚の手札から選択">
                  <button
                    type="button"
                    id="btn-answer-a"
                    className={[
                      'hand-card',
                      'hand-card--left',
                      pickedHandCard === 'A' ? 'hand-card--picked' : '',
                      pickedHandCard === 'B' ? 'hand-card--dimmed' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => setPickedHandCard((prev) => (prev === 'A' ? null : 'A'))}
                  >
                    <div className="hand-card-face hand-card-face--a">
                      <span className="tcard-corner-idx tcard-corner-idx--tl">A</span>
                      <span className="tcard-corner-idx tcard-corner-idx--br">A</span>
                      <span className="hand-card-suit">A</span>
                      <span className="hand-card-text">{activeTheme.choiceA}</span>
                      <span className="hand-card-foot">CHOICE A</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    id="btn-answer-b"
                    className={[
                      'hand-card',
                      'hand-card--right',
                      pickedHandCard === 'B' ? 'hand-card--picked' : '',
                      pickedHandCard === 'A' ? 'hand-card--dimmed' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => setPickedHandCard((prev) => (prev === 'B' ? null : 'B'))}
                  >
                    <div className="hand-card-face hand-card-face--b">
                      <span className="tcard-corner-idx tcard-corner-idx--tl">B</span>
                      <span className="tcard-corner-idx tcard-corner-idx--br">B</span>
                      <span className="hand-card-suit">B</span>
                      <span className="hand-card-text">{activeTheme.choiceB}</span>
                      <span className="hand-card-foot">CHOICE B</span>
                    </div>
                  </button>
                </div>

                {/* Confirm Play Card Face-Down */}
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <button
                    type="button"
                    id="btn-confirm-hand-card"
                    className={`btn btn-full btn-lg ${
                      pickedHandCard === 'A'
                        ? 'btn-choice-a'
                        : pickedHandCard === 'B'
                          ? 'btn-choice-b'
                          : 'btn-primary'
                    }`}
                    disabled={!pickedHandCard}
                    onClick={handlePlaceHandCard}
                  >
                    {pickedHandCard
                      ? `「${pickedHandCard === 'A' ? activeTheme.choiceA : activeTheme.choiceB}」を伏せて場に出す`
                      : 'まず手札のカードをタップ'}
                  </button>
                  {changingAnswer && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ alignSelf: 'center' }}
                      onClick={() => {
                        setChangingAnswer(false);
                        setPickedHandCard(null);
                      }}
                    >
                      変更せずに戻る
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* Placed Face-Down Card Resting on the Mat */
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 20,
                  textAlign: 'center',
                }}
              >
                <div
                  className="tcard-scene"
                  style={{ transform: 'rotate(-2deg)', pointerEvents: 'none' }}
                  aria-hidden="true"
                >
                  <div className="tcard-inner">
                    <div className="tcard-face tcard-back">
                      <div className="tcard-back-inner">
                        <span className="mono" style={{ fontSize: '0.68rem', color: '#e6c278' }}>
                          THEME {activeThemeSlot}
                        </span>
                        <div className="tcard-back-emblem">⚖</div>
                        <div className="tcard-back-nameplate">伏せ完了 ✓</div>
                        <span style={{ fontSize: '0.64rem', color: '#f6c945' }}>SECRET</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <strong style={{ fontSize: '1.05rem' }}>
                    カードを場に伏せました（{activeTheme.answeredPlayerIds.length} / {round.responderIds.length}）
                  </strong>
                  <p className="field-hint">スマホを置いて、みんなのリアクションを楽しもう！</p>
                </div>

                <button
                  type="button"
                  id="btn-change-answer"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setPickedHandCard(myAnswer);
                    setChangingAnswer(true);
                  }}
                >
                  手札に戻して選び直す
                </button>
              </div>
            )
          ) : (
            /* Challenger / Balancer Watching Responders Place Their Cards */
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                gap: 22,
              }}
            >
              <div style={{ display: 'flex', gap: 14, width: '100%', justifyContent: 'center' }}>
                <div className="write-card write-card--a" style={{ flex: 1, transform: 'rotate(-2deg)' }}>
                  <div className="write-card-inner" style={{ minHeight: 132, padding: '16px 10px' }}>
                    <span className="tcard-corner-idx tcard-corner-idx--tl">A</span>
                    <div style={{ fontSize: '1.22rem', fontWeight: 800, textAlign: 'center' }}>
                      {activeTheme.choiceA}
                    </div>
                  </div>
                </div>
                <div className="write-card write-card--b" style={{ flex: 1, transform: 'rotate(2deg)' }}>
                  <div className="write-card-inner" style={{ minHeight: 132, padding: '16px 10px' }}>
                    <span className="tcard-corner-idx tcard-corner-idx--tl">B</span>
                    <div style={{ fontSize: '1.22rem', fontWeight: 800, textAlign: 'center' }}>
                      {activeTheme.choiceB}
                    </div>
                  </div>
                </div>
              </div>
              <p className="field-hint" style={{ textAlign: 'center' }}>
                回答者が手札から1枚選んで伏せています…
              </p>
            </div>
          )}

          {/* Responder Status Coasters */}
          <div className="responder-progress-grid">
            {responders.map((r) => {
              const done = activeTheme.answeredPlayerIds.includes(r.id);
              return (
                <span key={r.id} className={`responder-chip ${done ? 'responder-chip--done' : ''}`}>
                  <span>{r.name}</span>
                  <span>{done ? '✓ 伏せた' : '選択中…'}</span>
                </span>
              );
            })}
          </div>
        </section>
      )}

      {/* PHASE: REVEAL, CHALLENGER_VERDICT (Act 1), & ROUND_RESULT (Act 2) ON SMARTPHONE */}
      {(roomState.phase === 'REVEAL' ||
        roomState.phase === 'CHALLENGER_VERDICT' ||
        roomState.phase === 'ROUND_RESULT') && (
        <section style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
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

          {/* REVEAL: Suspense Plaque */}
          {roomState.phase === 'REVEAL' && pending && (
            <div className="table-action-plaque">
              <span className="tag tag--brass">🥁 カードをめくっています…！</span>
              <div style={{ fontWeight: 800 }}>
                {pending.playerName} さん（テーマ{pending.slot}）
              </div>
              <span className={`tag ${pending.predictedChoice === 'A' ? 'tag--a' : 'tag--b'}`}>
                宣言：{pending.predictedChoice}「{getChoiceText(pending.slot, pending.predictedChoice)}」
              </span>
            </div>
          )}

          {/* REVEAL: Challenger Declaration Plaque */}
          {roomState.phase === 'REVEAL' && !pending && round.streakActive && selectedCard && selectedTheme && (
            <div className="table-action-plaque">
              <div style={{ fontSize: '0.96rem', fontWeight: 800 }}>
                {selectedCard.playerName} さん ／ テーマ{selectedCard.slot}「{selectedTheme.themeText}」
              </div>
              {canDeclare ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
                  <button
                    type="button"
                    id="btn-declare-a"
                    className="btn btn-choice-a btn-full btn-lg"
                    onClick={() => onDeclareAndFlip(selectedCard.cardId, 'A')}
                  >
                    A「{selectedTheme.choiceA}」を宣言してめくる！
                  </button>
                  <button
                    type="button"
                    id="btn-declare-b"
                    className="btn btn-choice-b btn-full btn-lg"
                    onClick={() => onDeclareAndFlip(selectedCard.cardId, 'B')}
                  >
                    B「{selectedTheme.choiceB}」を宣言してめくる！
                  </button>
                </div>
              ) : (
                <p className="field-hint">挑戦者（{round.challengerName}）の宣言を待っています…</p>
              )}
            </div>
          )}

          {/* ACT 1: CHALLENGER VERDICT */}
          {roomState.phase === 'CHALLENGER_VERDICT' && (
            <ChallengerVerdictShowcase
              round={round}
              canProceed={canRevealRemaining}
              onProceedToBalancer={onRevealAllRemaining}
              compact
            />
          )}

          {/* ACT 2: BALANCER 50:50 VERDICT */}
          {roomState.phase === 'ROUND_RESULT' && (
            <BalancerVerdictShowcase
              round={round}
              isHost={isHost}
              isFinalRound={isFinalRound}
              onNextRound={onNextRound}
              compact
            />
          )}

          {/* Theme 1 & 2 Physical 3D Cards on the Phone Mat */}
          {[
            { slot: 1 as const, theme: round.theme1, cards: theme1Cards },
            { slot: 2 as const, theme: round.theme2, cards: theme2Cards },
          ].map(({ slot, theme, cards }) => (
            <div key={slot} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                <span style={{ fontSize: '0.86rem', fontWeight: 800 }}>
                  テーマ{slot}：{theme.themeText}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <span className="tag tag--a">A: {theme.choiceA}</span>
                  <span className="tag tag--b">B: {theme.choiceB}</span>
                </div>
              </div>

              <div className="gm-zone-cards" style={{ gap: 14 }}>
                {cards.map((card, idx) => {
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
                      onClick={() => handlePhoneCardClick(card)}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      )}
    </main>
  );
};
