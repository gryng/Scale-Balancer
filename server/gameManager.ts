import { pickRandomTheme } from '../shared/themes';
import {
  BalancerVerdictState,
  ChallengerVerdictState,
  ChoiceKey,
  DEFAULT_ROOM_CONFIG,
  FinalStanding,
  GamePhase,
  OverweightPenaltyTarget,
  PendingRevealState,
  PersonalState,
  PlayerRole,
  PublicCard,
  PublicRoomState,
  RemainingRevealState,
  RemainingRevealTension,
  RoomConfig,
  RoundHistoryEntry,
  SoundCue,
  ThemeSlot,
} from '../shared/types';

interface InternalPlayer {
  id: string;
  name: string;
  token: string;
  socketId: string | null;
  connected: boolean;
  isHost: boolean;
  score: number;
  challengerPoints: number;
  balancerPoints: number;
  maxStreak: number;
  balancerSuccesses: number;
  overweightPenalties: number;
}

interface InternalThemeSlot {
  slot: ThemeSlot;
  themeText: string;
  choiceA: string | null;
  choiceB: string | null;
  answers: Map<string, ChoiceKey>;
}

interface InternalCard {
  cardId: string;
  slot: ThemeSlot;
  playerId: string;
  playerName: string;
  actualChoice: ChoiceKey;
  revealed: boolean;
  predictedChoice: ChoiceKey | null;
  isCorrect: boolean | null;
  revealOrder: number | null;
  openedDuringStreak: boolean;
}

interface InternalRound {
  roundNumber: number;
  challengerId: string;
  balancerId: string;
  responderIds: string[];
  theme1: InternalThemeSlot;
  theme2: InternalThemeSlot;
  cards: InternalCard[];
  selectedCardId: string | null;
  pendingReveal: PendingRevealState | null;
  remainingReveal: RemainingRevealState | null;
  streakCount: number;
  streakActive: boolean;
  revealCounter: number;
  lastRevealedCardId: string | null;
  challengerVerdict: ChallengerVerdictState | null;
  balancerVerdict: BalancerVerdictState | null;
  balancerSuccess: boolean | null;
  challengerEarnedPoints: number;
  balancerEarnedPoints: number;
  overweightPenaltyTarget: OverweightPenaltyTarget;
}

interface InternalRoom {
  roomCode: string;
  hostSocketId: string;
  hostRole: 'player' | 'monitor';
  hostPlayerId: string | null;
  monitorSocketIds: Set<string>;
  config: RoomConfig;
  phase: GamePhase;
  currentRound: number;
  totalRounds: number;
  players: InternalPlayer[];
  usedThemeTexts: Set<string>;
  round: InternalRound | null;
  roundHistory: RoundHistoryEntry[];
  finalStandings: FinalStanding[] | null;
  revealTimer: ReturnType<typeof setTimeout> | null;
  remainingRevealStepCallback: (() => void) | null;
}

export interface GameManagerCallbacks {
  onRoomUpdate: (roomCode: string) => void;
  onSoundCue: (roomCode: string, cue: SoundCue) => void;
}

export interface GameManagerOptions {
  /** Base suspense duration (ms) after Challenger declares A/B before flipping. Set to 0 in unit tests. */
  revealSuspenseMs?: number;
}

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return code;
}

/**
 * Normalizes room code input (converts full-width alphanumerics from Japanese iPad/Android IMEs,
 * strips spaces/symbols, uppercases, and limits to 4 characters).
 */
