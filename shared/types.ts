export type ChoiceKey = 'A' | 'B';

export type ThemeSlot = 1 | 2;

export type PlayerRole = 'CHALLENGER' | 'BALANCER' | 'RESPONDER';

export type GamePhase =
  | 'LOBBY'
  | 'ROUND_INTRO'
  | 'THEME1_CHALLENGER'
  | 'THEME1_BALANCER'
  | 'THEME1_ANSWER'
  | 'THEME2_CHALLENGER'
  | 'THEME2_BALANCER'
  | 'THEME2_ANSWER'
  | 'REVEAL'
  | 'CHALLENGER_VERDICT'
  | 'ROUND_RESULT'
  | 'GAME_OVER';

export type SoundCue =
  | 'round_start'
  | 'choice_locked'
  | 'all_answered'
  | 'card_select'
  | 'reveal_drumroll'
  | 'card_correct'
  | 'card_wrong'
  | 'challenger_perfect'
  | 'score_up'
  | 'reveal_remaining'
  | 'scale_balanced'
  | 'scale_unbalanced'
  | 'overweight_crash'
  | 'game_over';

export type OverweightPenaltyTarget = 'CHALLENGER' | 'BALANCER' | null;

export interface RoomConfig {
  /** Number of full rotations where everyone plays Challenger & Balancer once per cycle (default: 1) */
  cycles: number;
  /** Fixed points awarded to Balancer when A and B total exactly 50/50 (default: 3) */
  balancerPoints: number;
  /** Shuffle turn order when the game starts */
  shuffleOrderOnStart: boolean;
}

export const DEFAULT_ROOM_CONFIG: RoomConfig = {
  cycles: 1,
  balancerPoints: 3,
  shuffleOrderOnStart: false,
};

export interface PublicPlayer {
  id: string;
  name: string;
  score: number;
  challengerPoints: number;
  balancerPoints: number;
  maxStreak: number;
  balancerSuccesses: number;
  overweightPenalties: number;
  connected: boolean;
  isHost: boolean;
}

export interface PublicThemeSlot {
  slot: ThemeSlot;
  themeText: string;
  choiceA: string | null;
  choiceB: string | null;
  /** IDs of responders who have selected an answer (never exposes which choice!) */
  answeredPlayerIds: string[];
}

export interface PublicCard {
  cardId: string;
  slot: ThemeSlot;
  playerId: string;
  playerName: string;
  revealed: boolean;
  /** Null while hidden so neither GM nor players can inspect secret answers early */
  actualChoice: ChoiceKey | null;
  predictedChoice: ChoiceKey | null;
  isCorrect: boolean | null;
  revealOrder: number | null;
  openedDuringStreak: boolean;
}

export interface PendingRevealState {
  cardId: string;
  slot: ThemeSlot;
  playerName: string;
  predictedChoice: ChoiceKey;
  startedAt: number;
  durationMs: number;
  streakBefore: number;
}

export type RemainingRevealTension = 'normal' | 'reach' | 'overweight' | 'decided';

export interface RemainingRevealState {
  activeCardId: string | null;
  stepIndex: number;
  totalSteps: number;
  durationMs: number;
  tension: RemainingRevealTension;
  neededChoice: ChoiceKey | null;
  startedAt: number;
}

export interface ChallengerVerdictState {
  outcome: 'PERFECT' | 'MISS';
  streakCount: number;
  earnedPoints: number;
  scoreBefore: number;
  scoreAfter: number;
  triggerCardId: string | null;
  triggerPlayerName: string | null;
  triggerSlot: ThemeSlot | null;
  predictedChoice: ChoiceKey | null;
  actualChoice: ChoiceKey | null;
}

export interface BalancerVerdictState {
  success: boolean;
  countA: number;
  countB: number;
  delta: number;
  scoreBefore: number;
  scoreAfter: number;
  overweightPenaltyTarget: OverweightPenaltyTarget;
  challengerPenaltyDelta: number;
  challengerScoreAfterPenalty: number;
}

export interface RoundPublicState {
  roundNumber: number;
  totalRounds: number;
  challengerId: string;
  challengerName: string;
  balancerId: string;
  balancerName: string;
  responderIds: string[];
  theme1: PublicThemeSlot;
  theme2: PublicThemeSlot;
  cards: PublicCard[];
  /** Synced card selection while Challenger decides A or B during REVEAL */
  selectedCardId: string | null;
  /** Active ~1s suspense buildup after Challenger declares A or B before flipping */
  pendingReveal: PendingRevealState | null;
  /** Active sequential 1-by-1 remaining card reveal during CHALLENGER_VERDICT */
  remainingReveal: RemainingRevealState | null;
  streakCount: number;
  streakActive: boolean;
  lastRevealedCardId: string | null;
  revealedCountA: number;
  revealedCountB: number;
  /** Number of responders N (also the exact target count for A and B to achieve 50/50) */
  targetHalfCount: number;
  /** Always 2 * N (guaranteed even) */
  totalCards: number;
  /** Populated once Challenger's streak resolves (Act 1) */
  challengerVerdict: ChallengerVerdictState | null;
  /** Populated once Balancer's 50/50 check resolves (Act 2) */
  balancerVerdict: BalancerVerdictState | null;
  balancerSuccess: boolean | null;
  challengerEarnedPoints: number;
  balancerEarnedPoints: number;
  /** Set if all cards swept A (CHALLENGER -1pt) or all cards swept B (BALANCER -1pt) */
  overweightPenaltyTarget: OverweightPenaltyTarget;
}

export interface RoundHistoryEntry {
  roundNumber: number;
  challengerId: string;
  challengerName: string;
  balancerId: string;
  balancerName: string;
  theme1: {
    themeText: string;
    choiceA: string;
    choiceB: string;
  };
  theme2: {
    themeText: string;
    choiceA: string;
    choiceB: string;
  };
  cards: PublicCard[];
  streakCount: number;
  challengerEarnedPoints: number;
  balancerSuccess: boolean;
  balancerEarnedPoints: number;
  overweightPenaltyTarget: OverweightPenaltyTarget;
  countA: number;
  countB: number;
  targetHalfCount: number;
}

export interface FinalStanding {
  rank: number;
  playerId: string;
  playerName: string;
  score: number;
  challengerPoints: number;
  balancerPoints: number;
  maxStreak: number;
  balancerSuccesses: number;
  overweightPenalties: number;
  isWinner: boolean;
}

export interface PersonalState {
  playerId: string;
  role: PlayerRole | null;
  myAnswerTheme1: ChoiceKey | null;
  myAnswerTheme2: ChoiceKey | null;
}

export interface PublicRoomState {
  roomCode: string;
  phase: GamePhase;
  config: RoomConfig;
  hostRole: 'player' | 'monitor';
  currentRound: number;
  totalRounds: number;
  players: PublicPlayer[];
  round: RoundPublicState | null;
  roundHistory: RoundHistoryEntry[];
  finalStandings: FinalStanding[] | null;
  serverNow: number;
}
