import React from 'react';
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
    <main className={`main-container ${isMonitor ? 'main-container--wide' : ''}`}>
      <section className="panel panel--accent form-stack" style={{ textAlign: 'center', padding: '26px 20px' }}>
        <span className="hero-eyebrow">FINAL STANDINGS — GAME COMPLETE</span>
        <h1 className="hero-title" style={{ fontSize: 'clamp(1.65rem, 5vw, 2.35rem)' }}>
          {winners.length > 1
            ? `👑 同時優勝：${winners.map((w) => w.playerName).join(' ＆ ')}`
            : winners[0]
              ? `👑 優勝：${winners[0].playerName}`
              : '最終結果'}
        </h1>
        <p className="field-hint">
          全{roomState.totalRounds}ラウンド完了！挑戦者の連続推理と調整師の50/50天秤、両面の駆け引きの結果です。
        </p>

        <div className="form-stack" style={{ gap: 10, textAlign: 'left', marginTop: 6 }}>
          {standings.map((s) => (
            <div key={s.playerId} className={`standing-card ${s.isWinner ? 'standing-card--winner' : ''}`}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                <span className="standing-rank">#{s.rank}</span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--ink-primary)' }}>
                    {s.playerName}
                    {s.isWinner ? ' 👑' : ''}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                    挑戦者：{s.challengerPoints}pt（最長{s.maxStreak}連続） ／ 調整師：{s.balancerPoints}pt（成功{s.balancerSuccesses}回）
                    {s.overweightPenalties > 0 ? ` ／ ⚡振り切れ ${s.overweightPenalties}回` : ''}
                  </div>
                </div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div className="mono" style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--ink-primary)' }}>
                  {s.score}
                </div>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--ink-muted)' }}>POINTS</div>
              </div>
            </div>
          ))}
        </div>

        {(topStreak > 0 || bestBalancers.length > 0) && (
          <div className="role-strip" style={{ textAlign: 'left', marginTop: 4 }}>
            <div className="role-badge-box role-badge-box--challenger">
              <span className="role-badge-caption">最多連続推理レコード</span>
              <span className="role-badge-name">
                {topStreak} 問連続（
                {standings
                  .filter((s) => s.maxStreak === topStreak)
                  .map((s) => s.playerName)
                  .join('・')}
                ）
              </span>
            </div>
            <div className="role-badge-box role-badge-box--balancer">
              <span className="role-badge-caption">天秤の達人（50/50達成）</span>
              <span className="role-badge-name">
                {bestBalancers.length > 0
                  ? `${bestBalancers[0].balancerSuccesses} 回（${bestBalancers
                      .map((s) => s.playerName)
                      .join('・')}）`
                  : '該当なし'}
              </span>
            </div>
          </div>
        )}

        {isHost && (
          <button
            type="button"
            id="btn-reset-to-lobby"
            className="btn btn-primary btn-lg"
            style={{ alignSelf: 'center', minWidth: 260, marginTop: 6 }}
            onClick={onResetToLobby}
          >
            ロビーに戻ってもう一度遊ぶ
          </button>
        )}
      </section>

      {/* Post-Game Review Log (感想戦ログ) */}
      <section className="panel form-stack">
        <div className="panel-header" style={{ marginBottom: 4 }}>
          <h2 className="panel-title">感想戦ログ（全{roomState.roundHistory.length}ラウンド）</h2>
          <span className="tag tag--brass">ALL ANSWERS</span>
        </div>

        <div className="form-stack" style={{ gap: 14 }}>
          {roomState.roundHistory.map((h) => (
            <div key={h.roundNumber} className="history-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="mono" style={{ fontWeight: 800, color: 'var(--ink-primary)' }}>
                    ROUND {h.roundNumber}
                  </span>
                  <span className="tag tag--a">
                    挑戦者：{h.challengerName} ({formatDelta(h.challengerEarnedPoints)})
                  </span>
                  <span className="tag tag--b">
                    調整師：{h.balancerName} ({formatDelta(h.balancerEarnedPoints)})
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
                  合計 A {h.countA} : B {h.countB}{' '}
                  {h.balancerSuccess
                    ? '⚖ PERFECT'
                    : h.overweightPenaltyTarget === 'CHALLENGER'
                      ? '⚡A振り切れ(-1)'
                      : h.overweightPenaltyTarget === 'BALANCER'
                        ? '⚡B振り切れ(-1)'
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
                      テーマ{slot}：{data.themeText}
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
        </div>
      </section>
    </main>
  );
};
