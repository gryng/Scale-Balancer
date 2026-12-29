import React, { useState } from 'react';
import { DEFAULT_ROOM_CONFIG, RoomConfig } from '../../../shared/types';
import { normalizeRoomCode } from '../../../server/gameManager';
import { RuleSettings } from './RuleSettings';

interface HomeViewProps {
  initialTab: 'join' | 'create' | 'monitor';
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
  const [tab, setTab] = useState<'join' | 'create' | 'monitor'>(initialTab);
  const [roomCode, setRoomCode] = useState(normalizeRoomCode(initialRoomCode));
  const [playerName, setPlayerName] = useState('');
  const [hostName, setHostName] = useState('');
  const [hostRole, setHostRole] = useState<'player' | 'monitor'>('monitor');
  const [config, setConfig] = useState<RoomConfig>({ ...DEFAULT_ROOM_CONFIG });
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

  return (
    <main className="main-container">
      <section className="hero">
        <span className="hero-eyebrow">TABLETOP PARTY DEDUCTION GAME</span>
        <div className="hero-logo-box">
          <h1 className="hero-title">
            <span className="hero-title-scale">SCALE</span>
            <span aria-hidden="true" style={{ fontSize: '0.78em' }}>⚖</span>
            <span className="hero-title-balancer">BALANCER</span>
          </h1>
          <p className="hero-subtitle">挑戦者の連続推理 × 調整師の50/50天秤</p>
        </div>
        <p className="hero-desc">
          <strong style={{ color: 'var(--choice-a)' }}>挑戦者（A）</strong>はみんなの好みを読み切って連続正解を狙い、
          <strong style={{ color: 'var(--choice-b)' }}>調整師（B）</strong>は対抗選択肢で2テーマ合計「50 / 50」の完全均衡を狙う対面パーティーゲーム！
        </p>
        <button
          type="button"
          id="btn-home-briefing"
          className="btn btn-secondary btn-sm"
          style={{ marginTop: 4 }}
          onClick={onOpenBriefing}
        >
          ▶ ルール説明を見る（全4スライド）
        </button>
      </section>

      <nav className="tab-bar" aria-label="モード選択">
        <button
          type="button"
          id="tab-join"
          className={`tab-btn ${tab === 'join' ? 'tab-btn--active' : ''}`}
          onClick={() => setTab('join')}
        >
          スマホで参加
        </button>
        <button
          type="button"
          id="tab-create"
          className={`tab-btn ${tab === 'create' ? 'tab-btn--active' : ''}`}
          onClick={() => setTab('create')}
        >
          ルーム作成
        </button>
        <button
          type="button"
          id="tab-monitor"
          className={`tab-btn ${tab === 'monitor' ? 'tab-btn--active' : ''}`}
          onClick={() => setTab('monitor')}
        >
          GM俯瞰画面
        </button>
      </nav>

      {tab === 'join' && (
        <form className="panel form-stack" onSubmit={handleJoin}>
          <div className="panel-header" style={{ marginBottom: 4 }}>
            <h2 className="panel-title">プレイヤーとして参加（スマホ）</h2>
          </div>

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
            {submitting ? '接続中...' : 'ルームに参加する'}
          </button>

          {submitting && statusMessage && (
            <p className="field-hint" role="status" aria-live="polite" style={{ textAlign: 'center', fontWeight: 700 }}>
              {statusMessage}
            </p>
          )}
        </form>
      )}

      {tab === 'create' && (
        <form className="panel form-stack" onSubmit={handleCreate}>
          <div className="panel-header" style={{ marginBottom: 4 }}>
            <h2 className="panel-title">新しいルームを作成</h2>
          </div>

          <div className="field">
            <span className="field-label">この端末の役割</span>
            <div className="role-grid">
              <button
                type="button"
                id="role-monitor"
                className={`role-card ${hostRole === 'monitor' ? 'role-card--active' : ''}`}
                onClick={() => setHostRole('monitor')}
              >
                <span className="role-card-title">GM俯瞰モニター（進行専用）</span>
                <span className="role-card-desc">PC・TV・タブレットに映して天秤と全体を俯瞰表示</span>
              </button>
              <button
                type="button"
                id="role-player"
                className={`role-card ${hostRole === 'player' ? 'role-card--active' : ''}`}
                onClick={() => setHostRole('player')}
              >
                <span className="role-card-title">ホスト兼プレイヤー</span>
                <span className="role-card-desc">自分のスマホで進行しながらゲームにも参加</span>
              </button>
            </div>
          </div>

          {hostRole === 'player' && (
            <label className="field">
              <span className="field-label">ホストのプレイヤー名</span>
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

          <div className="divider" />

          <RuleSettings config={config} onChange={setConfig} />

          <button
            type="submit"
            id="btn-create-submit"
            className="btn btn-primary btn-full btn-lg"
            disabled={!connected || submitting || (hostRole === 'player' && !hostName.trim())}
          >
            {submitting ? 'ルーム作成中...' : 'ルームを作成する'}
          </button>

          {submitting && statusMessage && (
            <p className="field-hint" role="status" aria-live="polite" style={{ textAlign: 'center', fontWeight: 700 }}>
              {statusMessage}
            </p>
          )}
        </form>
      )}

      {tab === 'monitor' && (
        <form className="panel form-stack" onSubmit={handleMonitor}>
          <div className="panel-header" style={{ marginBottom: 4 }}>
            <h2 className="panel-title">ゲームマスター俯瞰画面を開く</h2>
          </div>
          <p className="field-hint">
            すでに作成されたルームにPC・TV・タブレットから接続し、全員の役職・テーマ二択・回答進捗・天秤アニメーション・スコアボードを大きく映し出します。
          </p>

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
            {submitting ? '接続中...' : 'GM俯瞰画面を表示する'}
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