export function normalizeRoomCode(raw: string): string {
  return raw
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

function randomId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

function sanitizeConfig(input: Partial<RoomConfig>): RoomConfig {
  const cycles = Math.max(1, Math.min(3, Math.round(Number(input.cycles) || DEFAULT_ROOM_CONFIG.cycles)));
  const balancerPoints = Math.max(
    1,
    Math.min(6, Math.round(Number(input.balancerPoints) || DEFAULT_ROOM_CONFIG.balancerPoints))
  );
  const shuffleOrderOnStart = Boolean(input.shuffleOrderOnStart);
  return { cycles, balancerPoints, shuffleOrderOnStart };
}

export class GameManager {
  private rooms = new Map<string, InternalRoom>();
  private socketToRoom = new Map<string, string>();
  private callbacks: GameManagerCallbacks;
  private revealSuspenseMs: number;

  constructor(callbacks: GameManagerCallbacks, options?: GameManagerOptions) {
    this.callbacks = callbacks;
    this.revealSuspenseMs = options?.revealSuspenseMs ?? 1050;
  }

  public destroy(): void {
    for (const room of this.rooms.values()) {
      this.clearRevealTimer(room);
    }
    this.rooms.clear();
    this.socketToRoom.clear();
  }

  private clearRevealTimer(room: InternalRoom): void {
    if (room.revealTimer) {
      clearTimeout(room.revealTimer);
      room.revealTimer = null;
    }
    room.remainingRevealStepCallback = null;
  }

  private scheduleRevealStep(room: InternalRoom, delayMs: number, fn: () => void): void {
    this.clearRevealTimer(room);
    room.remainingRevealStepCallback = fn;
    room.revealTimer = setTimeout(() => {
      room.revealTimer = null;
      room.remainingRevealStepCallback = null;
      fn();
    }, delayMs);
  }

  public flushNextRemainingReveal(roomCode: string): boolean {
    const room = this.rooms.get(roomCode);
    if (!room?.remainingRevealStepCallback) return false;
    const cb = room.remainingRevealStepCallback;
    this.clearRevealTimer(room);
    cb();
    return true;
  }

  public createRoom(
    socketId: string,
    hostName: string,
    hostRole: 'player' | 'monitor',
    rawConfig?: Partial<RoomConfig>,
    forcedRoomCode?: string
  ): { roomCode: string; playerId: string | null; token: string } {
    let roomCode = forcedRoomCode?.trim().toUpperCase() || generateRoomCode();
    while (this.rooms.has(roomCode)) {
      roomCode = generateRoomCode();
    }

    const config = sanitizeConfig(rawConfig ?? DEFAULT_ROOM_CONFIG);
    const players: InternalPlayer[] = [];
    let hostPlayerId: string | null = null;
    const token = randomId('tok');

    if (hostRole === 'player') {
      hostPlayerId = randomId('p');
      players.push({
        id: hostPlayerId,
        name: hostName.trim().slice(0, 16) || 'ホスト',
        token,
        socketId,
        connected: true,
        isHost: true,
        score: 0,
        challengerPoints: 0,
        balancerPoints: 0,
        maxStreak: 0,
        balancerSuccesses: 0,
        overweightPenalties: 0,
      });
    }

    const room: InternalRoom = {
      roomCode,
      hostSocketId: socketId,
      hostRole,
      hostPlayerId,
      monitorSocketIds: new Set(hostRole === 'monitor' ? [socketId] : []),
      config,
      phase: 'LOBBY',
      currentRound: 0,
      totalRounds: 0,
      players,
      usedThemeTexts: new Set(),
      round: null,
      roundHistory: [],
      finalStandings: null,
      revealTimer: null,
      remainingRevealStepCallback: null,
    };

    this.rooms.set(roomCode, room);
    this.socketToRoom.set(socketId, roomCode);
    this.callbacks.onRoomUpdate(roomCode);

    return { roomCode, playerId: hostPlayerId, token };
  }

  public joinRoom(
    socketId: string,
    rawRoomCode: string,
    rawPlayerName: string,
    token?: string
  ): { ok: true; roomCode: string; playerId: string; token: string } | { ok: false; error: string } {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, error: 'ルームが見つかりません。4文字のコードを確認してください。' };
    }

    const cleanToken = token?.trim() || undefined;
    const existing =
      (cleanToken ? room.players.find((p) => p.token === cleanToken) : undefined) ??
      room.players.find((p) => p.socketId === socketId);

    if (existing) {
      if (existing.socketId && existing.socketId !== socketId) {
        this.socketToRoom.delete(existing.socketId);
      }
      existing.socketId = socketId;
      existing.connected = true;
      this.socketToRoom.set(socketId, roomCode);
      this.callbacks.onRoomUpdate(roomCode);
      return { ok: true, roomCode, playerId: existing.id, token: existing.token };
    }

    if (room.phase !== 'LOBBY') {
      return { ok: false, error: 'ゲームはすでに進行中です。新しい参加はロビーでのみ可能です。' };
    }

    const name = rawPlayerName.trim().slice(0, 16);
    if (!name) {
      return { ok: false, error: 'プレイヤー名を入力してください。' };
    }

    if (room.players.length >= 12) {
      return { ok: false, error: 'ルームが満員です（最大12人）。' };
    }

    if (room.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
      return { ok: false, error: '同じ名前のプレイヤーがすでに参加しています。' };
    }

    const newPlayer: InternalPlayer = {
      id: randomId('p'),
      name,
      token: cleanToken || randomId('tok'),
      socketId,
      connected: true,
      isHost: false,
      score: 0,
      challengerPoints: 0,
      balancerPoints: 0,
      maxStreak: 0,
      balancerSuccesses: 0,
      overweightPenalties: 0,
    };

    room.players.push(newPlayer);
    this.socketToRoom.set(socketId, roomCode);
    this.callbacks.onRoomUpdate(roomCode);

    return { ok: true, roomCode, playerId: newPlayer.id, token: newPlayer.token };
  }

  public joinMonitor(
    socketId: string,
    rawRoomCode: string
  ): { ok: true; roomCode: string } | { ok: false; error: string } {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, error: 'ルームが見つかりません。4文字のコードを確認してください。' };
    }
    room.monitorSocketIds.add(socketId);
    this.socketToRoom.set(socketId, roomCode);
    this.callbacks.onRoomUpdate(roomCode);
    return { ok: true, roomCode };
  }

  public handleDisconnect(socketId: string): void {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(roomCode);
    if (!room) return;

    room.monitorSocketIds.delete(socketId);
    const player = room.players.find((p) => p.socketId === socketId);
    if (player) {
      player.connected = false;
      player.socketId = null;
    }

    this.callbacks.onRoomUpdate(roomCode);
  }

  public getRoomPlayerSockets(roomCode: string): Array<{ playerId: string; socketId: string }> {
    const room = this.rooms.get(roomCode);
    if (!room) return [];
    return room.players
      .filter((p): p is InternalPlayer & { socketId: string } => Boolean(p.socketId))
      .map((p) => ({ playerId: p.id, socketId: p.socketId }));
  }

  public updateConfig(socketId: string, roomCode: string, rawConfig: Partial<RoomConfig>): boolean {
    const room = this.rooms.get(roomCode);
    if (!room || room.hostSocketId !== socketId || room.phase !== 'LOBBY') return false;
    room.config = sanitizeConfig({ ...room.config, ...rawConfig });
    this.callbacks.onRoomUpdate(roomCode);
    return true;
  }

  public kickPlayer(socketId: string, roomCode: string, targetPlayerId: string): string | null {
    const room = this.rooms.get(roomCode);
    if (!room || room.hostSocketId !== socketId || room.phase !== 'LOBBY') return null;

    const idx = room.players.findIndex((p) => p.id === targetPlayerId && !p.isHost);
    if (idx === -1) return null;

    const [removed] = room.players.splice(idx, 1);
    if (removed.socketId) {
      this.socketToRoom.delete(removed.socketId);
    }
    this.callbacks.onRoomUpdate(roomCode);
    return removed.socketId;
  }

  public shuffleLobbyOrder(socketId: string, roomCode: string): boolean {
    const room = this.rooms.get(roomCode);
    if (!room || room.hostSocketId !== socketId || room.phase !== 'LOBBY') return false;
    for (let i = room.players.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [room.players[i], room.players[j]] = [room.players[j], room.players[i]];
    }
    this.callbacks.onRoomUpdate(roomCode);
    return true;
  }

  public moveLobbyPlayer(
    socketId: string,
    roomCode: string,
    targetPlayerId: string,
    direction: 'up' | 'down'
  ): boolean {
    const room = this.rooms.get(roomCode);
    if (!room || room.hostSocketId !== socketId || room.phase !== 'LOBBY') return false;

    const idx = room.players.findIndex((p) => p.id === targetPlayerId);
    if (idx === -1) return false;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= room.players.length) return false;

    [room.players[idx], room.players[swapIdx]] = [room.players[swapIdx], room.players[idx]];
    this.callbacks.onRoomUpdate(roomCode);
    return true;
  }

  public startGame(socketId: string, roomCode: string): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode);
    if (!room) return { ok: false, error: 'ルームが見つかりません。' };
    if (room.hostSocketId !== socketId) return { ok: false, error: 'ホストのみ開始できます。' };
    if (room.phase !== 'LOBBY') return { ok: false, error: 'すでに開始しています。' };
    if (room.players.length < 3) {
      return { ok: false, error: 'ゲームを開始するには3人以上のプレイヤーが必要です（推奨5〜6人）。' };
    }

    if (room.config.shuffleOrderOnStart) {
      for (let i = room.players.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [room.players[i], room.players[j]] = [room.players[j], room.players[i]];
      }
    }

    for (const p of room.players) {
      p.score = 0;
      p.challengerPoints = 0;
      p.balancerPoints = 0;
      p.maxStreak = 0;
      p.balancerSuccesses = 0;
      p.overweightPenalties = 0;
    }

    room.usedThemeTexts.clear();
    room.roundHistory = [];
    room.finalStandings = null;
    room.totalRounds = room.players.length * room.config.cycles;
    this.beginRound(room, 1);

    return { ok: true };
  }

  private isSetupPhase(phase: GamePhase): boolean {
    return (
      phase === 'THEME1_CHALLENGER' ||
      phase === 'THEME1_BALANCER' ||
      phase === 'THEME2_CHALLENGER' ||
      phase === 'THEME2_BALANCER'
    );
  }

  private isSetupComplete(round: InternalRound): boolean {
    return Boolean(
      round.theme1.choiceA &&
        round.theme1.choiceB &&
        round.theme2.choiceA &&
        round.theme2.choiceB
    );
  }

  private beginRound(room: InternalRoom, roundNumber: number): void {
    this.clearRevealTimer(room);
    const count = room.players.length;
    const challengerIdx = (roundNumber - 1) % count;
    const balancerIdx = roundNumber % count;
    const challenger = room.players[challengerIdx];
    const balancer = room.players[balancerIdx];
    const responderIds = room.players
      .filter((p) => p.id !== challenger.id && p.id !== balancer.id)
      .map((p) => p.id);

    const firstTheme = pickRandomTheme(room.usedThemeTexts);
    const secondTheme = pickRandomTheme(room.usedThemeTexts, firstTheme.text);

    room.currentRound = roundNumber;
    room.phase = 'ROUND_INTRO';
    room.round = {
      roundNumber,
      challengerId: challenger.id,
      balancerId: balancer.id,
      responderIds,
      theme1: {
        slot: 1,
        themeText: firstTheme.text,
        choiceA: null,
        choiceB: null,
        answers: new Map(),
      },
      theme2: {
        slot: 2,
        themeText: secondTheme.text,
        choiceA: null,
        choiceB: null,
        answers: new Map(),
      },
      cards: [],
      selectedCardId: null,
      pendingReveal: null,
      remainingReveal: null,
      streakCount: 0,
      streakActive: true,
      revealCounter: 0,
      lastRevealedCardId: null,
      challengerVerdict: null,
      balancerVerdict: null,
      balancerSuccess: null,
      challengerEarnedPoints: 0,
      balancerEarnedPoints: 0,
      overweightPenaltyTarget: null,
    };

    this.callbacks.onSoundCue(room.roomCode, 'round_start');
    this.callbacks.onRoomUpdate(room.roomCode);
  }

  private getActorPlayer(room: InternalRoom, socketId: string): InternalPlayer | null {
    return room.players.find((p) => p.socketId === socketId) ?? null;
  }

  private isHost(room: InternalRoom, socketId: string): boolean {
    return room.hostSocketId === socketId;
  }

  private isMonitorHost(room: InternalRoom, socketId: string): boolean {
    return room.hostSocketId === socketId && room.hostRole === 'monitor';
  }

  public proceedFromIntro(socketId: string, roomCode: string): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode);
    if (!room || room.phase !== 'ROUND_INTRO' || !room.round) {
      return { ok: false, error: '現在は開始できません。' };
    }
    const actor = this.getActorPlayer(room, socketId);
    if (!this.isMonitorHost(room, socketId) && actor?.id !== room.round.challengerId) {
      return { ok: false, error: '挑戦者またはGMホストが進められます。' };
    }

    room.phase = 'THEME1_CHALLENGER';
    this.callbacks.onRoomUpdate(roomCode);
    return { ok: true };
  }

  public rerollTheme(socketId: string, roomCode: string): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode);
    if (!room || !room.round) return { ok: false, error: 'ルームが見つかりません。' };
    if (!this.isSetupPhase(room.phase)) {
      return { ok: false, error: '今はテーマを引き直せません。' };
    }

    const actor = this.getActorPlayer(room, socketId);
    if (!this.isMonitorHost(room, socketId) && actor?.id !== room.round.challengerId) {
      return { ok: false, error: '挑戦者またはGMホストのみテーマを引き直せます。' };
    }

    const activeSlot: ThemeSlot | null = !room.round.theme1.choiceA
      ? 1
      : !room.round.theme2.choiceA
        ? 2
        : null;
    if (activeSlot === null) {
      return { ok: false, error: '2つのお題はすでに決定済みです。' };
    }

    if (activeSlot === 1) {
      const avoid = new Set([...room.usedThemeTexts, room.round.theme2.themeText]);
      const next = pickRandomTheme(avoid, room.round.theme1.themeText);
      room.round.theme1.themeText = next.text;
    } else {
      const avoid = new Set([...room.usedThemeTexts, room.round.theme1.themeText]);
      const next = pickRandomTheme(avoid, room.round.theme2.themeText);
      room.round.theme2.themeText = next.text;
    }

    this.callbacks.onRoomUpdate(roomCode);
    return { ok: true };
  }

  public submitChallengerChoice(
    socketId: string,
    roomCode: string,
    rawThemeText: string,
    rawChoiceA: string
  ): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode);
    if (!room || !room.round) return { ok: false, error: 'ルームが見つかりません。' };
    if (!this.isSetupPhase(room.phase)) {
      return { ok: false, error: '現在は挑戦者の入力フェーズではありません。' };
    }

    const actor = this.getActorPlayer(room, socketId);
    if (!this.isMonitorHost(room, socketId) && actor?.id !== room.round.challengerId) {
      return { ok: false, error: '挑戦者のみ入力できます。' };
    }

    const activeSlot: ThemeSlot | null = !room.round.theme1.choiceA
      ? 1
      : !room.round.theme2.choiceA
        ? 2
        : null;
    if (activeSlot === null) {
      return { ok: false, error: '2つのお題はすでに作成済みです。調整師の入力を待っています。' };
    }

    const themeText = rawThemeText.trim().slice(0, 60);
    const choiceA = rawChoiceA.trim().slice(0, 30);
    if (!themeText) {
      return { ok: false, error: 'テーマを入力してください。' };
    }
    if (!choiceA) {
      return { ok: false, error: '選択肢Aを入力してください。' };
    }

    if (
      activeSlot === 2 &&
      themeText === room.round.theme1.themeText &&
      choiceA === room.round.theme1.choiceA
    ) {
      return { ok: false, error: 'お題1と同じ内容です。別のお題・選択肢Aを入力してください。' };
    }

    const slotObj = activeSlot === 1 ? room.round.theme1 : room.round.theme2;
    slotObj.themeText = themeText;
    slotObj.choiceA = choiceA;
    room.usedThemeTexts.add(themeText);

    if (activeSlot === 1 && room.round.theme2.themeText === themeText) {
      room.round.theme2.themeText = pickRandomTheme(room.usedThemeTexts, themeText).text;
    }

    if (this.isSetupComplete(room.round)) {
      room.phase = 'THEME1_ANSWER';
      this.callbacks.onSoundCue(roomCode, 'all_answered');
    } else {
      room.phase = 'THEME1_CHALLENGER';
      this.callbacks.onSoundCue(roomCode, 'choice_locked');
    }

    this.callbacks.onRoomUpdate(roomCode);
    return { ok: true };
  }

  public submitBalancerChoice(
    socketId: string,
    roomCode: string,
    rawChoiceB: string
  ): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode);
    if (!room || !room.round) return { ok: false, error: 'ルームが見つかりません。' };
    if (!this.isSetupPhase(room.phase)) {
      return { ok: false, error: '現在は調整師の入力フェーズではありません。' };
    }

    const actor = this.getActorPlayer(room, socketId);
    if (!this.isMonitorHost(room, socketId) && actor?.id !== room.round.balancerId) {
      return { ok: false, error: '調整師のみ入力できます。' };
    }

    let slotObj: InternalThemeSlot;
    if (room.round.theme1.choiceA && !room.round.theme1.choiceB) {
      slotObj = room.round.theme1;
    } else if (room.round.theme2.choiceA && !room.round.theme2.choiceB) {
      slotObj = room.round.theme2;
    } else if (!room.round.theme1.choiceA) {
      return { ok: false, error: '挑戦者がお題1を作成するのを待っています。' };
    } else if (!room.round.theme2.choiceA) {
      return { ok: false, error: '挑戦者がお題2を作成するのを待っています。' };
    } else {
      return { ok: false, error: '2つの選択肢Bはすでに決定済みです。' };
    }

    const choiceB = rawChoiceB.trim().slice(0, 30);
    if (!choiceB) {
      return { ok: false, error: '選択肢Bを入力してください。' };
    }

    if (slotObj.choiceA && slotObj.choiceA.trim().toLowerCase() === choiceB.toLowerCase()) {
      return { ok: false, error: '選択肢Aとは異なる内容を入力してください。' };
    }

    slotObj.choiceB = choiceB;

    if (this.isSetupComplete(room.round)) {
      room.phase = 'THEME1_ANSWER';
      this.callbacks.onSoundCue(roomCode, 'all_answered');
    } else {
      room.phase = 'THEME1_CHALLENGER';
      this.callbacks.onSoundCue(roomCode, 'choice_locked');
    }

    this.callbacks.onRoomUpdate(roomCode);
    return { ok: true };
  }

  public submitAnswer(
    socketId: string,
    roomCode: string,
    choice: ChoiceKey
  ): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode);
    if (!room || !room.round) return { ok: false, error: 'ルームが見つかりません。' };
    if (room.phase !== 'THEME1_ANSWER' && room.phase !== 'THEME2_ANSWER') {
      return { ok: false, error: '現在は回答フェーズではありません。' };
    }
    if (choice !== 'A' && choice !== 'B') {
      return { ok: false, error: '無効な選択肢です。' };
    }

    const actor = this.getActorPlayer(room, socketId);
    if (!actor || !room.round.responderIds.includes(actor.id)) {
      return { ok: false, error: 'このラウンドの回答者のみ回答できます。' };
    }

    const slotObj = room.phase === 'THEME1_ANSWER' ? room.round.theme1 : room.round.theme2;
    slotObj.answers.set(actor.id, choice);

    const allAnswered = room.round.responderIds.every((id) => slotObj.answers.has(id));
    if (allAnswered) {
      if (room.phase === 'THEME1_ANSWER') {
        room.phase = 'THEME2_ANSWER';
      } else {
        this.buildRevealCards(room);
        room.phase = 'REVEAL';
      }
      this.callbacks.onSoundCue(roomCode, 'all_answered');
    }

    this.callbacks.onRoomUpdate(roomCode);
    return { ok: true };
  }

  private buildRevealCards(room: InternalRoom): void {
    if (!room.round) return;
    const cards: InternalCard[] = [];
    const nameMap = new Map(room.players.map((p) => [p.id, p.name]));

    for (const slot of [1, 2] as const) {
      const slotObj = slot === 1 ? room.round.theme1 : room.round.theme2;
      for (const responderId of room.round.responderIds) {
        const actual = slotObj.answers.get(responderId) ?? 'A';
        cards.push({
          cardId: `t${slot}:${responderId}`,
          slot,
          playerId: responderId,
          playerName: nameMap.get(responderId) ?? 'プレイヤー',
          actualChoice: actual,
          revealed: false,
          predictedChoice: null,
          isCorrect: null,
          revealOrder: null,
          openedDuringStreak: false,
        });
      }
    }

    room.round.cards = cards;
    room.round.selectedCardId = null;
    room.round.pendingReveal = null;
    room.round.remainingReveal = null;
    room.round.streakCount = 0;
    room.round.streakActive = true;
    room.round.revealCounter = 0;
    room.round.lastRevealedCardId = null;
    room.round.challengerVerdict = null;
    room.round.balancerVerdict = null;
  }

  public selectCard(
    socketId: string,
    roomCode: string,
    cardId: string | null
  ): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode);
    if (!room || room.phase !== 'REVEAL' || !room.round) {
      return { ok: false, error: '現在はオープンフェーズではありません。' };
    }
    if (room.round.pendingReveal) {
      return { ok: false, error: 'カードのオープン演出中です。' };
    }
    const actor = this.getActorPlayer(room, socketId);
    if (!this.isMonitorHost(room, socketId) && actor?.id !== room.round.challengerId) {
      return { ok: false, error: '挑戦者またはGMホストのみ選択できます。' };
    }
    if (!room.round.streakActive) {
      return { ok: false, error: '連続推理は終了しています。' };
    }

    if (cardId === null) {
      room.round.selectedCardId = null;
      this.callbacks.onRoomUpdate(roomCode);
      return { ok: true };
    }

    const card = room.round.cards.find((c) => c.cardId === cardId);
    if (!card || card.revealed) {
      return { ok: false, error: '未開封のカードを選択してください。' };
    }

    room.round.selectedCardId = cardId;
    this.callbacks.onSoundCue(roomCode, 'card_select');
    this.callbacks.onRoomUpdate(roomCode);
    return { ok: true };
  }

  public declareAndFlipCard(
    socketId: string,
    roomCode: string,
    cardId: string,
    predictedChoice: ChoiceKey
  ): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode);
    if (!room || room.phase !== 'REVEAL' || !room.round) {
      return { ok: false, error: '現在はオープンフェーズではありません。' };
    }
    if (room.round.pendingReveal) {
      return { ok: false, error: 'すでにカードをめくっています。' };
    }
    const actor = this.getActorPlayer(room, socketId);
    if (!this.isMonitorHost(room, socketId) && actor?.id !== room.round.challengerId) {
      return { ok: false, error: '挑戦者またはGMホストのみ宣言してめくれます。' };
    }
    if (!room.round.streakActive) {
      return { ok: false, error: '連続推理はすでに終了しています。' };
    }
    if (predictedChoice !== 'A' && predictedChoice !== 'B') {
      return { ok: false, error: 'AかBを宣言してください。' };
    }

    const card = room.round.cards.find((c) => c.cardId === cardId);
    if (!card || card.revealed) {
      return { ok: false, error: 'そのカードはすでに開封されています。' };
    }

    const unrevealedCount = room.round.cards.filter((c) => !c.revealed).length;
    const isPerfectMatchPoint = unrevealedCount === 1 && room.round.streakCount > 0;
    let suspenseMs = 0;
    if (this.revealSuspenseMs > 0) {
      const streak = room.round.streakCount;
      if (isPerfectMatchPoint) {
        suspenseMs = 3400;
      } else if (streak === 0) {
        suspenseMs = 1350;
      } else if (streak === 1) {
        suspenseMs = 1850;
      } else if (streak === 2) {
        suspenseMs = 2450;
      } else {
        suspenseMs = Math.min(3400, 2950 + (streak - 3) * 180);
      }
    }

    if (suspenseMs === 0) {
      this.resolveCardFlip(room, card.cardId, predictedChoice);
      return { ok: true };
    }

    room.round.selectedCardId = card.cardId;
    room.round.pendingReveal = {
      cardId: card.cardId,
      slot: card.slot,
      playerName: card.playerName,
      predictedChoice,
      startedAt: Date.now(),
      durationMs: suspenseMs,
      streakBefore: room.round.streakCount,
    };

    this.callbacks.onSoundCue(roomCode, 'reveal_drumroll');
    this.callbacks.onRoomUpdate(roomCode);

    this.clearRevealTimer(room);
    room.revealTimer = setTimeout(() => {
      room.revealTimer = null;
      this.resolveCardFlip(room, card.cardId, predictedChoice);
    }, suspenseMs);

    return { ok: true };
  }

  public flushPendingReveal(roomCode: string): boolean {
    const room = this.rooms.get(roomCode);
    if (!room || !room.round?.pendingReveal) return false;
    const pending = room.round.pendingReveal;
    this.clearRevealTimer(room);
    this.resolveCardFlip(room, pending.cardId, pending.predictedChoice);
    return true;
  }

  private resolveCardFlip(room: InternalRoom, cardId: string, predictedChoice: ChoiceKey): void {
    const round = room.round;
    if (!round || room.phase !== 'REVEAL') return;

    const card = round.cards.find((c) => c.cardId === cardId);
    if (!card || card.revealed) {
      round.pendingReveal = null;
      this.callbacks.onRoomUpdate(room.roomCode);
      return;
    }

    round.pendingReveal = null;
    round.revealCounter += 1;
    card.revealed = true;
    card.predictedChoice = predictedChoice;
    card.isCorrect = card.actualChoice === predictedChoice;
    card.revealOrder = round.revealCounter;
    card.openedDuringStreak = true;
    round.selectedCardId = null;
    round.lastRevealedCardId = card.cardId;

    const allRevealed = round.cards.every((c) => c.revealed);

    if (card.isCorrect) {
      round.streakCount += 1;
      if (allRevealed) {
        // ACT 1: PERFECT SWEEP!! Award Challenger points immediately and celebrate!
        this.enterChallengerVerdict(room, 'PERFECT', card);
        return;
      }
      this.callbacks.onSoundCue(room.roomCode, 'card_correct');
      this.callbacks.onRoomUpdate(room.roomCode);
      return;
    }

    // ACT 1: MISS!! Streak stops, award earned streak points immediately and show dramatic verdict!
    this.enterChallengerVerdict(room, 'MISS', card);
  }

  private enterChallengerVerdict(
    room: InternalRoom,
    outcome: 'PERFECT' | 'MISS',
    triggerCard: InternalCard
  ): void {
    const round = room.round;
    if (!round) return;

    round.streakActive = false;
    const challenger = room.players.find((p) => p.id === round.challengerId);
    const scoreBefore = challenger?.score ?? 0;
    const earnedPoints = round.streakCount;
    const scoreAfter = scoreBefore + earnedPoints;

    if (challenger) {
      challenger.score = scoreAfter;
      challenger.challengerPoints += earnedPoints;
      challenger.maxStreak = Math.max(challenger.maxStreak, round.streakCount);
    }

    round.challengerEarnedPoints = earnedPoints;
    round.challengerVerdict = {
      outcome,
      streakCount: round.streakCount,
      earnedPoints,
      scoreBefore,
      scoreAfter,
      triggerCardId: triggerCard.cardId,
      triggerPlayerName: triggerCard.playerName,
      triggerSlot: triggerCard.slot,
      predictedChoice: triggerCard.predictedChoice,
      actualChoice: triggerCard.actualChoice,
    };

    room.phase = 'CHALLENGER_VERDICT';
    this.callbacks.onSoundCue(
      room.roomCode,
      outcome === 'PERFECT' ? 'challenger_perfect' : 'card_wrong'
    );
    this.callbacks.onRoomUpdate(room.roomCode);
  }

  private computeRemainingTension(round: InternalRound): {
    tension: RemainingRevealTension;
    neededChoice: ChoiceKey | null;
    remaining: number;
  } {
    let countA = 0;
    let countB = 0;
    let remaining = 0;
    for (const c of round.cards) {
      if (c.revealed) {
        if (c.actualChoice === 'A') countA += 1;
        else countB += 1;
      } else {
        remaining += 1;
      }
    }
    const target = round.responderIds.length;
    const canAchieve5050 = countA <= target && countB <= target;
    const neededChoice: ChoiceKey | null =
      canAchieve5050 && countB === target && countA < target
        ? 'A'
        : canAchieve5050 && countA === target && countB < target
          ? 'B'
          : null;

    let tension: RemainingRevealTension;
    if (canAchieve5050 && (remaining === 1 || (remaining === 2 && neededChoice !== null))) {
      tension = 'reach';
    } else if (!canAchieve5050 && remaining === 1 && (countA === 0 || countB === 0)) {
      tension = 'overweight';
    } else if (!canAchieve5050) {
      tension = 'decided';
    } else {
      tension = 'normal';
    }
    return { tension, neededChoice, remaining };
  }

  /**
   * During CHALLENGER_VERDICT, allow tapping individual remaining face-down cards if desired.
   * When the last card opens, automatically resolves Act 2 (Balancer verdict -> ROUND_RESULT).
   */
  public revealSingleRemainingCard(
    socketId: string,
    roomCode: string,
    cardId: string
  ): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode);
    if (!room || room.phase !== 'CHALLENGER_VERDICT' || !room.round) {
      return { ok: false, error: '現在は残りカードを開封できません。' };
    }
    if (room.round.remainingReveal !== null) {
      return { ok: false, error: '残りカードを順番にオープン中です。' };
    }
    const actor = this.getActorPlayer(room, socketId);
    const allowed =
      this.isMonitorHost(room, socketId) ||
      actor?.id === room.round.challengerId ||
      actor?.id === room.round.balancerId;
    if (!allowed) {
      return { ok: false, error: '挑戦者・調整師・GMホストのみ残りを開封できます。' };
    }

    const card = room.round.cards.find((c) => c.cardId === cardId);
    if (!card || card.revealed) {
      return { ok: false, error: 'そのカードはすでに開封されています。' };
    }

    room.round.revealCounter += 1;
    card.revealed = true;
    card.revealOrder = room.round.revealCounter;
    card.openedDuringStreak = false;
    room.round.lastRevealedCardId = card.cardId;

    const allRevealed = room.round.cards.every((c) => c.revealed);
    if (allRevealed) {
      if (this.revealSuspenseMs === 0) {
        this.finalizeBalancerVerdict(room);
      } else {
        const { tension, neededChoice } = this.computeRemainingTension(room.round);
        room.round.remainingReveal = {
          activeCardId: null,
          stepIndex: 1,
          totalSteps: 1,
          durationMs: 900,
          tension,
          neededChoice,
          startedAt: Date.now(),
        };
        this.callbacks.onSoundCue(roomCode, 'reveal_remaining');
        this.callbacks.onRoomUpdate(roomCode);
        this.scheduleRevealStep(room, 900, () => this.finalizeBalancerVerdict(room));
      }
    } else {
      this.callbacks.onSoundCue(roomCode, 'reveal_remaining');
      this.callbacks.onRoomUpdate(roomCode);
    }
    return { ok: true };
  }

  /**
   * Act 1 -> Act 2 transition:
   * Reveals remaining face-down cards one by one with escalating suspense before evaluating
   * Balancer's 50/50 verdict! Resolves synchronously when revealSuspenseMs === 0 (unit tests)
   * or when all cards are already open (e.g. after a Perfect Sweep).
   */
  public revealAllRemainingCards(
    socketId: string,
    roomCode: string
  ): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode);
    if (!room || room.phase !== 'CHALLENGER_VERDICT' || !room.round) {
      return { ok: false, error: '現在は調整師の判定へ進めません。' };
    }
    if (room.round.remainingReveal !== null) {
      return { ok: false, error: '残りカードを順番にオープン中です。' };
    }
    const actor = this.getActorPlayer(room, socketId);
    const allowed =
      this.isMonitorHost(room, socketId) ||
      actor?.id === room.round.challengerId ||
      actor?.id === room.round.balancerId;
    if (!allowed) {
      return { ok: false, error: '挑戦者・調整師・GMホストのみ調整師の審判へ進められます。' };
    }

    const unrevealed = room.round.cards.filter((c) => !c.revealed);
    if (unrevealed.length === 0 || this.revealSuspenseMs === 0) {
      for (const card of unrevealed) {
        room.round.revealCounter += 1;
        card.revealed = true;
        card.revealOrder = room.round.revealCounter;
        card.openedDuringStreak = false;
        room.round.lastRevealedCardId = card.cardId;
      }
      room.round.selectedCardId = null;
      this.finalizeBalancerVerdict(room);
      return { ok: true };
    }

    room.round.selectedCardId = null;
    this.startNextRemainingCardBeat(room, 1, unrevealed.length);
    return { ok: true };
  }

  private startNextRemainingCardBeat(
    room: InternalRoom,
    stepIndex: number,
    totalSteps: number
  ): void {
    if (!room.round || room.phase !== 'CHALLENGER_VERDICT') return;
    const nextCard = room.round.cards.find((c) => !c.revealed);
    if (!nextCard) {
      this.finalizeBalancerVerdict(room);
      return;
    }

    const { tension, neededChoice, remaining } = this.computeRemainingTension(room.round);
    let anticipationMs: number;
    if (tension === 'reach' && remaining === 1) {
      anticipationMs = 2100;
    } else if (tension === 'overweight') {
      anticipationMs = 1900;
    } else if (tension === 'reach') {
      anticipationMs = 1350;
    } else if (tension === 'normal') {
      anticipationMs = 850;
    } else {
      anticipationMs = 550;
    }

    room.round.remainingReveal = {
      activeCardId: nextCard.cardId,
      stepIndex,
      totalSteps,
      durationMs: anticipationMs,
      tension,
      neededChoice,
      startedAt: Date.now(),
    };

    const cue: SoundCue =
      tension === 'reach' || tension === 'overweight' ? 'reveal_drumroll' : 'card_select';
    this.callbacks.onSoundCue(room.roomCode, cue);
    this.callbacks.onRoomUpdate(room.roomCode);

    this.scheduleRevealStep(room, anticipationMs, () => {
      this.flipRemainingCardBeat(room, nextCard.cardId, stepIndex, totalSteps);
    });
  }

  private flipRemainingCardBeat(
    room: InternalRoom,
    cardId: string,
    stepIndex: number,
    totalSteps: number
  ): void {
    if (!room.round || room.phase !== 'CHALLENGER_VERDICT') return;
    const card = room.round.cards.find((c) => c.cardId === cardId);
    if (card && !card.revealed) {
      room.round.revealCounter += 1;
      card.revealed = true;
      card.revealOrder = room.round.revealCounter;
      card.openedDuringStreak = false;
      room.round.lastRevealedCardId = card.cardId;
    }

    const { tension, neededChoice, remaining } = this.computeRemainingTension(room.round);
    const landingMs = remaining === 0 ? 1050 : tension === 'decided' ? 600 : 850;

    room.round.remainingReveal = {
      activeCardId: null,
      stepIndex,
      totalSteps,
      durationMs: landingMs,
      tension,
      neededChoice,
      startedAt: Date.now(),
    };

    this.callbacks.onSoundCue(room.roomCode, 'reveal_remaining');
    this.callbacks.onRoomUpdate(room.roomCode);

    this.scheduleRevealStep(room, landingMs, () => {
      if (remaining === 0) {
        this.finalizeBalancerVerdict(room);
      } else {
        this.startNextRemainingCardBeat(room, stepIndex + 1, totalSteps);
      }
    });
  }

  private finalizeBalancerVerdict(room: InternalRoom): void {
    const round = room.round;
    if (!round) return;
    this.clearRevealTimer(room);
    round.remainingReveal = null;

    let countA = 0;
    let countB = 0;
    for (const c of round.cards) {
      if (c.actualChoice === 'A') countA += 1;
      else countB += 1;
    }

    const totalCards = round.cards.length;
    const balancerSuccess = countA === countB;

    let overweightPenaltyTarget: OverweightPenaltyTarget = null;
    if (totalCards > 0 && countB === 0) {
      overweightPenaltyTarget = 'CHALLENGER';
    } else if (totalCards > 0 && countA === 0) {
      overweightPenaltyTarget = 'BALANCER';
    }

    const challenger = room.players.find((p) => p.id === round.challengerId);
    const balancer = room.players.find((p) => p.id === round.balancerId);

    // Apply Balancer's score change (Act 2)
    const balancerScoreBefore = balancer?.score ?? 0;
    const balancerRawGain = balancerSuccess ? room.config.balancerPoints : 0;
    const balancerPenalty = overweightPenaltyTarget === 'BALANCER' ? 1 : 0;
    const balancerScoreAfter = Math.max(0, balancerScoreBefore + balancerRawGain - balancerPenalty);
    const balancerDelta = balancerScoreAfter - balancerScoreBefore;

    if (balancer) {
      balancer.score = balancerScoreAfter;
      balancer.balancerPoints += balancerRawGain;
      if (balancerSuccess) {
        balancer.balancerSuccesses += 1;
      }
      if (balancerPenalty > 0) {
        balancer.overweightPenalties += 1;
      }
    }

    // Apply Challenger's All-A overweight penalty (-1 floor 0) if triggered
    let challengerPenaltyDelta = 0;
    let challengerScoreAfterPenalty = challenger?.score ?? 0;
    if (challenger && overweightPenaltyTarget === 'CHALLENGER') {
      const beforePen = challenger.score;
      challenger.score = Math.max(0, beforePen - 1);
      challengerPenaltyDelta = challenger.score - beforePen;
      challengerScoreAfterPenalty = challenger.score;
      challenger.overweightPenalties += 1;
      round.challengerEarnedPoints += challengerPenaltyDelta;
    }

    round.balancerSuccess = balancerSuccess;
    round.balancerEarnedPoints = balancerDelta;
    round.overweightPenaltyTarget = overweightPenaltyTarget;
    round.balancerVerdict = {
      success: balancerSuccess,
      countA,
      countB,
      delta: balancerDelta,
      scoreBefore: balancerScoreBefore,
      scoreAfter: balancerScoreAfter,
      overweightPenaltyTarget,
      challengerPenaltyDelta,
      challengerScoreAfterPenalty,
    };

    room.roundHistory.push({
      roundNumber: round.roundNumber,
      challengerId: round.challengerId,
      challengerName: challenger?.name ?? '挑戦者',
      balancerId: round.balancerId,
      balancerName: balancer?.name ?? '調整師',
      theme1: {
        themeText: round.theme1.themeText,
        choiceA: round.theme1.choiceA ?? '',
        choiceB: round.theme1.choiceB ?? '',
      },
      theme2: {
        themeText: round.theme2.themeText,
        choiceA: round.theme2.choiceA ?? '',
        choiceB: round.theme2.choiceB ?? '',
      },
      cards: round.cards.map((c) => ({
        cardId: c.cardId,
        slot: c.slot,
        playerId: c.playerId,
        playerName: c.playerName,
        revealed: true,
        actualChoice: c.actualChoice,
        predictedChoice: c.predictedChoice,
        isCorrect: c.isCorrect,
        revealOrder: c.revealOrder,
        openedDuringStreak: c.openedDuringStreak,
      })),
      streakCount: round.streakCount,
      challengerEarnedPoints: round.challengerEarnedPoints,
      balancerSuccess,
      balancerEarnedPoints: balancerDelta,
      overweightPenaltyTarget,
      countA,
      countB,
      targetHalfCount: round.responderIds.length,
    });

    room.phase = 'ROUND_RESULT';
    if (overweightPenaltyTarget) {
      this.callbacks.onSoundCue(room.roomCode, 'overweight_crash');
    } else {
      this.callbacks.onSoundCue(room.roomCode, balancerSuccess ? 'scale_balanced' : 'scale_unbalanced');
    }
    this.callbacks.onRoomUpdate(room.roomCode);
  }

  public nextRound(socketId: string, roomCode: string): { ok: boolean; error?: string } {
    const room = this.rooms.get(roomCode);
    if (!room || room.phase !== 'ROUND_RESULT') {
      return { ok: false, error: '現在は次のラウンドへ進めません。' };
    }
    if (!this.isHost(room, socketId)) {
      return { ok: false, error: 'ホストのみ進行できます。' };
    }

    if (room.currentRound >= room.totalRounds) {
      room.finalStandings = this.computeFinalStandings(room);
      room.phase = 'GAME_OVER';
      this.callbacks.onSoundCue(roomCode, 'game_over');
      this.callbacks.onRoomUpdate(roomCode);
      return { ok: true };
    }

    this.beginRound(room, room.currentRound + 1);
    return { ok: true };
  }

  public resetToLobby(socketId: string, roomCode: string): boolean {
    const room = this.rooms.get(roomCode);
    if (!room || !this.isHost(room, socketId)) return false;

    this.clearRevealTimer(room);
    room.phase = 'LOBBY';
    room.currentRound = 0;
    room.totalRounds = 0;
    room.round = null;
    room.roundHistory = [];
    room.finalStandings = null;
    room.usedThemeTexts.clear();
    for (const p of room.players) {
      p.score = 0;
      p.challengerPoints = 0;
      p.balancerPoints = 0;
      p.maxStreak = 0;
      p.balancerSuccesses = 0;
      p.overweightPenalties = 0;
    }

    this.callbacks.onRoomUpdate(roomCode);
    return true;
  }

  private computeFinalStandings(room: InternalRoom): FinalStanding[] {
    const sorted = [...room.players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.maxStreak !== a.maxStreak) return b.maxStreak - a.maxStreak;
      return b.balancerSuccesses - a.balancerSuccesses;
    });

    const standings: FinalStanding[] = [];
    let currentRank = 1;
    for (let i = 0; i < sorted.length; i++) {
      const p = sorted[i];
      if (i > 0) {
        const prev = sorted[i - 1];
        const same =
          p.score === prev.score &&
          p.maxStreak === prev.maxStreak &&
          p.balancerSuccesses === prev.balancerSuccesses;
        if (!same) {
          currentRank = i + 1;
        }
      }
      standings.push({
        rank: currentRank,
        playerId: p.id,
        playerName: p.name,
        score: p.score,
        challengerPoints: p.challengerPoints,
        balancerPoints: p.balancerPoints,
        maxStreak: p.maxStreak,
        balancerSuccesses: p.balancerSuccesses,
        overweightPenalties: p.overweightPenalties,
        isWinner: currentRank === 1,
      });
    }
    return standings;
  }

  public getPublicState(roomCode: string): PublicRoomState | null {
    const room = this.rooms.get(roomCode);
    if (!room) return null;

    const nameMap = new Map(room.players.map((p) => [p.id, p.name]));
    let publicRound: PublicRoomState['round'] = null;

    if (room.round) {
      const r = room.round;
      const publicCards: PublicCard[] = r.cards.map((c) => ({
        cardId: c.cardId,
        slot: c.slot,
        playerId: c.playerId,
        playerName: c.playerName,
        revealed: c.revealed,
        actualChoice: c.revealed ? c.actualChoice : null,
        predictedChoice: c.predictedChoice,
        isCorrect: c.isCorrect,
        revealOrder: c.revealOrder,
        openedDuringStreak: c.openedDuringStreak,
      }));

      let revealedCountA = 0;
      let revealedCountB = 0;
      for (const c of publicCards) {
        if (c.revealed && c.actualChoice === 'A') revealedCountA += 1;
        if (c.revealed && c.actualChoice === 'B') revealedCountB += 1;
      }

      publicRound = {
        roundNumber: r.roundNumber,
        totalRounds: room.totalRounds,
        challengerId: r.challengerId,
        challengerName: nameMap.get(r.challengerId) ?? '挑戦者',
        balancerId: r.balancerId,
        balancerName: nameMap.get(r.balancerId) ?? '調整師',
        responderIds: [...r.responderIds],
        theme1: {
          slot: 1,
          themeText: r.theme1.themeText,
          choiceA: r.theme1.choiceA,
          choiceB: r.theme1.choiceB,
          answeredPlayerIds: Array.from(r.theme1.answers.keys()),
        },
        theme2: {
          slot: 2,
          themeText: r.theme2.themeText,
          choiceA: r.theme2.choiceA,
          choiceB: r.theme2.choiceB,
          answeredPlayerIds: Array.from(r.theme2.answers.keys()),
        },
        cards: publicCards,
        selectedCardId: r.selectedCardId,
        pendingReveal: r.pendingReveal ? { ...r.pendingReveal } : null,
        remainingReveal: r.remainingReveal ? { ...r.remainingReveal } : null,
        streakCount: r.streakCount,
        streakActive: r.streakActive,
        lastRevealedCardId: r.lastRevealedCardId,
        revealedCountA,
        revealedCountB,
        targetHalfCount: r.responderIds.length,
        totalCards: r.responderIds.length * 2,
        challengerVerdict: r.challengerVerdict ? { ...r.challengerVerdict } : null,
        balancerVerdict: r.balancerVerdict ? { ...r.balancerVerdict } : null,
        balancerSuccess: r.balancerSuccess,
        challengerEarnedPoints: r.challengerEarnedPoints,
        balancerEarnedPoints: r.balancerEarnedPoints,
        overweightPenaltyTarget: r.overweightPenaltyTarget,
      };
    }

    return {
      roomCode: room.roomCode,
      phase: room.phase,
      config: { ...room.config },
      hostRole: room.hostRole,
      currentRound: room.currentRound,
      totalRounds: room.totalRounds,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        score: p.score,
        challengerPoints: p.challengerPoints,
        balancerPoints: p.balancerPoints,
        maxStreak: p.maxStreak,
        balancerSuccesses: p.balancerSuccesses,
        overweightPenalties: p.overweightPenalties,
        connected: p.connected,
        isHost: p.isHost,
      })),
      round: publicRound,
      roundHistory: room.roundHistory.map((h) => ({ ...h })),
      finalStandings: room.finalStandings ? room.finalStandings.map((s) => ({ ...s })) : null,
      serverNow: Date.now(),
    };
  }

  public getPersonalState(roomCode: string, playerId: string): PersonalState | null {
    const room = this.rooms.get(roomCode);
    if (!room) return null;
    const player = room.players.find((p) => p.id === playerId);
    if (!player) return null;

    let role: PlayerRole | null = null;
    let myAnswerTheme1: ChoiceKey | null = null;
    let myAnswerTheme2: ChoiceKey | null = null;

    if (room.round) {
      if (room.round.challengerId === playerId) {
        role = 'CHALLENGER';
      } else if (room.round.balancerId === playerId) {
        role = 'BALANCER';
      } else if (room.round.responderIds.includes(playerId)) {
        role = 'RESPONDER';
        myAnswerTheme1 = room.round.theme1.answers.get(playerId) ?? null;
        myAnswerTheme2 = room.round.theme2.answers.get(playerId) ?? null;
      }
    }

    return {
      playerId,
      role,
      myAnswerTheme1,
      myAnswerTheme2,
    };
  }
}
