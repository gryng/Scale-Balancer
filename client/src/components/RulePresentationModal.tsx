import React, { useState } from 'react';
import { DEFAULT_ROOM_CONFIG, RoomConfig } from '../../../shared/types';

interface RulePresentationModalProps {
  open: boolean;
  onClose: () => void;
  config?: RoomConfig;
}

export const RulePresentationModal: React.FC<RulePresentationModalProps> = ({
  open,
  onClose,
  config = DEFAULT_ROOM_CONFIG,
}) => {
  const [slide, setSlide] = useState(0);

  if (!open) return null;

  const slides = [
    {
      eyebrow: 'SLIDE 01 / 04 — OVERVIEW',
      title: '天秤を巡る、2つの役割の心理戦！',
      body: (
        <div className="form-stack">
          <p className="field-hint" style={{ fontSize: '0.92rem', color: 'var(--ink-primary)' }}>
            毎ラウンド、プレイヤーは <strong style={{ color: 'var(--choice-a)' }}>「挑戦者（1人）」</strong>、<strong style={{ color: 'var(--choice-b)' }}>「調整師（1人）」</strong>、そして <strong>「回答者（残り全員）」</strong> に分かれます。
          </p>
          <div className="role-strip">
            <div className="role-badge-box role-badge-box--challenger">
              <span className="role-badge-caption">挑戦者（コーラルレッド A）</span>
              <span className="role-badge-name">選択肢 A を決定</span>
              <span className="field-hint">みんなの好みを読み切り、<strong>連続正解した枚数</strong>がそのまま得点！</span>
            </div>
            <div className="role-badge-box role-badge-box--balancer">
              <span className="role-badge-caption">調整師（ターコイズ B）</span>
              <span className="role-badge-name">対抗の選択肢 B を決定</span>
              <span className="field-hint">
                2テーマ合計で A と B が<strong>ちょうど半々（50/50）</strong>になれば <strong>+{config.balancerPoints}点</strong>！
              </span>
            </div>
          </div>
          <p className="field-hint">
            ※ <strong>回答者</strong>は各テーマで「自分に正直な方」を秘密裏に選びます（回答中は0点）。答え終わったらスマホを置いて会話とリアクションを楽しもう！
          </p>
        </div>
      ),
    },
    {
      eyebrow: 'SLIDE 02 / 04 — STEP 1 & 2',
      title: '2つのテーマを連続出題（結果はまだ非公開！）',
      body: (
        <div className="form-stack">
          <p className="field-hint" style={{ fontSize: '0.9rem', color: 'var(--ink-primary)' }}>
            同じ「挑戦者」と「調整師」のペアで、<strong>テーマ1 → テーマ2</strong> の二択を続けて作成します。
          </p>
          <div className="history-card">
            <span className="tag tag--brass" style={{ alignSelf: 'flex-start' }}>例：5人プレイ（回答者3人）</span>
            <p className="field-hint">
              <strong>テーマ1「好きな色」</strong>：挑戦者が <span className="tag tag--a">A：黒</span>、調整師が <span className="tag tag--b">B：青</span> を提示 → 回答者3人が秘密で選択。
            </p>
            <p className="field-hint">
              <strong>テーマ2「休みができたら？」</strong>：テーマ1の答えを<strong>まだ見ずに</strong>、挑戦者が <span className="tag tag--a">A：旅行</span>、調整師が <span className="tag tag--b">B：爆睡</span> を提示 → 回答者3人が秘密で選択。
            </p>
          </div>
          <p className="field-hint">
            回答者 N人 × 2テーマ ＝ 合計 <strong>2N枚（必ず偶数）</strong> の伏せカードが場に並びます。全員が答え終わるまでは押し直しもOK！
          </p>
        </div>
      ),
    },
    {
      eyebrow: 'SLIDE 03 / 04 — STEP 3',
      title: '連続推理と、天秤の審判！',
      body: (
        <div className="form-stack">
          <p className="field-hint" style={{ fontSize: '0.9rem', color: 'var(--ink-primary)' }}>
            オープンフェーズでは、「誰の・どちらのテーマか」が見える状態で全カードが並びます。
          </p>
          <div className="history-card">
            <p className="field-hint">
              1. <strong>挑戦者</strong>が好きなカードを1枚選び、<strong>「A」か「B」を宣言してめくります</strong>（約1秒のドラムロール演出のあとに反転！）。
            </p>
            <p className="field-hint">
              2. 正解するたびに連続記録が加算！ <strong>不正解が出た時点で連続記録ストップ</strong>（バーストなし・それまでの連続数が挑戦者の得点）。
            </p>
            <p className="field-hint">
              3. 残りのカードをオープンし、2テーマ合計で <strong>A と B がちょうど同数（N対N）</strong> なら天秤が水平になり、<strong>調整師が +{config.balancerPoints}点 獲得！</strong>
            </p>
          </div>
        </div>
      ),
    },
    {
      eyebrow: 'SLIDE 04 / 04 — OVERWEIGHT PENALTY',
      title: '天秤振り切れペナルティに注意！',
      body: (
        <div className="form-stack">
          <div className="history-card" style={{ background: 'var(--danger-soft)', borderColor: 'var(--danger)' }}>
            <span className="tag tag--danger" style={{ alignSelf: 'flex-start' }}>⚡ 振り切れペナルティ（-1点）</span>
            <p className="field-hint" style={{ color: 'var(--ink-primary)' }}>
              2テーマ合計で<strong>全員が片方に偏りきった</strong>場合、引き寄せすぎた側の責任で累計スコアから <strong>-1点</strong>（最低0点）！
            </p>
            <p className="field-hint" style={{ color: 'var(--ink-primary)' }}>
              ・<strong>全員が A（Bが0枚）</strong> → <strong style={{ color: 'var(--choice-a)' }}>挑戦者が -1点</strong><br />
              ・<strong>全員が B（Aが0枚）</strong> → <strong style={{ color: 'var(--choice-b)' }}>調整師が -1点</strong>
            </p>
          </div>
          <p className="field-hint" style={{ fontSize: '0.9rem', color: 'var(--ink-primary)' }}>
            全員が挑戦者と調整師を <strong>{config.cycles}回ずつ</strong> 担当したらゲーム終了。合計点が最も高いプレイヤーの勝利です！
          </p>
        </div>
      ),
    },
  ];

  const current = slides[slide];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="ルール説明"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <span className="hero-eyebrow">{current.eyebrow}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            閉じる
          </button>
        </div>

        <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--ink-primary)' }}>
          {current.title}
        </h2>

        {current.body}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={slide === 0}
            onClick={() => setSlide((s) => Math.max(0, s - 1))}
          >
            ← 前へ
          </button>

          <div style={{ display: 'flex', gap: 6 }}>
            {slides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`スライド ${idx + 1}`}
                onClick={() => setSlide(idx)}
                style={{
                  width: idx === slide ? 26 : 9,
                  height: 9,
                  borderRadius: 999,
                  border: '1.5px solid var(--border-ink)',
                  cursor: 'pointer',
                  background: idx === slide ? 'var(--mustard)' : '#ffffff',
                  transition: 'width 0.2s ease, background 0.2s ease',
                }}
              />
            ))}
          </div>

          {slide < slides.length - 1 ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setSlide((s) => Math.min(slides.length - 1, s + 1))}
            >
              次へ →
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
              理解した！
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
