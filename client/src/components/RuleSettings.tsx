import React from 'react';
import { RoomConfig } from '../../../shared/types';

interface RuleSettingsProps {
  config: RoomConfig;
  onChange: (next: RoomConfig) => void;
  disabled?: boolean;
}

export const RuleSettings: React.FC<RuleSettingsProps> = ({ config, onChange, disabled = false }) => {
  return (
    <div className="form-stack">
      <div className="field">
        <span className="field-label">ゲーム周回数（全員が挑戦者・調整師を担当）</span>
        <div className="pill-selector">
          {[1, 2].map((cycles) => (
            <button
              key={cycles}
              type="button"
              disabled={disabled}
              className={`pill-option ${config.cycles === cycles ? 'pill-option--active' : ''}`}
              onClick={() => onChange({ ...config, cycles })}
            >
              {cycles === 1 ? '1周（標準）' : '2周（じっくり）'}
            </button>
          ))}
        </div>
        <span className="field-hint">
          1周＝全員が挑戦者を1回・調整師を1回ずつ担当（5人なら全5ラウンド）
        </span>
      </div>

      <div className="field">
        <span className="field-label">調整師の成功ボーナス点（合計50/50達成時）</span>
        <div className="pill-selector">
          {[2, 3, 4, 5].map((pts) => (
            <button
              key={pts}
              type="button"
              disabled={disabled}
              className={`pill-option ${config.balancerPoints === pts ? 'pill-option--active' : ''}`}
              onClick={() => onChange({ ...config, balancerPoints: pts })}
            >
              {pts}点{pts === 3 ? '（推奨）' : ''}
            </button>
          ))}
        </div>
      </div>

      <label className="toggle-row">
        <div className="toggle-text">
          <span className="toggle-title">開始時に順番をシャッフル</span>
          <span className="toggle-desc">OFFの場合はロビーの表示順（着席順など）で挑戦者・調整師を回します</span>
        </div>
        <span className="switch">
          <input
            type="checkbox"
            disabled={disabled}
            checked={config.shuffleOrderOnStart}
            onChange={(e) => onChange({ ...config, shuffleOrderOnStart: e.target.checked })}
          />
          <span className="switch-track" />
        </span>
      </label>
    </div>
  );
};
