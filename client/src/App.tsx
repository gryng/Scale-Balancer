import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GMMonitorView } from './components/GMMonitorView';
import { HomeView } from './components/HomeView';
import { LobbyView } from './components/LobbyView';
import { PlayerGameView } from './components/PlayerGameView';
import { ResultsView } from './components/ResultsView';
import { RulePresentationModal } from './components/RulePresentationModal';
import { useFirestoreGame } from './hooks/useFirestoreGame';
import { useSound } from './hooks/useSound';
import { buildDevPreview, PreviewScene } from './devPreview';
import { normalizeRoomCode } from '../../server/gameManager';

function parseUrlParams(): {
  tab: 'title' | 'join' | 'create' | 'monitor';
  code: string;
  autoBoard: boolean;
  preview: PreviewScene | null;
} {
  const params = new URLSearchParams(window.location.search);
  const rawPreview = import.meta.env.DEV ? params.get('preview') : null;
  const validScenes: PreviewScene[] = [
    'lobby',
    'gm_intro',
    'gm_secret_setup',
    'gm_theme_answer',
    'gm_reveal',
    'gm_suspense_hot',
    'gm_miss',
    'gm_perfect',
    'gm_remaining_reach',
    'gm_balanced',
    'gm_fail',
    'gm_overweight_a',
    'gm_overweight_b',
    'player_intro',
    'player_wait',
    'player_write',
    'player_write_t2',
    'player_balancer',
    'player_balancer_t2',
    'player_answer',
    'player_challenger',
    'player_suspense_hot',
    'player_remaining_reach',
    'player_verdict',
    'results',
  ];
  const preview =
    rawPreview && validScenes.includes(rawPreview as PreviewScene)
      ? (rawPreview as PreviewScene)
      : null;

  const joinCode = params.get('join');
  if (joinCode) {
    return { tab: 'join', code: normalizeRoomCode(joinCode), autoBoard: false, preview };
  }
  const boardCode = params.get('board');
  if (boardCode) {
    return { tab: 'monitor', code: normalizeRoomCode(boardCode), autoBoard: true, preview };
  }
  return { tab: 'title', code: '', autoBoard: false, preview };
}

