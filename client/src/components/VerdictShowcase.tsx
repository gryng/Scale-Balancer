import React, { useEffect, useState } from 'react';
import { ChoiceKey, RoundPublicState } from '../../../shared/types';

const CONFETTI_PIECES = [
  { left: '6%', delay: '0s', color: '#e25544', rot: '-18deg' },
  { left: '14%', delay: '0.12s', color: '#f6c945', rot: '22deg' },
  { left: '23%', delay: '0.05s', color: '#1993a3', rot: '-12deg' },
  { left: '32%', delay: '0.18s', color: '#249c69', rot: '30deg' },
  { left: '41%', delay: '0.08s', color: '#e25544', rot: '-25deg' },
  { left: '50%', delay: '0.15s', color: '#f6c945', rot: '16deg' },
  { left: '59%', delay: '0.04s', color: '#1993a3', rot: '-20deg' },
  { left: '68%', delay: '0.2s', color: '#e25544', rot: '28deg' },
  { left: '77%', delay: '0.09s', color: '#f6c945', rot: '-14deg' },
  { left: '86%', delay: '0.16s', color: '#1993a3', rot: '24deg' },
  { left: '93%', delay: '0.06s', color: '#249c69', rot: '-22deg' },
  { left: '28%', delay: '0.24s', color: '#f6c945', rot: '10deg' },
  { left: '64%', delay: '0.22s', color: '#249c69', rot: '-16deg' },
  { left: '82%', delay: '0.11s', color: '#e25544', rot: '18deg' },
];

interface ScoreRollBoxProps {
  roleLabel: string;
  playerName: string;
  accent: 'a' | 'b';
  scoreBefore: number;
  scoreAfter: number;
  delta: number;
}

const ScoreRollBox: React.FC<ScoreRollBoxProps> = ({
  roleLabel,
  playerName,
  accent,
  scoreBefore,
  scoreAfter,
  delta,
}) => {
  const [displayScore, setDisplayScore] = useState(scoreBefore);
  const [landed, setLanded] = useState(scoreBefore === scoreAfter);

  useEffect(() => {
    setDisplayScore(scoreBefore);
    setLanded(false);

    if (scoreBefore === scoreAfter) {
      const t = setTimeout(() => setLanded(true), 220);
      return () => clearTimeout(t);
    }

    const startTimer = setTimeout(() => {
      const diff = scoreAfter - scoreBefore;
      const steps = Math.min(Math.abs(diff) * 4, 18);
      let step = 0;
      const interval = setInterval(() => {
        step += 1;
        const progress = step / steps;
        const nextVal = Math.round(scoreBefore + diff * progress);
        setDisplayScore(nextVal);
        if (step >= steps) {
          clearInterval(interval);
          setDisplayScore(scoreAfter);
          setLanded(true);
        }
      }, 42);
      return () => clearInterval(interval);
    }, 320);

    return () => clearTimeout(startTimer);
  }, [scoreBefore, scoreAfter]);

  const deltaText = delta > 0 ? `+${delta} PT` : delta < 0 ? `${delta} PT` : '±0 PT';
  const deltaClass =
    delta > 0 ? 'score-delta-pill--up' : delta < 0 ? 'score-delta-pill--down' : 'score-delta-pill--zero';

  return (
    <div className={`score-roll-box score-roll-box--${accent}`}>
      <div className="score-roll-who">
        <span className={`tag ${accent === 'a' ? 'tag--a' : 'tag--b'}`}>{roleLabel}</span>
        <span className="score-roll-name">{playerName}</span>
      </div>

      <div className="score-roll-numbers">
        <span className="score-roll-before">{scoreBefore}</span>
        <span className="score-roll-arrow" aria-hidden="true">→</span>
        <span className={`score-roll-after ${landed ? 'score-roll-after--landed' : ''}`}>
          {displayScore}
        </span>
        <span className="score-roll-unit">pt</span>
        <span className={`score-delta-pill ${deltaClass}`}>{deltaText}</span>
      </div>
    </div>
  );
};

interface ChallengerVerdictShowcaseProps {
  round: RoundPublicState;
  canProceed: boolean;
  onProceedToBalancer: () => void;
  compact?: boolean;
}

