import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { PublicRoomState, RoomConfig } from '../../../shared/types';
import { RuleSettings } from './RuleSettings';

interface LobbyViewProps {
  roomState: PublicRoomState;
  isHost: boolean;
  isMonitor: boolean;
  myPlayerId: string | null;
  onUpdateConfig: (config: RoomConfig) => void;
  onKickPlayer: (targetPlayerId: string) => void;
  onShuffleOrder: () => void;
  onMovePlayer: (targetPlayerId: string, direction: 'up' | 'down') => void;
  onStartGame: () => void;
  onOpenBriefing: () => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  roomState,
  isHost,
  isMonitor,
  myPlayerId,
  onUpdateConfig,
  onKickPlayer,
  onShuffleOrder,
  onMovePlayer,
  onStartGame,
  onOpenBriefing,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const joinUrl = `${baseUrl}?join=${roomState.roomCode}`;
  const boardUrl = `${baseUrl}?board=${roomState.roomCode}`;

  useEffect(() => {
    QRCode.toDataURL(joinUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#1f2430', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [joinUrl]);

  const copyJoinUrl = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const count = roomState.players.length;
  const canStart = count >= 3;
  const responderCount = Math.max(0, count - 2);
  const totalRounds = count * roomState.config.cycles;

  return (
    <main className={`main-container ${isMonitor ? 'main-container--wide' : ''}`}>
      <div className={isMonitor ? 'lobby-gm-grid' : 'form-stack'}>
        <section className="panel panel--accent lobby-hero">
          <span className="hero-eyebrow">ROOM CODE</span>
          <div className="code-display" id="lobby-room-code">
            {roomState.roomCode}
          </div>
          {qrDataUrl && (
            <div className="qr-frame">
              <img src={qrDataUrl} alt={`ルーム ${roomState.roomCode} 参加QRコード`} />
            </div>
          )}
          <p className="field-hint">
            参加者は各自のスマホでQRコードを読み取るか、4文字のルームコードを入力して参加
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              id="btn-copy-invite"
              className="btn btn-secondary btn-sm"
              onClick={copyJoinUrl}
            >
              {copied ? 'コピーしました ✓' : '参加URLをコピー'}
            </button>
            <button
              type="button"
              id="btn-lobby-briefing"
              className="btn btn-secondary btn-sm"
              onClick={onOpenBriefing}
            >
              ▶ ルール説明を開く
            </button>
            {!isMonitor && (
              <a
                href={boardUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-secondary btn-sm"
                style={{ textDecoration: 'none' }}
              >
                GM俯瞰画面を別タブで開く
              </a>
            )}
          </div>
        </section>

        <div className="form-stack">
          <section className="panel form-stack">
            <div className="panel-header" style={{ marginBottom: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 className="panel-title">参加プレイヤー（{count}人）</h2>
                <span className="tag tag--brass">
                  {count >= 5 && count <= 6
                    ? '推奨人数 ✦'
                    : count >= 4
                      ? 'プレイ可能'
                      : '推奨 5〜6人（3人〜開始可）'}
                </span>
              </div>
              {isHost && count >= 2 && (
                <button
                  type="button"
                  id="btn-shuffle-order"
                  className="btn btn-secondary btn-sm"
                  onClick={onShuffleOrder}
                >
                  順番シャッフル
                </button>
              )}
            </div>

            {count >= 3 && (
              <p className="field-hint">
                全 <strong>{totalRounds}ラウンド</strong> ／ 1ラウンドあたり回答者 <strong>{responderCount}人</strong>（2問合計 <strong>{responderCount * 2}個</strong>・半々目標 <strong>{responderCount}:{responderCount}</strong>）
              </p>
            )}

            {count === 0 ? (
              <p className="field-hint" style={{ textAlign: 'center', padding: '18px 0' }}>
                スマホからの参加を待っています...（3人以上で開始可能／5〜6人推奨）
              </p>
            ) : (
              <div className="player-list">
                {roomState.players.map((p, idx) => (
                  <div key={p.id} className="player-row">
                    <div className="player-row-left">
                      <span className="player-order-num">{idx + 1}</span>
                      <span className={`status-dot ${p.connected ? '' : 'status-dot--off'}`} />
                      <span style={{ fontWeight: 800 }}>
                        {p.name}
                        {p.id === myPlayerId ? '（あなた）' : ''}
                      </span>
                      {p.isHost && <span className="tag tag--brass">HOST</span>}
                      {idx === 0 && count >= 2 && <span className="tag tag--a">R1 挑戦者</span>}
                      {idx === 1 && count >= 2 && <span className="tag tag--b">R1 調整師</span>}
                    </div>

                    {isHost && (
                      <div className="player-row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          title="順番を上に"
                          disabled={idx === 0}
                          onClick={() => onMovePlayer(p.id, 'up')}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="順番を下に"
                          disabled={idx === count - 1}
                          onClick={() => onMovePlayer(p.id, 'down')}
                        >
                          ↓
                        </button>
                        {!p.isHost && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => onKickPlayer(p.id)}
                          >
                            退出
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {isHost ? (
              <button
                type="button"
                id="btn-start-game"
                className="btn btn-primary btn-full btn-lg"
                disabled={!canStart}
                onClick={onStartGame}
              >
                {canStart
                  ? `ゲームを開始する（全${totalRounds}ラウンド）`
                  : `あと${3 - count}人以上の参加が必要です`}
              </button>
            ) : (
              <div className="wait-card" style={{ padding: '14px 16px' }} role="status">
                <span className="wait-card-badge">☕ 今は操作不要（待機中）</span>
                <p className="wait-card-desc">
                  ホストが「ゲームを開始する」を押すまで、このままお待ちください。
                </p>
              </div>
            )}
          </section>

          <section className="panel form-stack">
            <div className="panel-header" style={{ marginBottom: showRules ? 8 : 0 }}>
              <h2 className="panel-title">ルール設定</h2>
              <button
                type="button"
                id="btn-toggle-rules"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowRules((v) => !v)}
              >
                {showRules ? '閉じる' : isHost ? '変更する' : '確認する'}
              </button>
            </div>

            {!showRules ? (
              <p className="field-hint">
                周回数：{roomState.config.cycles}周 ／ 調整師成功：+{roomState.config.balancerPoints}点 ／ 振り切れペナルティ：-1点 ／ 回答者：0点（正直回答）
              </p>
            ) : (
              <RuleSettings config={roomState.config} onChange={onUpdateConfig} disabled={!isHost} />
            )}
          </section>
        </div>
      </div>
    </main>
  );
};
