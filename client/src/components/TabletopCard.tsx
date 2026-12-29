import React from 'react';
import { ChoiceKey, PublicCard } from '../../../shared/types';

interface TabletopCardProps {
  card: PublicCard;
  choiceAText: string;
  choiceBText: string;
  isSelected?: boolean;
  isSuspense?: boolean;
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
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={sceneClasses}
      disabled={!interactive}
      onClick={onClick}
      style={{
        transform: !isSelected && !isSuspense ? `rotate(${tiltDeg}deg)` : undefined,
        opacity: 1,
      }}
      aria-label={`${card.playerName} テーマ${card.slot} ${
        card.revealed && actualChoice ? `${actualChoice} ${choiceLabel}` : '伏せカード'
      }`}
    >
      <div className={`tcard-inner ${card.revealed ? 'tcard-inner--flipped' : ''}`}>
        {/* BACK FACE (Ornate Linen/Gold Card Back) */}
        <div className="tcard-face tcard-back">
          <div className="tcard-back-inner">
            <span
              className="mono"
              style={{
                fontSize: '0.66rem',
                fontWeight: 800,
                letterSpacing: '0.12em',
                color: '#e6c278',
              }}
            >
              THEME {card.slot}
            </span>

            <div className="tcard-back-emblem" aria-hidden="true">
              {isSuspense ? '🥁' : '⚖'}
            </div>

            <div className="tcard-back-nameplate">{card.playerName}</div>

            <span
              style={{
                fontSize: '0.64rem',
                fontWeight: 800,
                letterSpacing: '0.08em',
                color: isSuspense || isSelected ? '#f6c945' : 'rgba(230, 194, 120, 0.72)',
              }}
            >
              {isSuspense
                ? 'OPENING…'
                : isSelected
                  ? '✦ 選択中'
                  : interactive
                    ? 'タップして選択'
                    : 'SECRET'}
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
