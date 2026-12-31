import React from 'react';
import { ChoiceKey, PublicCard } from '../../../shared/types';

interface TabletopCardProps {
  card: PublicCard;
  choiceAText: string;
  choiceBText: string;
  isSelected?: boolean;
  isSuspense?: boolean;
  suspenseTier?: 0 | 1 | 2 | 3;
  suspenseDurationMs?: number;
  suspenseLabel?: string;
  justRevealed?: boolean;
  interactive?: boolean;
  tiltDeg?: number;
  compact?: boolean;
  onClick?: () => void;
}

export const TabletopCard: React.FC<TabletopCardProps> = ({
  card,
  choiceAText,
  choiceBText,
  isSelected = false,
  isSuspense = false,
  suspenseTier = 0,
  suspenseDurationMs,
  suspenseLabel,
  justRevealed = false,
  interactive = false,
  tiltDeg = 0,
  compact = false,
  onClick,
}) => {
  const actualChoice: ChoiceKey | null = card.actualChoice;
  const choiceLabel =
    actualChoice === 'A' ? choiceAText : actualChoice === 'B' ? choiceBText : '';

  const sceneClasses = [
    'tcard-scene',
    compact ? 'tcard-scene--compact' : '',
    interactive ? 'tcard-scene--interactive' : '',
    isSelected ? 'tcard-scene--selected' : '',
    isSuspense ? 'tcard-scene--suspense' : '',
    isSuspense ? `tcard-scene--tier-${suspenseTier}` : '',
    justRevealed ? 'tcard-scene--just-revealed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const cardStyle: React.CSSProperties = {
    transform: !isSelected && !isSuspense ? `rotate(${tiltDeg}deg)` : undefined,
    opacity: 1,
    ...(isSuspense && suspenseDurationMs
      ? ({ '--suspense-dur': `${suspenseDurationMs}ms` } as React.CSSProperties)
      : {}),
  };

  return (
    <button
      type="button"
      className={sceneClasses}
      disabled={!interactive}
      onClick={onClick}
      style={cardStyle}
      aria-label={`${card.playerName} お題${card.slot} ${
        card.revealed && actualChoice ? `${actualChoice} ${choiceLabel}` : '伏せられた答え'
      }`}
    >
      <div className={`tcard-inner ${card.revealed ? 'tcard-inner--flipped' : ''}`}>
        {/* BACK FACE (Ornate Linen/Gold Tile Back) */}
        <div className="tcard-face tcard-back">
          <div className="tcard-back-inner">
            <span
              className="mono"
              style={{
                fontSize: '0.66rem',
                fontWeight: 800,
                letterSpacing: '0.1em',
                color: '#e6c278',
              }}
            >
              お題 {card.slot}
            </span>

            <div className="tcard-back-emblem" aria-hidden="true">
              {isSuspense ? '🥁' : '🔒'}
            </div>

            <div className="tcard-back-nameplate">{card.playerName}</div>

            <span
              style={{
                fontSize: '0.64rem',
                fontWeight: 800,
                letterSpacing: '0.04em',
                color: isSuspense || isSelected ? '#f6c945' : 'rgba(230, 194, 120, 0.76)',
              }}
            >
              {isSuspense
                ? suspenseLabel ?? 'オープン中…'
                : isSelected
                  ? '✦ 選択中'
                  : interactive
                    ? 'タップして予想'
                    : 'ひみつ'}
            </span>
          </div>
        </div>

        {/* FRONT FACE (Vivid Coral Red A or Turquoise B Physical Card) */}
        <div
          className={`tcard-face tcard-front ${
            actualChoice === 'A' ? 'tcard-front--a' : 'tcard-front--b'
          }`}
        >
          <div className="tcard-front-inner">
            <span className="tcard-corner-idx tcard-corner-idx--tl">{actualChoice ?? ''}</span>
            <span className="tcard-corner-idx tcard-corner-idx--br">{actualChoice ?? ''}</span>

            <span className="tcard-front-player">{card.playerName}</span>

            <div className="tcard-front-choice">{choiceLabel}</div>

            {card.openedDuringStreak && card.isCorrect === true ? (
              <span className="tcard-stamp tcard-stamp--ok">✓ 正解</span>
            ) : card.openedDuringStreak && card.isCorrect === false ? (
              <span className="tcard-stamp tcard-stamp--ng">✕ 外れ</span>
            ) : (
              <span className="tcard-stamp">集計</span>
            )}
          </div>
        </div>
      </div>
    </button>
  );
};
