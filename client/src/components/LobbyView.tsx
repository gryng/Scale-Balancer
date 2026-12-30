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
  const [showQrModal, setShowQrModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [editOrder, setEditOrder] = useState(false);

  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const joinUrl = `${baseUrl}?join=${roomState.roomCode}`;
  const boardUrl = `${baseUrl}?board=${roomState.roomCode}`;

  useEffect(() => {
    QRCode.toDataURL(joinUrl, {
      width: 240,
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
  const totalRounds = count * roomState.config.cycles;

  return (
    <main className={`lobby-stage ${isMonitor ? 'lobby-stage--wide' : ''}`}>
      <div className={isMonitor ? 'lobby-gm-grid' : 'lobby-mobile-stack'}>
        {/* Room Code Centerpiece */}
        <section className="lobby-code-stage">
          <span className="lobby-code-kicker">ROOM CODE</span>
          <button
            type="button"
            id="lobby-room-code"
            className="lobby-code-btn"
            onClick={copyJoinUrl}
            title="タップして参加URLをコピー"
          >
            {roomState.roomCode}
          </button>
          <span className="lobby-copy-hint" role="status" aria-live="polite">
            {copied ? 'URLをコピーしました ✓' : 'タップでURLをコピー'}
          </span>

          {isMonitor && qrDataUrl && (
            <div className="qr-frame" style={{ marginTop: 10 }}>
              <img src={qrDataUrl} alt={`ルーム ${roomState.roomCode} 参加QRコード`} />
            </div>
          )}

          <div className="lobby-util-row">
            {!isMonitor && (
              <button
                type="button"
                id="btn-open-qr"
                className="lobby-util-pill"
                onClick={() => setShowQrModal(true)}
              >
                QRコード
              </button>
            )}
            <button
              type="button"
              id="btn-toggle-rules"
              className="lobby-util-pill"
              onClick={() => setShowRulesModal(true)}
            >
              ⚙ ルール
            </button>
            {!isMonitor && (
              <a
                href={boardUrl}
                target="_blank"
                rel="noreferrer"
                className="lobby-util-pill"
                style={{ textDecoration: 'none' }}
              >
                📺 GM画面
              </a>
            )}
            <button
              type="button"
              id="btn-lobby-briefing"
              className="lobby-util-pill"
              onClick={onOpenBriefing}
            >
              遊び方
            </button>
          </div>
        </section>

        {/* Player Seat Coasters */}
        <section className="lobby-seats-stage">
          <div className="lobby-seats-head">
            <h2 className="lobby-seats-title">
              メンバー <span className="lobby-seats-count">{count}人</span>
            </h2>
            {isHost && count >= 2 && (
              <button
                type="button"
                id="btn-edit-order"
                className={`lobby-util-pill ${editOrder ? 'lobby-util-pill--active' : ''}`}
                onClick={() => setEditOrder((v) => !v)}
              >
                {editOrder ? '完了' : '順番を編集'}
              </button>
            )}
          </div>

          {isHost && editOrder && count >= 2 && (
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                id="btn-shuffle-order"
                className="lobby-util-pill"
                onClick={onShuffleOrder}
              >
                🎲 シャッフル
              </button>
            </div>
          )}

          {count === 0 ? (
            <p className="wait-whisper" style={{ padding: '24px 0' }}>
              参加を待っています…（3人以上・推奨5〜6人）
            </p>
          ) : (
            <div className="seat-coaster-grid">
              {roomState.players.map((p, idx) => (
                <div
                  key={p.id}
                  className={`seat-coaster ${p.id === myPlayerId ? 'seat-coaster--me' : ''}`}
                >
                  <div className="seat-coaster-main">
                    <span className="player-order-num">{idx + 1}</span>
                    <span className={`status-dot ${p.connected ? '' : 'status-dot--off'}`} />
                    <span className="seat-coaster-name">
                      {p.name}
                      {p.id === myPlayerId ? '（あなた）' : ''}
                    </span>
                    {p.isHost && <span className="tag tag--brass">HOST</span>}
                    {idx === 0 && count >= 2 && <span className="tag tag--a">R1挑戦</span>}
                    {idx === 1 && count >= 2 && <span className="tag tag--b">R1調整</span>}
                  </div>

                  {isHost && editOrder && (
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

          <div className="lobby-cta-wrap">
            {isHost ? (
              <button
                type="button"
                id="btn-start-game"
                className="btn btn-primary btn-full btn-lg"
                disabled={!canStart}
                onClick={onStartGame}
              >
                {canStart
                  ? `ゲームを開始する（全${totalRounds}ラウンド） ▶`
                  : `あと${3 - count}人で開始できます`}
              </button>
            ) : (
              <p className="wait-whisper" role="status">
                ホストの開始を待っています…
              </p>
            )}
          </div>
        </section>
      </div>

      {/* QR Code Modal (for mobile/tablet hosts & guests) */}
      {showQrModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="参加QRコード"
          onClick={() => setShowQrModal(false)}
        >
          <div className="compact-modal" onClick={(e) => e.stopPropagation()}>
            <div className="menu-drawer-header">
              <span className="menu-drawer-title">参加QRコード</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowQrModal(false)}
              >
                閉じる
              </button>
            </div>
            <div className="code-display" style={{ textAlign: 'center' }}>
              {roomState.roomCode}
            </div>
            {qrDataUrl && (
              <div className="qr-frame" style={{ alignSelf: 'center' }}>
                <img src={qrDataUrl} alt={`ルーム ${roomState.roomCode} 参加QRコード`} />
              </div>
            )}
            <button
              type="button"
              id="btn-copy-invite"
              className="btn btn-primary btn-full"
              onClick={copyJoinUrl}
            >
              {copied ? 'URLをコピーしました ✓' : '参加URLをコピー'}
            </button>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRulesModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="ルール設定"
          onClick={() => setShowRulesModal(false)}
        >
          <div className="compact-modal" onClick={(e) => e.stopPropagation()}>
            <div className="menu-drawer-header">
              <span className="menu-drawer-title">⚙ ルール設定</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowRulesModal(false)}
              >
                閉じる
              </button>
            </div>
            <RuleSettings config={roomState.config} onChange={onUpdateConfig} disabled={!isHost} />
          </div>
        </div>
      )}
    </main>
  );
};
