import React, { useState } from 'react';
import { DEFAULT_ROOM_CONFIG, RoomConfig } from '../../../shared/types';
import { normalizeRoomCode } from '../../../server/gameManager';
import { BalanceScale } from './BalanceScale';
import { RuleSettings } from './RuleSettings';

interface HomeViewProps {
  initialTab: 'title' | 'join' | 'create' | 'monitor';
  initialRoomCode: string;
  connected: boolean;
  statusMessage?: string | null;
  onCreateRoom: (hostName: string, hostRole: 'player' | 'monitor', config: RoomConfig) => Promise<boolean>;
  onJoinRoom: (roomCode: string, playerName: string) => Promise<boolean>;
  onJoinMonitor: (roomCode: string) => Promise<boolean>;
  onOpenBriefing: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  initialTab,
  initialRoomCode,
  connected,
  statusMessage,
  onCreateRoom,
  onJoinRoom,
  onJoinMonitor,
  onOpenBriefing,
}) => {
  const [tab, setTab] = useState<'title' | 'join' | 'create' | 'monitor'>(initialTab);
  const [roomCode, setRoomCode] = useState(normalizeRoomCode(initialRoomCode));
  const [playerName, setPlayerName] = useState('');
  const [hostName, setHostName] = useState('');
  const [hostRole, setHostRole] = useState<'player' | 'monitor'>('monitor');
  const [config, setConfig] = useState<RoomConfig>({ ...DEFAULT_ROOM_CONFIG });
  const [showRuleOptions, setShowRuleOptions] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const normalizedCode = normalizeRoomCode(roomCode);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (normalizedCode.length < 4 || !playerName.trim()) return;
    setSubmitting(true);
    await onJoinRoom(normalizedCode, playerName.trim());
    setSubmitting(false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hostRole === 'player' && !hostName.trim()) return;
    setSubmitting(true);
    await onCreateRoom(
      hostRole === 'player' ? hostName.trim() : 'ゲームマスター',
      hostRole,
      config
    );
    setSubmitting(false);
  };

  const handleMonitor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (normalizedCode.length < 4) return;
    setSubmitting(true);
    await onJoinMonitor(normalizedCode);
    setSubmitting(false);
  };

  if (tab === 'title') {
    return (
      <main className="title-stage">
        <div className="title-scale-wrap">
          <BalanceScale
            countA={1}
            countB={1}
            targetHalfCount={1}
            totalCards={2}
            allRevealed={false}
            compact
            hideBadges
            hero
          />
        </div>

        <header className="title-logo-group">
          <h1 className="title-wordmark">
            <span className="hero-title-scale">SCALE</span>
            <span className="hero-title-balancer">BALANCER</span>
          </h1>
          <p className="title-tagline">連続推理 × 50:50天秤</p>
        </header>

        <div className="title-actions">
          <button
            type="button"
            id="btn-home-go-join"
            className="btn btn-primary btn-full btn-lg title-cta-btn"
            onClick={() => setTab('join')}
          >
            部屋に入る
          </button>
          <button
            type="button"
            id="btn-home-go-create"
            className="btn btn-secondary btn-full btn-lg title-cta-btn"
            onClick={() => setTab('create')}
          >
            部屋をつくる
          </button>
        </div>

        <nav className="title-links" aria-label="サブメニュー">
          <button
            type="button"
            id="btn-home-go-monitor"
            className="title-text-link"
            onClick={() => setTab('monitor')}
          >
            GMモニターで見る
          </button>
          <span className="title-link-sep" aria-hidden="true">·</span>
          <button
            type="button"
            id="btn-home-briefing"
            className="title-text-link"
            onClick={onOpenBriefing}
          >
            遊び方
          </button>
        </nav>
      </main>
    );
  }

  return (
    <main className="subscreen-stage">
      <div className="subscreen-nav">
        <button
          type="button"
          className="back-pill-btn"
          onClick={() => setTab('title')}
        >
          ← タイトルへ
        </button>
      </div>

      {tab === 'join' && (
        <form className="panel game-form-panel form-stack" onSubmit={handleJoin}>
          <h1 className="game-form-title">部屋に入る</h1>

          <label className="field">
            <span className="field-label">ルームコード（4文字）</span>
            <input
              id="input-join-code"
              className="text-input text-input--code"
              type="text"
              maxLength={8}
              placeholder="ABCD"
              value={roomCode}
              onChange={(e) => setRoomCode(normalizeRoomCode(e.target.value))}
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              required
            />
          </label>

          <label className="field">
            <span className="field-label">あなたの名前</span>
            <input
              id="input-join-name"
              className="text-input"
              type="text"
              maxLength={16}
              placeholder="例: たなか"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              required
            />
          </label>

          <button
            type="submit"
            id="btn-join-submit"
            className="btn btn-primary btn-full btn-lg"
            disabled={!connected || submitting || normalizedCode.length < 4 || !playerName.trim()}
          >
            {submitting ? '接続中…' : '参加する ▶'}
          </button>

          {submitting && statusMessage && (
            <p className="field-hint" role="status" aria-live="polite" style={{ textAlign: 'center', fontWeight: 700 }}>
              {statusMessage}
            </p>
          )}
        </form>
      )}

      {tab === 'create' && (
        <form className="panel game-form-panel form-stack" onSubmit={handleCreate}>
          <h1 className="game-form-title">部屋をつくる</h1>

          <div className="field">
            <span className="field-label">この端末の役割</span>
            <div className="role-grid">
              <button
                type="button"
                id="role-monitor"
                className={`role-card ${hostRole === 'monitor' ? 'role-card--active' : ''}`}
                onClick={() => setHostRole('monitor')}
              >
                <span className="role-card-title">GMモニター専用</span>
                <span className="role-card-desc">PC・iPadに全体を映す</span>
              </button>
              <button
                type="button"
                id="role-player"
                className={`role-card ${hostRole === 'player' ? 'role-card--active' : ''}`}
                onClick={() => setHostRole('player')}
              >
                <span className="role-card-title">ホスト兼プレイヤー</span>
                <span className="role-card-desc">進行しつつ参加する</span>
              </button>
            </div>
          </div>

          {hostRole === 'player' && (
            <label className="field">
              <span className="field-label">あなたの名前</span>
              <input
                id="input-host-name"
                className="text-input"
                type="text"
                maxLength={16}
                placeholder="例: さとう"
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                required
              />
            </label>
          )}

          <button
            type="button"
            className="lobby-util-pill"
            style={{ alignSelf: 'flex-start' }}
            onClick={() => setShowRuleOptions((v) => !v)}
          >
            ⚙ ルール設定（{config.cycles}周 · 調整師 +{config.balancerPoints}pt） {showRuleOptions ? '▴' : '▾'}
          </button>

          {showRuleOptions && (
            <div className="rule-collapse-box">
              <RuleSettings config={config} onChange={setConfig} />
            </div>
          )}

          <button
            type="submit"
            id="btn-create-submit"
            className="btn btn-primary btn-full btn-lg"
            disabled={!connected || submitting || (hostRole === 'player' && !hostName.trim())}
          >
            {submitting ? '作成中…' : '部屋をつくる ▶'}
          </button>

          {submitting && statusMessage && (
            <p className="field-hint" role="status" aria-live="polite" style={{ textAlign: 'center', fontWeight: 700 }}>
              {statusMessage}
            </p>
          )}
        </form>
      )}

      {tab === 'monitor' && (
        <form className="panel game-form-panel form-stack" onSubmit={handleMonitor}>
          <h1 className="game-form-title">GMモニターで見る</h1>

          <label className="field">
            <span className="field-label">ルームコード（4文字）</span>
            <input
              id="input-monitor-code"
              className="text-input text-input--code"
              type="text"
              maxLength={8}
              placeholder="ABCD"
              value={roomCode}
              onChange={(e) => setRoomCode(normalizeRoomCode(e.target.value))}
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              required
            />
          </label>

          <button
            type="submit"
            id="btn-monitor-submit"
            className="btn btn-primary btn-full btn-lg"
            disabled={!connected || submitting || normalizedCode.length < 4}
          >
            {submitting ? '接続中…' : 'モニターを開く ▶'}
          </button>

          {submitting && statusMessage && (
            <p className="field-hint" role="status" aria-live="polite" style={{ textAlign: 'center', fontWeight: 700 }}>
              {statusMessage}
            </p>
          )}
        </form>
      )}
    </main>
  );
};