export const ChallengerVerdictShowcase: React.FC<ChallengerVerdictShowcaseProps> = ({
  round,
  canProceed,
  onProceedToBalancer,
  compact = false,
}) => {
  const verdict = round.challengerVerdict;
  if (!verdict) return null;

  const isPerfect = verdict.outcome === 'PERFECT';
  const unrevealedCount = round.cards.filter((c) => !c.revealed).length;

  const getChoiceText = (slot: 1 | 2 | null, choice: ChoiceKey | null) => {
    if (!slot || !choice) return '';
    const t = slot === 1 ? round.theme1 : round.theme2;
    return choice === 'A' ? t.choiceA ?? 'A' : t.choiceB ?? 'B';
  };

  return (
    <div
      className={[
        'verdict-stage',
        isPerfect ? 'verdict-stage--perfect' : 'verdict-stage--miss',
        compact ? 'verdict-stage--compact' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      role="status"
      aria-live="assertive"
    >
      {isPerfect && (
        <>
          <div className="verdict-sunburst" aria-hidden="true" />
          <div className="verdict-confetti" aria-hidden="true">
            {CONFETTI_PIECES.map((c, idx) => (
              <span
                key={idx}
                className="confetti-ribbon"
                style={{
                  left: c.left,
                  animationDelay: c.delay,
                  backgroundColor: c.color,
                  transform: `rotate(${c.rot})`,
                }}
              />
            ))}
          </div>
        </>
      )}

      <div className="verdict-content">
        <span className={`verdict-kicker ${isPerfect ? 'verdict-kicker--gold' : 'verdict-kicker--crimson'}`}>
          {isPerfect ? 'ACT 1 — PERFECT SWEEP!!' : 'ACT 1 — STREAK BROKEN!'}
        </span>

        <h2 className={`verdict-headline ${isPerfect ? 'verdict-headline--perfect' : 'verdict-headline--miss'}`}>
          {isPerfect ? '👑 PERFECT!!' : '💥 推理失敗！'}
        </h2>

        <p className="verdict-subcopy">
          {isPerfect ? (
            <>
              挑戦者 <strong>{round.challengerName}</strong> が全 <strong>{round.totalCards}問</strong> を完全読み切り！
            </>
          ) : (
            <>
              {verdict.triggerPlayerName} さんの答えは{' '}
              <strong style={{ color: verdict.actualChoice === 'A' ? 'var(--choice-a)' : 'var(--choice-b)' }}>
                {verdict.actualChoice}「{getChoiceText(verdict.triggerSlot, verdict.actualChoice)}」
              </strong>
              ！（宣言：{verdict.predictedChoice}「{getChoiceText(verdict.triggerSlot, verdict.predictedChoice)}」）
            </>
          )}
        </p>

        <ScoreRollBox
          roleLabel="挑戦者"
          playerName={round.challengerName}
          accent="a"
          scoreBefore={verdict.scoreBefore}
          scoreAfter={verdict.scoreAfter}
          delta={verdict.earnedPoints}
        />

        {canProceed ? (
          <button
            type="button"
            id="btn-proceed-balancer-verdict"
            className="btn btn-primary btn-full btn-lg"
            onClick={onProceedToBalancer}
          >
            {unrevealedCount > 0
              ? `残り ${unrevealedCount}つを1つずつ開く ▶`
              : '調整師の 50:50 審判へ ▶'}
          </button>
        ) : (
          <p className="wait-whisper" style={{ padding: 0 }}>
            次は調整師の 50:50 審判…
          </p>
        )}
      </div>
    </div>
  );
};

interface RemainingRevealBannerProps {
  round: RoundPublicState;
  compact?: boolean;
}

export const RemainingRevealBanner: React.FC<RemainingRevealBannerProps> = ({
  round,
  compact = false,
}) => {
  const rem = round.remainingReveal;
  if (!rem) return null;

  const unrevealedCount = round.cards.filter((c) => !c.revealed).length;
  const activeCard = rem.activeCardId
    ? round.cards.find((c) => c.cardId === rem.activeCardId) ?? null
    : null;
  const lastCard = round.lastRevealedCardId
    ? round.cards.find((c) => c.cardId === round.lastRevealedCardId) ?? null
    : null;

  const getChoiceText = (slot: 1 | 2, choice: ChoiceKey | null) => {
    if (!choice) return '';
    const t = slot === 1 ? round.theme1 : round.theme2;
    return choice === 'A' ? t.choiceA ?? 'A' : t.choiceB ?? 'B';
  };

  let calloutText: React.ReactNode;
  if (rem.activeCardId) {
    if (rem.tension === 'reach' && unrevealedCount === 1 && rem.neededChoice) {
      calloutText = (
        <>
          ⚖ 運命のラスト1枚！{' '}
          <strong style={{ color: rem.neededChoice === 'A' ? 'var(--choice-a)' : 'var(--choice-b)' }}>
            {rem.neededChoice}
          </strong>{' '}
          が出れば 50:50 成功！！
        </>
      );
    } else if (rem.tension === 'reach' && rem.neededChoice) {
      calloutText = (
        <>
          🔥 50:50 リーチ！ 次は{' '}
          <strong style={{ color: rem.neededChoice === 'A' ? 'var(--choice-a)' : 'var(--choice-b)' }}>
            {rem.neededChoice}
          </strong>{' '}
          が必須…！
        </>
      );
    } else if (rem.tension === 'overweight') {
      calloutText = <>⚡ 振り切れの危機！！ 天秤崩壊の瀬戸際…！</>;
    } else if (rem.tension === 'decided') {
      calloutText = (
        <>
          集計中… {activeCard?.playerName ?? ''} さん（お題{activeCard?.slot ?? ''}）
        </>
      );
    } else {
      calloutText = (
        <>
          👀 {activeCard?.playerName ?? ''} さん（お題{activeCard?.slot ?? ''}）をオープン…
        </>
      );
    }
  } else if (unrevealedCount === 0) {
    calloutText = (
      <>
        {lastCard && lastCard.actualChoice && (
          <>
            {lastCard.playerName} さんは{' '}
            <strong
              style={{
                color: lastCard.actualChoice === 'A' ? 'var(--choice-a)' : 'var(--choice-b)',
              }}
            >
              {lastCard.actualChoice}「{getChoiceText(lastCard.slot, lastCard.actualChoice)}」
            </strong>
            ！{' '}
          </>
        )}
        天秤の結果確定…！
      </>
    );
  } else {
    calloutText = (
      <>
        {lastCard && lastCard.actualChoice ? (
          <>
            {lastCard.playerName} さんは{' '}
            <strong
              style={{
                color: lastCard.actualChoice === 'A' ? 'var(--choice-a)' : 'var(--choice-b)',
              }}
            >
              {lastCard.actualChoice}「{getChoiceText(lastCard.slot, lastCard.actualChoice)}」
            </strong>
            ！
          </>
        ) : (
          'オープン中…'
        )}
      </>
    );
  }

  const calloutClass = [
    'remaining-callout',
    rem.tension === 'reach' ? 'remaining-callout--reach' : '',
    rem.tension === 'overweight' ? 'remaining-callout--overweight' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={[
        'remaining-banner',
        compact ? 'remaining-banner--compact' : '',
        `remaining-banner--${rem.tension}`,
      ]
        .filter(Boolean)
        .join(' ')}
      role="status"
      aria-live="assertive"
    >
      <div className="remaining-banner-head">
        <span className="remaining-step-pill">
          ⚖ 50:50 チェック · {rem.stepIndex} / {rem.totalSteps}
        </span>
      </div>

      <div className="remaining-ratio-row">
        <span className="remaining-count remaining-count--a">A {round.revealedCountA}</span>
        <span className="remaining-goal-pill">
          目標 {round.targetHalfCount}:{round.targetHalfCount}
        </span>
        <span className="remaining-count remaining-count--b">{round.revealedCountB} B</span>
      </div>

      <div className={calloutClass}>{calloutText}</div>
    </div>
  );
};

interface BalancerVerdictShowcaseProps {
  round: RoundPublicState;
  isHost: boolean;
  isFinalRound: boolean;
  onNextRound: () => void;
  compact?: boolean;
}

export const BalancerVerdictShowcase: React.FC<BalancerVerdictShowcaseProps> = ({
  round,
  isHost,
  isFinalRound,
  onNextRound,
  compact = false,
}) => {
  const verdict = round.balancerVerdict;
  if (!verdict) return null;

  const isSuccess = verdict.success;
  const isOverweight = verdict.overweightPenaltyTarget !== null;
  const isChallengerPenalty = verdict.overweightPenaltyTarget === 'CHALLENGER';
  const isBalancerPenalty = verdict.overweightPenaltyTarget === 'BALANCER';

  const challengerPenaltyBefore =
    verdict.challengerScoreAfterPenalty - verdict.challengerPenaltyDelta;

  return (
    <div
      className={[
        'verdict-stage',
        isSuccess
          ? 'verdict-stage--balanced'
          : isOverweight
            ? 'verdict-stage--overweight'
            : 'verdict-stage--fail',
        compact ? 'verdict-stage--compact' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      role="status"
      aria-live="assertive"
    >
      {isOverweight && (
        <>
          <div className="verdict-hazard-stripe verdict-hazard-stripe--top" aria-hidden="true" />
          <div className="verdict-hazard-stripe verdict-hazard-stripe--bottom" aria-hidden="true" />
        </>
      )}

      {isSuccess && (
        <>
          <div className="verdict-sunburst" aria-hidden="true" />
          <div className="verdict-confetti" aria-hidden="true">
            {CONFETTI_PIECES.map((c, idx) => (
              <span
                key={idx}
                className="confetti-ribbon"
                style={{
                  left: c.left,
                  animationDelay: c.delay,
                  backgroundColor: c.color,
                  transform: `rotate(${c.rot})`,
                }}
              />
            ))}
          </div>
        </>
      )}

      <div className="verdict-content">
        <span
          className={`verdict-kicker ${
            isSuccess ? 'verdict-kicker--gold' : 'verdict-kicker--crimson'
          }`}
        >
          {isOverweight ? '⚡ OVERWEIGHT PENALTY!' : 'ACT 2 — BALANCER JUDGMENT'}
        </span>

        <h2
          className={`verdict-headline ${
            isSuccess
              ? 'verdict-headline--balanced'
              : isOverweight
                ? 'verdict-headline--overweight'
                : 'verdict-headline--fail'
          }`}
        >
          {isSuccess
            ? '⚖ 50 : 50 成功！！'
            : isChallengerPenalty
              ? '⚡ A振り切れ！天秤崩壊！'
              : isBalancerPenalty
                ? '⚡ B振り切れ！天秤崩壊！'
                : '50 : 50 失敗…！'}
        </h2>

        <p className="verdict-subcopy">
          <strong style={{ color: 'var(--choice-a)' }}>A：{verdict.countA}個</strong>
          {'  vs  '}
          <strong style={{ color: 'var(--choice-b)' }}>B：{verdict.countB}個</strong>
          {isSuccess
            ? ' — 完璧な均衡！天秤がピタリと水平に！'
            : isBalancerPenalty
              ? ' — 全員Bに偏り！調整師 -1点ペナルティ'
              : isChallengerPenalty
                ? ' — 全員Aに偏り！挑戦者 -1点ペナルティ'
                : ' — 天秤は傾いてしまった！'}
        </p>

        {/* On A-Overweight: put Challenger's -1pt drop front & center, plus Balancer's 0pt summary */}
        {isChallengerPenalty ? (
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <ScoreRollBox
              roleLabel="挑戦者 ⚡減点"
              playerName={round.challengerName}
              accent="a"
              scoreBefore={challengerPenaltyBefore}
              scoreAfter={verdict.challengerScoreAfterPenalty}
              delta={verdict.challengerPenaltyDelta}
            />
            <div className="overweight-secondary-row">
              <span className="tag tag--b">調整師</span>
              <span style={{ fontWeight: 800 }}>{round.balancerName}</span>
              <span style={{ marginLeft: 'auto', fontWeight: 800, color: 'var(--ink-secondary)' }}>
                50:50失敗（±0 PT）
              </span>
            </div>
          </div>
        ) : (
          <ScoreRollBox
            roleLabel={isBalancerPenalty ? '調整師 ⚡減点' : '調整師'}
            playerName={round.balancerName}
            accent="b"
            scoreBefore={verdict.scoreBefore}
            scoreAfter={verdict.scoreAfter}
            delta={verdict.delta}
          />
        )}

        {isHost ? (
          <button
            type="button"
            id="gm-btn-next-round"
            className="btn btn-primary btn-full btn-lg"
            onClick={onNextRound}
          >
            {isFinalRound ? '最終結果・感想戦を見る' : `ラウンド ${round.roundNumber + 1} へ進む`}
          </button>
        ) : (
          <p className="field-hint" style={{ fontWeight: 700 }}>
            ホストが次のラウンドへ進むのを待っています…
          </p>
        )}
      </div>
    </div>
  );
};