export const App: React.FC = () => {
  const initialParams = useMemo(() => parseUrlParams(), []);
  const devPreviewData = useMemo(
    () => (initialParams.preview ? buildDevPreview(initialParams.preview) : null),
    [initialParams.preview]
  );
  const sound = useSound(initialParams.autoBoard);
  const game = useFirestoreGame(sound.play);

  const effectiveSession = devPreviewData?.session ?? game.session;
  const effectiveRoomState = devPreviewData?.roomState ?? game.roomState;
  const effectivePersonal = devPreviewData ? devPreviewData.personal : game.personal;

  const [menuOpen, setMenuOpen] = useState(false);
  const [briefingOpen, setBriefingOpen] = useState(false);
  const autoJoinedBoardRef = useRef(false);

  // Auto-enable sound for GM monitor / host
  useEffect(() => {
    if (effectiveSession?.role === 'monitor') {
      sound.setEnabled(true);
    }
  }, [effectiveSession?.role]);

  // Auto-join GM monitor when opened via ?board=CODE
  useEffect(() => {
    if (
      !devPreviewData &&
      initialParams.autoBoard &&
      initialParams.code.length === 4 &&
      game.connected &&
      !game.session &&
      !autoJoinedBoardRef.current
    ) {
      autoJoinedBoardRef.current = true;
      game.joinMonitor(initialParams.code);
    }
  }, [devPreviewData, initialParams, game.connected, game.session, game.joinMonitor]);

  // Close menu on Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  // Screen Wake Lock while inside a room to prevent mobile screens from sleeping
  useEffect(() => {
    if (!effectiveRoomState) return;
    let wakeLock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };

    const requestLock = async () => {
      try {
        if (nav.wakeLock) {
          wakeLock = await nav.wakeLock.request('screen');
        }
      } catch {
        // ignore unsupported wake lock
      }
    };

    requestLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        requestLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      wakeLock?.release().catch(() => {});
    };
  }, [Boolean(effectiveRoomState)]);

  const isMonitor = effectiveSession?.role === 'monitor';
  const isHost = Boolean(effectiveSession?.isHost);
  const isActiveGame = Boolean(
    effectiveRoomState &&
      effectiveRoomState.phase !== 'LOBBY' &&
      effectiveRoomState.phase !== 'GAME_OVER'
  );

  const sortedDrawerPlayers = useMemo(() => {
    if (!effectiveRoomState) return [];
    return [...effectiveRoomState.players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.maxStreak - a.maxStreak;
    });
  }, [effectiveRoomState]);

  const handleLeave = () => {
    setMenuOpen(false);
    game.leaveRoom();
  };

  return (
    <div className="app-shell">
      {!isActiveGame && (
        <div className="floating-chrome">
          {effectiveRoomState ? (
            <span className="room-corner-chip">
              <span aria-hidden="true">⚖</span>
              <span className="mono">{effectiveRoomState.roomCode}</span>
            </span>
          ) : (
            <span />
          )}

          <button
            type="button"
            id="btn-open-menu"
            className="corner-menu-btn"
            onClick={() => setMenuOpen(true)}
            aria-label="メニューを開く"
            aria-expanded={menuOpen}
          >
            ☰
          </button>
        </div>
      )}

      {/* Slide-Over Settings & Room Menu */}
      {menuOpen && (
        <div
          className="menu-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="メニュー"
          onClick={() => setMenuOpen(false)}
        >
          <div className="menu-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="menu-drawer-header">
              <span className="menu-drawer-title">⚖ MENU</span>
              <button
                type="button"
                id="btn-close-menu"
                className="btn btn-secondary btn-sm"
                onClick={() => setMenuOpen(false)}
              >
                閉じる
              </button>
            </div>

            {effectiveRoomState && effectiveRoomState.phase !== 'LOBBY' && (
              <div className="menu-section">
                <span className="menu-section-label">現在のスコア</span>
                <div className="drawer-score-list">
                  {sortedDrawerPlayers.map((p) => {
                    const isC = effectiveRoomState.round?.challengerId === p.id;
                    const isB = effectiveRoomState.round?.balancerId === p.id;
                    const isMe = effectiveSession?.playerId === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`drawer-score-row ${isMe ? 'drawer-score-row--me' : ''}`}
                      >
                        <div className="drawer-score-left">
                          <span className="drawer-score-role" aria-hidden="true">
                            {isC ? '🔥' : isB ? '⚖' : '✋'}
                          </span>
                          <span className="drawer-score-name">
                            {p.name}
                            {isMe ? '（あなた）' : ''}
                          </span>
                        </div>
                        <span className="mono drawer-score-pts">{p.score}pt</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="menu-section">
              <span className="menu-section-label">オプション設定</span>

              <label className="toggle-row">
                <div className="toggle-text">
                  <span className="toggle-title">効果音（SE）</span>
                  <span className="toggle-desc">カード開封・連続正解・天秤均衡ファンファーレ</span>
                </div>
                <span className="switch">
                  <input
                    id="btn-toggle-sound"
                    type="checkbox"
                    checked={sound.enabled}
                    onChange={(e) => sound.setEnabled(e.target.checked)}
                  />
                  <span className="switch-track" />
                </span>
              </label>

              <button
                type="button"
                id="btn-menu-briefing"
                className="btn btn-secondary btn-sm btn-full"
                onClick={() => {
                  setMenuOpen(false);
                  setBriefingOpen(true);
                }}
              >
                ▶ ルール説明を見る
              </button>
            </div>

            {effectiveRoomState && (
              <div className="menu-section">
                <span className="menu-section-label">ルーム情報</span>
                <div className="history-card" style={{ padding: 12, gap: 4, fontSize: '0.8rem' }}>
                  <div>
                    ルームコード：
                    <span className="mono" style={{ color: 'var(--brass-bright)', fontWeight: 700 }}>
                      {effectiveRoomState.roomCode}
                    </span>
                  </div>
                  <div>
                    表示モード：{isMonitor ? 'GM俯瞰モニター' : 'プレイヤー'}
                    {isHost ? ' / ホスト' : ''}
                  </div>
                  <div>
                    参加人数：{effectiveRoomState.players.length}人 ／ 調整師成功：+{effectiveRoomState.config.balancerPoints}点
                  </div>
                </div>
              </div>
            )}

            {game.session && (
              <div className="menu-footer">
                {isHost && game.roomState && game.roomState.phase !== 'LOBBY' && (
                  <button
                    type="button"
                    id="btn-menu-reset-lobby"
                    className="btn btn-secondary btn-sm btn-full"
                    onClick={() => {
                      setMenuOpen(false);
                      game.resetToLobby();
                    }}
                  >
                    ゲームを中断してロビーへ戻る
                  </button>
                )}
                <button
                  type="button"
                  id="btn-leave-room"
                  className="btn btn-danger btn-sm btn-full"
                  onClick={handleLeave}
                >
                  ルームから退出する
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {(game.reconnecting || game.error) && (
        <div
          style={{
            maxWidth: 580,
            width: '100%',
            margin: isActiveGame ? '8px auto 0' : '58px auto 0',
            padding: '0 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            position: 'relative',
            zIndex: 45,
          }}
        >
          {game.reconnecting && (
            <div
              className="error-banner"
              style={{
                background: 'var(--mustard-soft)',
                borderColor: 'var(--border-ink)',
                color: 'var(--ink-primary)',
              }}
              role="status"
            >
              <span>{game.statusMessage || 'ホストへ再接続しています...'}</span>
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={game.retryReconnectNow}
              >
                今すぐ再接続
              </button>
            </div>
          )}

          {game.error && (
            <div className="error-banner" role="alert">
              <span>{game.error}</span>
              <div style={{ display: 'flex', gap: 6 }}>
                {game.session && !game.session.isHost && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={game.retryReconnectNow}
                  >
                    再接続
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => game.setError(null)}
                >
                  閉じる
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {!effectiveRoomState ? (
        <HomeView
          initialTab={initialParams.tab}
          initialRoomCode={initialParams.code}
          connected={game.connected}
          statusMessage={game.statusMessage}
          onCreateRoom={game.createRoom}
          onJoinRoom={game.joinRoom}
          onJoinMonitor={game.joinMonitor}
          onOpenBriefing={() => setBriefingOpen(true)}
        />
      ) : effectiveRoomState.phase === 'LOBBY' ? (
        <LobbyView
          roomState={effectiveRoomState}
          isHost={isHost}
          isMonitor={isMonitor}
          myPlayerId={effectiveSession?.playerId ?? null}
          onUpdateConfig={game.updateConfig}
          onKickPlayer={game.kickPlayer}
          onShuffleOrder={game.shuffleLobbyOrder}
          onMovePlayer={game.moveLobbyPlayer}
          onStartGame={game.startGame}
          onOpenBriefing={() => setBriefingOpen(true)}
        />
      ) : effectiveRoomState.phase === 'GAME_OVER' ? (
        <ResultsView
          roomState={effectiveRoomState}
          isHost={isHost}
          isMonitor={isMonitor}
          onResetToLobby={game.resetToLobby}
        />
      ) : isMonitor ? (
        <GMMonitorView
          roomState={effectiveRoomState}
          isHost={isHost}
          onOpenMenu={() => setMenuOpen(true)}
          onProceedFromIntro={game.proceedFromIntro}
          onSelectCard={game.selectCard}
          onDeclareAndFlip={game.declareAndFlipCard}
          onRevealSingleRemaining={game.revealSingleRemainingCard}
          onRevealAllRemaining={game.revealAllRemainingCards}
          onNextRound={game.nextRound}
        />
      ) : (
        <PlayerGameView
          roomState={effectiveRoomState}
          personal={effectivePersonal}
          myPlayerId={effectiveSession?.playerId ?? null}
          isHost={isHost}
          onOpenMenu={() => setMenuOpen(true)}
          onProceedFromIntro={game.proceedFromIntro}
          onRerollTheme={game.rerollTheme}
          onSubmitChallengerChoice={game.submitChallengerChoice}
          onSubmitBalancerChoice={game.submitBalancerChoice}
          onSubmitAnswer={game.submitAnswer}
          onSelectCard={game.selectCard}
          onDeclareAndFlip={game.declareAndFlipCard}
          onRevealSingleRemaining={game.revealSingleRemainingCard}
          onRevealAllRemaining={game.revealAllRemainingCards}
          onNextRound={game.nextRound}
        />
      )}

      <RulePresentationModal
        open={briefingOpen}
        onClose={() => setBriefingOpen(false)}
        config={effectiveRoomState?.config}
      />
    </div>
  );
};
