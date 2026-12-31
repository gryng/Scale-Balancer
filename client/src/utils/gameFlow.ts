import { GamePhase, PlayerRole, PublicRoomState } from '../../../shared/types';

export interface PhaseGuide {
  stageLabel: string;
  accent: 'brass' | 'a' | 'b' | 'neutral';
}

export function getPhaseGuide(roomState: PublicRoomState): PhaseGuide {
  const round = roomState.round;
  const phase: GamePhase = roomState.phase;
  if (!round) {
    return {
      stageLabel: '準備中',
      accent: 'neutral',
    };
  }

  switch (phase) {
    case 'ROUND_INTRO':
      return { stageLabel: '役職発表', accent: 'brass' };
    case 'THEME1_CHALLENGER':
      return { stageLabel: '秘密のお題づくり', accent: 'brass' };
    case 'THEME1_BALANCER':
      return { stageLabel: 'お題 1', accent: 'b' };
    case 'THEME1_ANSWER':
      return { stageLabel: 'お題 1', accent: 'brass' };
    case 'THEME2_CHALLENGER':
      return { stageLabel: 'お題 2', accent: 'a' };
    case 'THEME2_BALANCER':
      return { stageLabel: 'お題 2', accent: 'b' };
    case 'THEME2_ANSWER':
      return { stageLabel: 'お題 2', accent: 'brass' };
    case 'REVEAL':
      return { stageLabel: '推理タイム', accent: 'a' };
    case 'CHALLENGER_VERDICT':
      return round.remainingReveal
        ? { stageLabel: '50:50 開封中', accent: 'b' }
        : { stageLabel: '挑戦者の結果', accent: 'a' };
    case 'ROUND_RESULT':
      return {
        stageLabel: '結果発表',
        accent: round.balancerVerdict?.success ? 'b' : 'brass',
      };
    default:
      return { stageLabel: '', accent: 'neutral' };
  }
}

export interface RoleMeta {
  role: PlayerRole;
  icon: string;
  title: string;
  shortTitle: string;
  mission: string;
  accent: 'a' | 'b' | 'responder';
}

export function getRoleMeta(
  role: PlayerRole | null,
  targetHalfCount: number,
  balancerPoints: number
): RoleMeta {
  if (role === 'CHALLENGER') {
    return {
      role: 'CHALLENGER',
      icon: '🔥',
      title: '挑戦者',
      shortTitle: '挑戦者',
      mission: '選択肢Aを作り、みんなの答えを連続で当てる',
      accent: 'a',
    };
  }
  if (role === 'BALANCER') {
    return {
      role: 'BALANCER',
      icon: '⚖',
      title: '調整師',
      shortTitle: '調整師',
      mission: `2問合計を ${targetHalfCount}：${targetHalfCount} の半々にする（+${balancerPoints}点）`,
      accent: 'b',
    };
  }
  return {
    role: 'RESPONDER',
    icon: '✋',
    title: '回答者',
    shortTitle: '回答者',
    mission: '2つのお題で、正直に好きな方を選ぶ',
    accent: 'responder',
  };
}
