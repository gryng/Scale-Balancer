import React, { useEffect, useState } from 'react';
import { PendingRevealState } from '../../../shared/types';

interface RevealSuspenseOverlayProps {
  pending: PendingRevealState;
  themeText: string;
  predictedText: string;
  isMatchPoint: boolean;
  isHost: boolean;
  compact?: boolean;
}

type SuspenseStage = 'lift' | 'tease' | 'hold';

export const RevealSuspenseOverlay: React.FC<RevealSuspenseOverlayProps> = ({
  pending,
  themeText,
  predictedText,
  isMatchPoint,
  isHost,
  compact = false,
}) => {
  const tier: 0 | 1 | 2 | 3 =
    isMatchPoint || pending.streakBefore >= 3
      ? 3
      : (Math.min(pending.streakBefore, 2) as 0 | 1 | 2);

  const displayDurMs = isHost
    ? pending.durationMs
    : Math.max(950, pending.durationMs - 180);

  const [stage, setStage] = useState<SuspenseStage>('lift');

  useEffect(() => {
    setStage('lift');
    const timers: ReturnType<typeof setTimeout>[] = [];

    if (tier >= 1) {
      timers.push(setTimeout(() => setStage('tease'), Math.round(displayDurMs * 0.36)));
      timers.push(setTimeout(() => setStage('hold'), Math.round(displayDurMs * 0.72)));
    } else {
      timers.push(setTimeout(() => setStage('hold'), Math.round(displayDurMs * 0.65)));
    }

    // Optional subtle haptic heartbeat pulses on supported Android devices
    try {
      if (tier >= 1 && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        if (tier === 1) {
          navigator.vibrate([30, 120, 40]);
        } else if (tier === 2) {
          navigator.vibrate([40, 110, 50, 260, 45, 95, 60]);
        } else {
          navigator.vibrate([50, 110, 65, 320, 50, 90, 70, 210, 55, 80, 80]);
        }
      }
    } catch {
      // ignore unsupported vibration API
    }

    return () => {
      for (const t of timers) clearTimeout(t);
    };
  }, [pending.cardId, pending.startedAt, displayDurMs, tier]);

  const clutchBadge = isMatchPoint
    ? '👑 パーフェクト王手！！'
    : pending.streakBefore >= 3
      ? `🔥 ${pending.streakBefore + 1}問連続チャレンジ！！`
      : pending.streakBefore >= 1
        ? `🔥 ${pending.streakBefore + 1}問目チャレンジ`
        : `お題 ${pending.slot}`;

  const emblem = stage === 'lift' ? '🔒' : stage === 'tease' ? '👀' : '⚡';

  const caption =
    stage === 'lift'
      ? 'めくります…'
      : stage === 'tease'
        ? tier >= 2
          ? 'あ、まだ…！'
          : 'いくよ…'
        : '……！';

  return (
    <div
      className={[
        'suspense-overlay',
        `suspense-overlay--tier-${tier}`,
        compact ? 'suspense-overlay--compact' : '',
        stage === 'hold' ? 'suspense-overlay--hold' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      role="status"
      aria-live="assertive"
      style={{ '--suspense-dur': `${displayDurMs}ms` } as React.CSSProperties}
    >
      {/* Pulsing Heartbeat Rings */}
      {tier >= 1 && (
        <div className="suspense-pulse-layer" aria-hidden="true">
          <span className="suspense-pulse-ring suspense-pulse-ring--1" />
          {tier >= 2 && <span className="suspense-pulse-ring suspense-pulse-ring--2" />}
        </div>
      )}

      {/* Top Clutch Badge */}
      <div
        className={[
          'suspense-clutch-badge',
          tier >= 2 ? 'suspense-clutch-badge--hot' : '',
          isMatchPoint ? 'suspense-clutch-badge--matchpoint' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {clutchBadge}
      </div>

      {/* Giant 3D Peel-Tease-Hold Card */}
      <div className="suspense-hero-scene">
        <div
          key={`${pending.cardId}-${pending.startedAt}`}
          className={`suspense-hero-inner suspense-hero-inner--tier-${tier}`}
        >
          <div
            className={`suspense-hero-card ${
              pending.predictedChoice === 'A'
                ? 'suspense-hero-card--pred-a'
                : 'suspense-hero-card--pred-b'
            }`}
          >
            <div className="suspense-hero-card-inner">
              <span className="suspense-hero-slot">お題 {pending.slot}</span>
              <div className={`suspense-hero-emblem suspense-hero-emblem--${stage}`} aria-hidden="true">
                {emblem}
              </div>
              <div className="suspense-hero-player">{pending.playerName}</div>
              {themeText && <div className="suspense-hero-theme">{themeText}</div>}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Prediction Pill & Dynamic Caption */}
      <div className="suspense-footer">
        <span
          className={`suspense-pred-pill ${
            pending.predictedChoice === 'A' ? 'suspense-pred-pill--a' : 'suspense-pred-pill--b'
          }`}
        >
          予想：{pending.predictedChoice}「{predictedText}」
        </span>
        <div
          className={[
            'suspense-caption',
            stage === 'hold' ? 'suspense-caption--hold' : '',
            stage === 'tease' ? 'suspense-caption--tease' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {caption}
        </div>
      </div>
    </div>
  );
};
