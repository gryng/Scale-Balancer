import React, { useState } from 'react';
import { PublicRoomState } from '../../../shared/types';

interface ResultsViewProps {
  roomState: PublicRoomState;
  isHost: boolean;
  isMonitor: boolean;
  onResetToLobby: () => void;
}

export const ResultsView: React.FC<ResultsViewProps> = ({
  roomState,
  isHost,
  isMonitor,
  onResetToLobby,
}) => {
  const [showHistory, setShowHistory] = useState(false);

  const standings = roomState.finalStandings ?? [];
  const winners = standings.filter((s) => s.isWinner);
  const topStreak = Math.max(0, ...standings.map((s) => s.maxStreak));
  const maxBalancerSuccess = Math.max(0, ...standings.map((x) => x.balancerSuccesses));
  const bestBalancers =
    maxBalancerSuccess > 0
      ? standings.filter((s) => s.balancerSuccesses === maxBalancerSuccess)
      : [];
  const formatDelta = (delta: number) => (delta > 0 ? `+${delta}` : `${delta}`);

  return (
    <main className={`results-stage ${isMonitor ? 'results-stage--wide' : ''}`}>
      <section className="results-hero-card">
        <span className="hero-eyebrow">FINAL STANDINGS</span>
        <h1 className="results-winner-title">
          {winners.length > 1
            ? `👑 ${winners.map((w) => w.playerName).join(' ＆ ')}`
            : winners[0]
              ? `👑 ${winners[0].playerName}`
              : '最終結果'}
        </h1>

        <div className="results-standings-list">
          {standings.map((s) => (
            <div key={s.playerId} className={`standing-card ${s.isWinner ? 'standing-card--winner' : ''}`}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                <span className="standing-rank">#{s.rank}</span>
                <div style={{ minWidth: 0, textAlign: 'left' }}>
                  <div style={{ fontSize: '1.08rem', fontWeight: 800, color: 'var(--ink-primary)' }}>
                    {s.playerName}
                    {s.isWinner ? ' 👑' : ''}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)', fontWeight: 700 }}>
                    挑戦者 {s.challengerPoints}pt · 調整師 {s.balancerPoints}pt
                    {s.overweightPenalties > 0 ? ` · ⚡-${s.overweightPenalties}` : ''}
                  </div>
                </div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div className="mono" style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--ink-primary)', lineHeight: 1 }}>
                  {s.score}
                </div>
                <div style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--ink-muted)' }}>PT</div>
              </div>
            </div>
          ))}
        </div>

        {(topStreak > 0 || bestBalancers.length > 0) && (
          <div className="role-strip" style={{ textAlign: 'left' }}>
            <div className="role-badge-box role-badge-box--challenger">
              <span className="role-badge-caption">最多連続正解</span>
              <span className="role-badge-name">
                {topStreak}連続（
                {standings
                  .filter((s) => s.maxStreak === topStreak)
                  .map((s) => s.playerName)
                  .join('・')}
                ）
              </span>
            </div>
            <div className="role-badge-box role-badge-box--balancer">
              <span className="role-badge-caption">50:50 の達人</span>
              <span className="role-badge-name">
                {bestBalancers.length > 0
                  ? `${bestBalancers[0].balancerSuccesses}回（${bestBalancers
                      .map((s) => s.playerName)
                      .join('・')}）`
                  : 'なし'}
              </span>
            </div>
          </div>
        )}

        {isHost && (
          <button
            type="button"
            id="btn-reset-to-lobby"
            className="btn btn-primary btn-full btn-lg"
            onClick={onResetToLobby}
          >
            もう一度遊ぶ ▶
          </button>
        )}
      </section>

      {roomState.roundHistory.length > 0 && (
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <button
            type="button"
            className="verdict-cards-toggle"
            onClick={() => setShowHistory((v) => !v)}
          >
            {showHistory
              ? '振り返りを閉じる ▴'
              : `📖 全${roomState.roundHistory.length}ラウンドの振り返りを見る ▾`}
          </button>

          {showHistory && (
            <section className="panel form-stack" style={{ gap: 12 }}>
              {roomState.roundHistory.map((h) => (
                <div key={h.roundNumber} className="history-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="mono" style={{ fontWeight: 800, color: 'var(--ink-primary)' }}>
                        R{h.roundNumber}
                      </span>
                      <span className="tag tag--a">
                        {h.challengerName} ({formatDelta(h.challengerEarnedPoints)})
                      </span>
                      <span className="tag tag--b">
                        {h.balancerName} ({formatDelta(h.balancerEarnedPoints)})
                      </span>
                    </div>
                    <span
                      className={`tag ${
                        h.balancerSuccess
                          ? 'tag--success'
                          : h.overweightPenaltyTarget
                            ? 'tag--danger'
                            : ''
                      }`}
                    >
                      A {h.countA} : B {h.countB}{' '}
                      {h.balancerSuccess
                        ? '⚖'
                        : h.overweightPenaltyTarget === 'CHALLENGER'
                          ? '⚡A-1'
                          : h.overweightPenaltyTarget === 'BALANCER'
                            ? '⚡B-1'
                            : ''}
                    </span>
                  </div>

                  <div className="role-grid">
                    {[
                      { slot: 1 as const, data: h.theme1 },
                      { slot: 2 as const, data: h.theme2 },
                    ].map(({ slot, data }) => (
                      <div
                        key={slot}
                        style={{
                          padding: 12,
                          borderRadius: 10,
                          background: '#ffffff',
                          border: '2px solid var(--border-ink)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 7,
                        }}
                      >
                        <div style={{ fontSize: '0.84rem', fontWeight: 800 }}>
                          お題{slot}：{data.themeText}
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <span className="tag tag--a">A: {data.choiceA}</span>
                          <span className="tag tag--b">B: {data.choiceB}</span>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                          {h.cards
                            .filter((c) => c.slot === slot)
                            .map((c) => (
                              <span
                                key={c.cardId}
                                className={`tag ${c.actualChoice === 'A' ? 'tag--a' : 'tag--b'}`}
                              >
                                {c.playerName}：{c.actualChoice}
                                {c.openedDuringStreak ? (c.isCorrect ? ' ✓' : ' ✕') : ''}
                              </span>
                            ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          )}
        </div>
      )}
    </main>
  );
};
