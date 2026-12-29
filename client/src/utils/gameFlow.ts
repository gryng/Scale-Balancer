import { GamePhase, PlayerRole, PublicRoomState } from '../../../shared/types';

export interface RoundStepItem {
  index: 1 | 2 | 3 | 4 | 5;
  shortLabel: string;
  label: string;
}

export const ROUND_STEPS: RoundStepItem[] = [
  { index: 1, shortLabel: '役職', label: '① 役職発表' },
  { index: 2, shortLabel: 'お題1', label: '② お題1' },
  { index: 3, shortLabel: 'お題2', label: '③ お題2' },
  { index: 4, shortLabel: '推理', label: '④ 推理' },
  { index: 5, shortLabel: '結果', label: '⑤ 結果' },
];

export interface PhaseGuide {
  stepIndex: 1 | 2 | 3 | 4 | 5;
  stepTag: string;
  gmHeadline: string;
  gmSubtext: string;
  accent: 'brass' | 'a' | 'b' | 'neutral';
}

export function getPhaseGuide(roomState: PublicRoomState): PhaseGuide {
  const round = roomState.round;
  const phase: GamePhase = roomState.phase;
  if (!round) {
    return {
      stepIndex: 1,
      stepTag: 'PREPARE',
      gmHeadline: '準備中…',
      gmSubtext: '',
      accent: 'neutral',
    };
  }

  const cName = round.challengerName;
  const bName = round.balancerName;
  const remaining1 = Math.max(0, round.responderIds.length - round.theme1.answeredPlayerIds.length);
  const remaining2 = Math.max(0, round.responderIds.length - round.theme2.answeredPlayerIds.length);

  switch (phase) {
    case 'ROUND_INTRO':
      return {
        stepIndex: 1,
        stepTag: `ROUND ${round.roundNumber} START`,
        gmHeadline: `ラウンド ${round.roundNumber} スタート！ 今回の役職を発表します`,
        gmSubtext: `挑戦者「${cName}」 vs 調整師「${bName}」！ 各自のスマホで自分の役職を確認しよう`,
        accent: 'brass',
      };
    case 'THEME1_CHALLENGER':
      return {
        stepIndex: 2,
        stepTag: 'お題1 — 挑戦者の番',
        gmHeadline: `挑戦者「${cName}」が お題1 の【選択肢A】を決めています`,
        gmSubtext: '調整師・回答者のみなさんは、決まるまでそのままお待ちください',
        accent: 'a',
      };
    case 'THEME1_BALANCER':
      return {
        stepIndex: 2,
        stepTag: 'お題1 — 調整師の番',
        gmHeadline: `調整師「${bName}」が対抗の【選択肢B】を決めています`,
        gmSubtext: `「${round.theme1.choiceA ?? 'A'}」に対して、ちょうど半々に割れそうな対抗案を考案中…`,
        accent: 'b',
      };
    case 'THEME1_ANSWER':
      return {
        stepIndex: 2,
        stepTag: 'お題1 — 回答者の番',
        gmHeadline: `回答者のみなさん、スマホで A か B を選んでください！`,
        gmSubtext:
          remaining1 > 0
            ? `あと ${remaining1} 人の回答を待っています（答えはまだ秘密！）`
            : '全員の回答がそろいました！',
        accent: 'brass',
      };
    case 'THEME2_CHALLENGER':
      return {
        stepIndex: 3,
        stepTag: 'お題2 — 挑戦者の番',
        gmHeadline: `続いてお題2！ 挑戦者「${cName}」が【選択肢A】を決めています`,
        gmSubtext: 'お題1の答えはまだ伏せたまま、2問目の二択を作ります',
        accent: 'a',
      };
    case 'THEME2_BALANCER':
      return {
        stepIndex: 3,
        stepTag: 'お題2 — 調整師の番',
        gmHeadline: `調整師「${bName}」がお題2の【選択肢B】を決めています`,
        gmSubtext: `2問合計で A ${round.targetHalfCount}：B ${round.targetHalfCount} を狙う勝負の一手！`,
        accent: 'b',
      };
    case 'THEME2_ANSWER':
      return {
        stepIndex: 3,
        stepTag: 'お題2 — 回答者の番',
        gmHeadline: `お題2：回答者のみなさん、スマホで A か B を選んでください！`,
        gmSubtext:
          remaining2 > 0
            ? `あと ${remaining2} 人の回答がそろうと、いよいよ推理タイムへ！`
            : '全員の回答がそろいました！',
        accent: 'brass',
      };
    case 'REVEAL':
      return {
        stepIndex: 4,
        stepTag: '推理タイム — 挑戦者の番',
        gmHeadline: `いよいよ推理タイム！ 挑戦者「${cName}」がみんなの答えを当てます`,
        gmSubtext: round.pendingReveal
          ? `${round.pendingReveal.playerName} さんの答えをオープン中…！`
          : round.selectedCardId
            ? '挑戦者が A か B を宣言して答えを開きます！'
            : '誰の答えから開くか選んで、A か B を宣言しよう！',
        accent: 'a',
      };
    case 'CHALLENGER_VERDICT':
      return {
        stepIndex: 4,
        stepTag: '第1幕 — 挑戦者の結果確定',
        gmHeadline:
          round.challengerVerdict?.outcome === 'PERFECT'
            ? `👑 挑戦者「${cName}」が全問完全読破！！`
            : `💥 挑戦者「${cName}」の連続正解ストップ！（+${round.challengerVerdict?.earnedPoints ?? 0}点）`,
        gmSubtext: 'つづいて残りの答えをすべて開いて、調整師の 50:50 審判へ進みます！',
        accent: 'a',
      };
    case 'ROUND_RESULT':
      return {
        stepIndex: 5,
        stepTag: '第2幕 — 調整師の50:50審判',
        gmHeadline: round.balancerVerdict?.success
          ? `⚖ 50 : 50 達成！ 調整師「${bName}」の見事な勝利！！`
          : round.overweightPenaltyTarget
            ? '⚡ 偏りすぎ発生！ 天秤が振り切れて崩壊！！'
            : `50 : 50 失敗… 天秤は傾いてしまった！`,
        gmSubtext: `最終比率 A ${round.revealedCountA} ： B ${round.revealedCountB}（目標 ${round.targetHalfCount}:${round.targetHalfCount}）`,
        accent: round.balancerVerdict?.success ? 'b' : 'brass',
      };
    default:
      return {
        stepIndex: 1,
        stepTag: '',
        gmHeadline: '',
        gmSubtext: '',
        accent: 'neutral',
      };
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
      title: '挑戦者（選択肢A）',
      shortTitle: '挑戦者',
      mission: '選択肢Aを作り、みんなの答えを連続で当てよう！',
      accent: 'a',
    };
  }
  if (role === 'BALANCER') {
    return {
      role: 'BALANCER',
      icon: '⚖',
      title: '調整師（選択肢B）',
      shortTitle: '調整師',
      mission: `2問合計で A${targetHalfCount}：B${targetHalfCount}（半々）にすれば +${balancerPoints}点！`,
      accent: 'b',
    };
  }
  return {
    role: 'RESPONDER',
    icon: '✋',
    title: '回答者',
    shortTitle: '回答者',
    mission: '2つのお題で、自分に正直な方（AかB）を選ぼう！',
    accent: 'responder',
  };
}
