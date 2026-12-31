import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { GameManager, generateRoomCode, normalizeRoomCode } from '../../../server/gameManager';
import {
  ChoiceKey,
  PersonalState,
  PublicRoomState,
  RoomConfig,
  SoundCue,
} from '../../../shared/types';
import { db, ensureAnonymousAuth } from '../network/firebase';
import { SoundCueMeta } from './useSound';

function extractSoundMeta(
  state: PublicRoomState | null | undefined,
  cue: SoundCue
): SoundCueMeta | undefined {
  const round = state?.round;
  if (!round) return undefined;
  if (cue === 'reveal_drumroll') {
    if (round.pendingReveal) {
      const unrevealedCount = round.cards.filter((c) => !c.revealed).length;
      return {
        streakBefore: round.pendingReveal.streakBefore,
        durationMs: round.pendingReveal.durationMs,
        isMatchPoint: unrevealedCount === 1 && round.pendingReveal.streakBefore > 0,
      };
    }
    if (round.remainingReveal) {
      const unrevealedCount = round.cards.filter((c) => !c.revealed).length;
      const isFinalReach = round.remainingReveal.tension === 'reach' && unrevealedCount === 1;
      return {
        streakBefore: isFinalReach
          ? 3
          : round.remainingReveal.tension === 'overweight'
            ? 2
            : 1,
        durationMs: round.remainingReveal.durationMs,
        isMatchPoint: isFinalReach,
      };
    }
  }
  if (cue === 'card_select' && round.remainingReveal) {
    return {
      remainingStepIndex: round.remainingReveal.stepIndex,
      remainingTotalSteps: round.remainingReveal.totalSteps,
      remainingTension: round.remainingReveal.tension,
    };
  }
  if (cue === 'reveal_remaining') {
    const lastCard = round.cards.find((c) => c.cardId === round.lastRevealedCardId);
    return {
      remainingStepIndex: round.remainingReveal?.stepIndex ?? 1,
      remainingTotalSteps: round.remainingReveal?.totalSteps ?? 1,
      remainingTension: round.remainingReveal?.tension,
      lastChoice: lastCard?.actualChoice ?? null,
    };
  }
  if (cue === 'card_correct') {
    return { streakCount: round.streakCount };
  }
  return undefined;
}

export interface SessionInfo {
  roomCode: string;
  role: 'player' | 'monitor';
  playerId: string | null;
  playerName: string;
  token: string;
  isHost: boolean;
}

interface StoredGuestSession extends SessionInfo {
  savedAt: number;
}

interface FirestoreSoundCue {
  id: number;
  cue: SoundCue;
}

interface FirestoreRoomDoc {
  hostUid: string;
  roomCode: string;
  state: PublicRoomState;
  soundCue?: FirestoreSoundCue | null;
  updatedAt: number;
}

type FirestoreActionType =
  | 'join'
  | 'proceed_intro'
  | 'reroll_theme'
  | 'submit_challenger'
  | 'submit_balancer'
  | 'submit_answer'
  | 'select_card'
  | 'declare_flip'
  | 'reveal_one'
  | 'reveal_all';

interface FirestoreActionDoc {
  uid: string;
  type: FirestoreActionType;
  playerName?: string;
  token?: string | null;
  themeText?: string;
  choiceA?: string;
  choiceB?: string;
  choice?: ChoiceKey;
  cardId?: string | null;
  predictedChoice?: ChoiceKey;
  createdAt: number;
}

interface FirestorePrivateDoc {
  uid: string;
  playerId: string | null;
  token: string | null;
  personal: PersonalState | null;
  joinError: string | null;
  actionError: string | null;
  kicked: boolean;
  updatedAt: number;
}

const ROOMS_COLLECTION = 'scale_balancer_rooms';
const HOST_LOCAL_ID = 'HOST_LOCAL';
const STORAGE_KEY = 'scale_balancer_firestore_session_v1';
const SESSION_TTL_MS = 6 * 60 * 60 * 1000;

function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function saveGuestSession(session: SessionInfo | null): void {
  try {
    if (!session || session.isHost) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      const payload: StoredGuestSession = { ...session, savedAt: Date.now() };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    }
  } catch {
    // ignore storage errors
  }
}

function loadGuestSession(): SessionInfo | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredGuestSession;
    if (!parsed.roomCode || Date.now() - parsed.savedAt > SESSION_TTL_MS) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return {
      roomCode: normalizeRoomCode(parsed.roomCode),
      role: parsed.role,
      playerId: parsed.playerId,
      playerName: parsed.playerName,
      token: parsed.token,
      isHost: false,
    };
  } catch {
    return null;
  }
}

function formatFirestoreError(err: unknown, fallback: string): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code === 'permission-denied') {
    return 'Firestore へのアクセスが拒否されました。Firebase Console で最新の firestore.rules が公開されているか確認してください。';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export function useFirestoreGame(onSoundCue: (cue: SoundCue, meta?: SoundCueMeta) => void) {
  const gmRef = useRef<GameManager | null>(null);
  const uidRef = useRef<string | null>(null);
  const unsubActionsRef = useRef<Unsubscribe | null>(null);
  const unsubRoomRef = useRef<Unsubscribe | null>(null);
  const unsubPrivateRef = useRef<Unsubscribe | null>(null);
  const processedActionIdsRef = useRef<Set<string>>(new Set());
  const playerTokensRef = useRef<Map<string, { playerId: string; token: string }>>(new Map());
  const lastPublicJsonRef = useRef<string>('');
  const lastPrivateJsonRef = useRef<Map<string, string>>(new Map());
  const lastPrivateUpdatedAtRef = useRef<Map<string, number>>(new Map());
  const soundCueSeqRef = useRef<number>(0);
  const latestSoundCueRef = useRef<FirestoreSoundCue | null>(null);
  const lastPlayedSoundIdRef = useRef<number>(-1);
  const lastSeenActionErrorAtRef = useRef<number>(0);
  const manualLeaveRef = useRef<boolean>(false);

  const [session, setSession] = useState<SessionInfo | null>(null);
  const [roomState, setRoomState] = useState<PublicRoomState | null>(null);
  const [personal, setPersonal] = useState<PersonalState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [reconnecting, setReconnecting] = useState(false);

  const onSoundCueRef = useRef(onSoundCue);
  onSoundCueRef.current = onSoundCue;

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const cleanupSubscriptions = useCallback(() => {
    if (gmRef.current) {
      gmRef.current.destroy();
      gmRef.current = null;
    }
    if (unsubActionsRef.current) {
      unsubActionsRef.current();
      unsubActionsRef.current = null;
    }
    if (unsubRoomRef.current) {
      unsubRoomRef.current();
      unsubRoomRef.current = null;
    }
    if (unsubPrivateRef.current) {
      unsubPrivateRef.current();
      unsubPrivateRef.current = null;
    }
    processedActionIdsRef.current.clear();
    playerTokensRef.current.clear();
    lastPublicJsonRef.current = '';
    lastPrivateJsonRef.current.clear();
    lastPrivateUpdatedAtRef.current.clear();
    soundCueSeqRef.current = 0;
    latestSoundCueRef.current = null;
    lastPlayedSoundIdRef.current = -1;
    lastSeenActionErrorAtRef.current = 0;
  }, []);

  useEffect(() => {
    return () => {
      cleanupSubscriptions();
    };
  }, [cleanupSubscriptions]);

  const allocateUniqueRoomCode = useCallback(async (): Promise<string> => {
    for (let attempt = 0; attempt < 8; attempt++) {
      const code = generateRoomCode();
      const snap = await getDoc(doc(db, ROOMS_COLLECTION, code));
      if (!snap.exists()) {
        return code;
      }
    }
    throw new Error('ルームコードの発行に失敗しました。もう一度お試しください。');
  }, []);

  const syncPrivateDoc = useCallback(
    (roomCode: string, targetUid: string, payload: Omit<FirestorePrivateDoc, 'uid' | 'updatedAt'>) => {
      const privRef = doc(db, ROOMS_COLLECTION, roomCode, 'private', targetUid);
      const prevTs = lastPrivateUpdatedAtRef.current.get(targetUid) ?? 0;
      const updatedAt = Math.max(Date.now(), prevTs + 1);
      lastPrivateUpdatedAtRef.current.set(targetUid, updatedAt);
      const docData: FirestorePrivateDoc = stripUndefined({
        uid: targetUid,
        ...payload,
        updatedAt,
      });
      return setDoc(privRef, docData).catch((err) => {
        const code = (err as { code?: string })?.code ?? '';
        console.error('[useFirestoreGame] syncPrivateDoc failed:', err);
        if (code === 'permission-denied') {
          setError(
            formatFirestoreError(
              err,
              'プレイヤー情報の同期に失敗しました。通信環境を確認してください。'
            )
          );
        }
      });
    },
    []
  );

  const createRoom = useCallback(
    async (hostName: string, hostRole: 'player' | 'monitor', config: RoomConfig): Promise<boolean> => {
      manualLeaveRef.current = false;
      cleanupSubscriptions();
      saveGuestSession(null);
      setError(null);
      setStatusMessage('Firebase に接続してルームを作成中…');
      setReconnecting(false);

      try {
        const hostUid = await ensureAnonymousAuth();
        uidRef.current = hostUid;

        const roomCode = await allocateUniqueRoomCode();
        const roomRef = doc(db, ROOMS_COLLECTION, roomCode);

        const pushRoomStateToFirestore = (state: PublicRoomState, force = false): Promise<void> => {
          const fingerprint = JSON.stringify({
            ...state,
            serverNow: 0,
            _cueId: latestSoundCueRef.current?.id ?? 0,
          });
          if (!force && fingerprint === lastPublicJsonRef.current) {
            return Promise.resolve();
          }
          lastPublicJsonRef.current = fingerprint;

          const payload: FirestoreRoomDoc = stripUndefined({
            hostUid,
            roomCode,
            state,
            soundCue: latestSoundCueRef.current,
            updatedAt: Date.now(),
          });
          return setDoc(roomRef, payload);
        };

        let isInitialized = false;

        const gm = new GameManager({
          onRoomUpdate: (code) => {
            const state = gm.getPublicState(code);
            if (!state) return;

            setRoomState(state);
            const curSession = sessionRef.current;
            if (curSession?.playerId) {
              const p = gm.getPersonalState(code, curSession.playerId);
              if (p) setPersonal(p);
            }

            if (!isInitialized) return;

            pushRoomStateToFirestore(state).catch((err) => {
              lastPublicJsonRef.current = '';
              console.error('[useFirestoreGame] pushRoomStateToFirestore failed:', err);
              setError(
                formatFirestoreError(
                  err,
                  'ルーム状態の同期に失敗しました。通信環境を確認してください。'
                )
              );
            });

            // Sync personal states only for registered remote players whose private state changed
            for (const { playerId, socketId: playerUid } of gm.getRoomPlayerSockets(code)) {
              if (playerUid === HOST_LOCAL_ID) continue;
              const meta = playerTokensRef.current.get(playerUid);
              if (!meta) continue;
              const p = gm.getPersonalState(code, playerId);
              if (!p) continue;
              const privJson = JSON.stringify(p);
              if (lastPrivateJsonRef.current.get(playerUid) === privJson) continue;
              lastPrivateJsonRef.current.set(playerUid, privJson);

              syncPrivateDoc(code, playerUid, {
                playerId,
                token: meta.token,
                personal: p,
                joinError: null,
                actionError: null,
                kicked: false,
              });
            }
          },
          onSoundCue: (code, cue) => {
            onSoundCueRef.current(cue, extractSoundMeta(gm.getPublicState(code), cue));
            soundCueSeqRef.current += 1;
            latestSoundCueRef.current = { id: soundCueSeqRef.current, cue };
          },
        });
        gmRef.current = gm;

        const created = gm.createRoom(HOST_LOCAL_ID, hostName, hostRole, config, roomCode);
        const initialState = gm.getPublicState(created.roomCode);
        if (!initialState) {
          throw new Error('ルーム状態の初期化に失敗しました。');
        }

        // Write initial room document synchronously to surface any Firestore rule error immediately
        await pushRoomStateToFirestore(initialState, true);
        isInitialized = true;

        const nextSession: SessionInfo = {
          roomCode: created.roomCode,
          role: hostRole,
          playerId: created.playerId,
          playerName: hostName.trim() || 'ゲームマスター',
          token: created.token,
          isHost: true,
        };
        sessionRef.current = nextSession;
        setSession(nextSession);
        setRoomState(initialState);
        if (created.playerId) {
          const initialPersonal = gm.getPersonalState(created.roomCode, created.playerId);
          if (initialPersonal) setPersonal(initialPersonal);
        }
        setStatusMessage(null);

        const reportActionError = (targetUid: string, res: { ok: boolean; error?: string }) => {
          if (res.ok || !res.error) return;
          const meta = playerTokensRef.current.get(targetUid);
          const p = meta?.playerId ? gm.getPersonalState(created.roomCode, meta.playerId) : null;
          syncPrivateDoc(created.roomCode, targetUid, {
            playerId: meta?.playerId ?? null,
            token: meta?.token ?? null,
            personal: p,
            joinError: null,
            actionError: res.error,
            kicked: false,
          });
        };

        // Listen for incoming guest actions in real time via Firestore
        const actionsRef = collection(db, ROOMS_COLLECTION, created.roomCode, 'actions');
        unsubActionsRef.current = onSnapshot(
          actionsRef,
          (snapshot) => {
            const added = snapshot
              .docChanges()
              .filter((change) => change.type === 'added')
              .map((change) => ({
                id: change.doc.id,
                ref: change.doc.ref,
                data: change.doc.data() as FirestoreActionDoc,
              }))
              .sort((a, b) => (a.data.createdAt ?? 0) - (b.data.createdAt ?? 0));

            for (const item of added) {
              if (processedActionIdsRef.current.has(item.id)) continue;
              processedActionIdsRef.current.add(item.id);
              const action = item.data;

              // Delete processed action asynchronously
              deleteDoc(item.ref).catch(() => {});

              if (!action || typeof action !== 'object' || !action.uid) continue;

              switch (action.type) {
                case 'join': {
                  const res = gm.joinRoom(
                    action.uid,
                    created.roomCode,
                    action.playerName ?? '',
                    action.token ?? undefined
                  );
                  if (res.ok) {
                    playerTokensRef.current.set(action.uid, {
                      playerId: res.playerId,
                      token: res.token,
                    });
                    const p = gm.getPersonalState(res.roomCode, res.playerId);
                    if (p) {
                      lastPrivateJsonRef.current.set(action.uid, JSON.stringify(p));
                    }
                    syncPrivateDoc(res.roomCode, action.uid, {
                      playerId: res.playerId,
                      token: res.token,
                      personal: p,
                      joinError: null,
                      actionError: null,
                      kicked: false,
                    });
                  } else {
                    syncPrivateDoc(created.roomCode, action.uid, {
                      playerId: null,
                      token: null,
                      personal: null,
                      joinError: res.error,
                      actionError: null,
                      kicked: false,
                    });
                  }
                  break;
                }
                case 'proceed_intro':
                  reportActionError(action.uid, gm.proceedFromIntro(action.uid, created.roomCode));
                  break;
                case 'reroll_theme':
                  reportActionError(action.uid, gm.rerollTheme(action.uid, created.roomCode));
                  break;
                case 'submit_challenger':
                  reportActionError(
                    action.uid,
                    gm.submitChallengerChoice(
                      action.uid,
                      created.roomCode,
                      action.themeText ?? '',
                      action.choiceA ?? ''
                    )
                  );
                  break;
                case 'submit_balancer':
                  reportActionError(
                    action.uid,
                    gm.submitBalancerChoice(action.uid, created.roomCode, action.choiceB ?? '')
                  );
                  break;
                case 'submit_answer':
                  if (action.choice === 'A' || action.choice === 'B') {
                    reportActionError(
                      action.uid,
                      gm.submitAnswer(action.uid, created.roomCode, action.choice)
                    );
                  }
                  break;
                case 'select_card':
                  reportActionError(
                    action.uid,
                    gm.selectCard(action.uid, created.roomCode, action.cardId ?? null)
                  );
                  break;
                case 'declare_flip':
                  if (
                    action.cardId &&
                    (action.predictedChoice === 'A' || action.predictedChoice === 'B')
                  ) {
                    reportActionError(
                      action.uid,
                      gm.declareAndFlipCard(
                        action.uid,
                        created.roomCode,
                        action.cardId,
                        action.predictedChoice
                      )
                    );
                  }
                  break;
                case 'reveal_one':
                  if (action.cardId) {
                    reportActionError(
                      action.uid,
                      gm.revealSingleRemainingCard(action.uid, created.roomCode, action.cardId)
                    );
                  }
                  break;
                case 'reveal_all':
                  reportActionError(
                    action.uid,
                    gm.revealAllRemainingCards(action.uid, created.roomCode)
                  );
                  break;
              }
            }
          },
          (err) => {
            setError(
              formatFirestoreError(
                err,
                'Firestore のリアルタイム監視エラーが発生しました。通信環境を確認してください。'
              )
            );
          }
        );

        return true;
      } catch (err) {
        cleanupSubscriptions();
        setStatusMessage(null);
        setError(
          formatFirestoreError(
            err,
            'ルームの作成に失敗しました。ネットワーク接続と Firebase 設定を確認してください。'
          )
        );
        return false;
      }
    },
    [allocateUniqueRoomCode, cleanupSubscriptions, syncPrivateDoc]
  );

  const connectAsGuest = useCallback(
    async (
      rawRoomCode: string,
      role: 'player' | 'monitor',
      playerName: string,
      existingToken?: string,
      isAutoReconnect = false
    ): Promise<boolean> => {
      manualLeaveRef.current = false;
      cleanupSubscriptions();

      if (!isAutoReconnect) {
        setError(null);
      }

      const roomCode = normalizeRoomCode(rawRoomCode);
      if (!/^[A-Z0-9]{4,6}$/.test(roomCode)) {
        setStatusMessage(null);
        setError('ルームコードは4文字の英数字で入力してください。');
        return false;
      }

      try {
        setStatusMessage('Firebase に接続中…');
        const uid = await ensureAnonymousAuth();
        uidRef.current = uid;

        setStatusMessage(`ルーム ${roomCode} を確認中…`);
        const roomRef = doc(db, ROOMS_COLLECTION, roomCode);
        const snap = await getDoc(roomRef);
        if (!snap.exists()) {
          if (isAutoReconnect) {
            saveGuestSession(null);
            sessionRef.current = null;
            setSession(null);
            setRoomState(null);
            setPersonal(null);
            setReconnecting(false);
          }
          setStatusMessage(null);
          setError(`ルーム「${roomCode}」が見つかりません。4文字のコードを確認してください。`);
          return false;
        }

        const initialDoc = snap.data() as Partial<FirestoreRoomDoc>;
        if (!initialDoc?.state) {
          setStatusMessage(null);
          setError('ルームデータの読み込みに失敗しました。');
          return false;
        }

        lastPlayedSoundIdRef.current = initialDoc.soundCue?.id ?? 0;
        setRoomState(initialDoc.state);

        // Subscribe to public room document
        unsubRoomRef.current = onSnapshot(
          roomRef,
          (docSnap) => {
            if (manualLeaveRef.current) return;
            if (!docSnap.exists()) {
              saveGuestSession(null);
              cleanupSubscriptions();
              sessionRef.current = null;
              setSession(null);
              setRoomState(null);
              setPersonal(null);
              setReconnecting(false);
              setStatusMessage(null);
              setError('ホストがルームを終了しました。');
              return;
            }
            const data = docSnap.data() as Partial<FirestoreRoomDoc>;
            if (!data?.state) return;

            setReconnecting(false);
            setRoomState(data.state);

            if (data.soundCue && data.soundCue.id > lastPlayedSoundIdRef.current) {
              lastPlayedSoundIdRef.current = data.soundCue.id;
              onSoundCueRef.current(
                data.soundCue.cue,
                extractSoundMeta(data.state, data.soundCue.cue)
              );
            }
          },
          (err) => {
            if (manualLeaveRef.current) return;
            setError(formatFirestoreError(err, 'Firestore 接続エラーが発生しました。'));
          }
        );

        // Monitor only needs the public room snapshot — no writes or private doc required
        if (role === 'monitor') {
          const nextSession: SessionInfo = {
            roomCode,
            role: 'monitor',
            playerId: null,
            playerName: 'ゲームマスター画面',
            token: '',
            isHost: false,
          };
          sessionRef.current = nextSession;
          setSession(nextSession);
          saveGuestSession(nextSession);
          setReconnecting(false);
          setStatusMessage(null);
          setError(null);
          return true;
        }

        // Player mode: subscribe to own private/{uid} doc and send join action
        setStatusMessage('ホストへ参加リクエスト送信中…');
        const privRef = doc(db, ROOMS_COLLECTION, roomCode, 'private', uid);
        const existingPrivSnap = await getDoc(privRef).catch(() => null);
        const prevPrivateUpdatedAt = existingPrivSnap?.exists()
          ? Number((existingPrivSnap.data() as Partial<FirestorePrivateDoc>).updatedAt ?? 0)
          : 0;
        return await new Promise<boolean>((resolve) => {
          let settled = false;
          const finish = (ok: boolean, errMsg?: string) => {
            if (settled) return;
            settled = true;
            clearTimeout(timeoutId);
            if (!ok) {
              cleanupSubscriptions();
              if (isAutoReconnect) {
                saveGuestSession(null);
                sessionRef.current = null;
                setSession(null);
                setRoomState(null);
                setPersonal(null);
                setReconnecting(false);
              }
              setStatusMessage(null);
              if (errMsg) setError(errMsg);
            } else {
              setReconnecting(false);
              setStatusMessage(null);
              setError(null);
            }
            resolve(ok);
          };

          const timeoutId = setTimeout(() => {
            finish(
              false,
              'ホストからの応答がありませんでした。ホスト端末が開いたままか確認してもう一度お試しください。'
            );
          }, 12000);

          unsubPrivateRef.current = onSnapshot(
            privRef,
            (privSnap) => {
              if (manualLeaveRef.current || !privSnap.exists()) return;
              const data = privSnap.data() as FirestorePrivateDoc;

              if (!settled && prevPrivateUpdatedAt > 0 && data.updatedAt === prevPrivateUpdatedAt) {
                return;
              }

              if (data.kicked) {
                manualLeaveRef.current = true;
                saveGuestSession(null);
                cleanupSubscriptions();
                sessionRef.current = null;
                setSession(null);
                setRoomState(null);
                setPersonal(null);
                setReconnecting(false);
                setStatusMessage(null);
                setError('ホストによりルームから退出させられました。');
                if (!settled) {
                  settled = true;
                  clearTimeout(timeoutId);
                  resolve(false);
                }
                return;
              }

              if (data.joinError) {
                finish(false, data.joinError);
                return;
              }

              if (data.actionError && data.updatedAt > lastSeenActionErrorAtRef.current) {
                lastSeenActionErrorAtRef.current = data.updatedAt;
                setError(data.actionError);
              }

              if (data.playerId && data.token) {
                const nextSession: SessionInfo = {
                  roomCode,
                  role: 'player',
                  playerId: data.playerId,
                  playerName: playerName.trim(),
                  token: data.token,
                  isHost: false,
                };
                sessionRef.current = nextSession;
                setSession(nextSession);
                saveGuestSession(nextSession);

                if (data.personal) {
                  setPersonal(data.personal);
                }
                finish(true);
              }
            },
            (err) => {
              if (manualLeaveRef.current) return;
              finish(false, formatFirestoreError(err, 'プレイヤー情報の同期に失敗しました。'));
            }
          );

          const actionsRef = collection(db, ROOMS_COLLECTION, roomCode, 'actions');
          const actionPayload: FirestoreActionDoc = stripUndefined({
            uid,
            type: 'join',
            playerName: playerName.trim().slice(0, 32),
            token: existingToken ?? null,
            createdAt: Date.now(),
          });
          addDoc(actionsRef, actionPayload).catch((err) => {
            finish(false, formatFirestoreError(err, 'ルームへの参加リクエスト送信に失敗しました。'));
          });
        });
      } catch (err) {
        cleanupSubscriptions();
        setStatusMessage(null);
        setError(formatFirestoreError(err, 'Firebase への接続に失敗しました。'));
        return false;
      }
    },
    [cleanupSubscriptions]
  );

  // Auto-restore guest session on full page reload
  const restoredOnMountRef = useRef(false);
  useEffect(() => {
    if (restoredOnMountRef.current) return;
    restoredOnMountRef.current = true;
    const saved = loadGuestSession();
    if (!saved) return;
    const params = new URLSearchParams(window.location.search);
    const urlCode = normalizeRoomCode(params.get('join') || params.get('board') || '');
    if (urlCode && urlCode !== saved.roomCode) return;

    sessionRef.current = saved;
    setSession(saved);
    setReconnecting(true);
    setStatusMessage('前回のセッションへ再接続中…');
    connectAsGuest(saved.roomCode, saved.role, saved.playerName, saved.token, true);
  }, [connectAsGuest]);

  const retryReconnectNow = useCallback(() => {
    const cur = sessionRef.current;
    if (!cur || cur.isHost) return;
    setReconnecting(true);
    setError(null);
    connectAsGuest(cur.roomCode, cur.role, cur.playerName, cur.token, true);
  }, [connectAsGuest]);

  const joinRoom = useCallback(
    (roomCode: string, playerName: string) => connectAsGuest(roomCode, 'player', playerName),
    [connectAsGuest]
  );

  const joinMonitor = useCallback(
    (roomCode: string) => connectAsGuest(roomCode, 'monitor', 'ゲームマスター画面'),
    [connectAsGuest]
  );

  const leaveRoom = useCallback(() => {
    manualLeaveRef.current = true;
    const cur = sessionRef.current;
    if (cur?.isHost && cur.roomCode) {
      deleteDoc(doc(db, ROOMS_COLLECTION, cur.roomCode)).catch(() => {});
    }
    saveGuestSession(null);
    cleanupSubscriptions();
    sessionRef.current = null;
    setSession(null);
    setRoomState(null);
    setPersonal(null);
    setReconnecting(false);
    setStatusMessage(null);
    setError(null);
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [cleanupSubscriptions]);

  const pushGuestAction = useCallback((action: Omit<FirestoreActionDoc, 'uid' | 'createdAt'>) => {
    const cur = sessionRef.current;
    const uid = uidRef.current;
    if (!cur || cur.isHost || !uid) return;
    const actionsRef = collection(db, ROOMS_COLLECTION, cur.roomCode, 'actions');
    const payload: FirestoreActionDoc = stripUndefined({
      ...action,
      uid,
      createdAt: Date.now(),
    });
    addDoc(actionsRef, payload).catch((err) => {
      setError(formatFirestoreError(err, '操作の送信に失敗しました。'));
    });
  }, []);

  const dispatchAction = useCallback(
    (
      hostFn: (gm: GameManager, roomCode: string) => { ok: boolean; error?: string },
      guestAction: Omit<FirestoreActionDoc, 'uid' | 'createdAt'>
    ) => {
      const cur = sessionRef.current;
      if (!cur) return;
      setError(null);
      if (cur.isHost && gmRef.current) {
        const res = hostFn(gmRef.current, cur.roomCode);
        if (!res.ok && res.error) {
          setError(res.error);
        }
      } else {
        pushGuestAction(guestAction);
      }
    },
    [pushGuestAction]
  );

  const updateConfig = useCallback((config: Partial<RoomConfig>) => {
    const cur = sessionRef.current;
    if (!cur?.isHost || !gmRef.current) return;
    gmRef.current.updateConfig(HOST_LOCAL_ID, cur.roomCode, config);
  }, []);

  const kickPlayer = useCallback(
    (targetPlayerId: string) => {
      const cur = sessionRef.current;
      if (!cur?.isHost || !gmRef.current) return;
      const kickedUid = gmRef.current.kickPlayer(HOST_LOCAL_ID, cur.roomCode, targetPlayerId);
      if (kickedUid && kickedUid !== HOST_LOCAL_ID) {
        playerTokensRef.current.delete(kickedUid);
        lastPrivateJsonRef.current.delete(kickedUid);
        syncPrivateDoc(cur.roomCode, kickedUid, {
          playerId: null,
          token: null,
          personal: null,
          joinError: null,
          actionError: null,
          kicked: true,
        });
      }
    },
    [syncPrivateDoc]
  );

  const shuffleLobbyOrder = useCallback(() => {
    const cur = sessionRef.current;
    if (!cur?.isHost || !gmRef.current) return;
    gmRef.current.shuffleLobbyOrder(HOST_LOCAL_ID, cur.roomCode);
  }, []);

  const moveLobbyPlayer = useCallback((targetPlayerId: string, direction: 'up' | 'down') => {
    const cur = sessionRef.current;
    if (!cur?.isHost || !gmRef.current) return;
    gmRef.current.moveLobbyPlayer(HOST_LOCAL_ID, cur.roomCode, targetPlayerId, direction);
  }, []);

  const startGame = useCallback(() => {
    const cur = sessionRef.current;
    if (!cur?.isHost || !gmRef.current) return;
    const res = gmRef.current.startGame(HOST_LOCAL_ID, cur.roomCode);
    if (!res.ok && res.error) setError(res.error);
  }, []);

  const proceedFromIntro = useCallback(() => {
    dispatchAction(
      (gm, code) => gm.proceedFromIntro(HOST_LOCAL_ID, code),
      { type: 'proceed_intro' }
    );
  }, [dispatchAction]);

  const rerollTheme = useCallback(() => {
    dispatchAction(
      (gm, code) => gm.rerollTheme(HOST_LOCAL_ID, code),
      { type: 'reroll_theme' }
    );
  }, [dispatchAction]);

  const submitChallengerChoice = useCallback(
    (themeText: string, choiceA: string) => {
      dispatchAction(
        (gm, code) => gm.submitChallengerChoice(HOST_LOCAL_ID, code, themeText, choiceA),
        { type: 'submit_challenger', themeText, choiceA }
      );
    },
    [dispatchAction]
  );

  const submitBalancerChoice = useCallback(
    (choiceB: string) => {
      dispatchAction(
        (gm, code) => gm.submitBalancerChoice(HOST_LOCAL_ID, code, choiceB),
        { type: 'submit_balancer', choiceB }
      );
    },
    [dispatchAction]
  );

  const submitAnswer = useCallback(
    (choice: ChoiceKey) => {
      dispatchAction(
        (gm, code) => gm.submitAnswer(HOST_LOCAL_ID, code, choice),
        { type: 'submit_answer', choice }
      );
    },
    [dispatchAction]
  );

  const selectCard = useCallback(
    (cardId: string | null) => {
      dispatchAction(
        (gm, code) => gm.selectCard(HOST_LOCAL_ID, code, cardId),
        { type: 'select_card', cardId }
      );
    },
    [dispatchAction]
  );

  const declareAndFlipCard = useCallback(
    (cardId: string, predictedChoice: ChoiceKey) => {
      dispatchAction(
        (gm, code) => gm.declareAndFlipCard(HOST_LOCAL_ID, code, cardId, predictedChoice),
        { type: 'declare_flip', cardId, predictedChoice }
      );
    },
    [dispatchAction]
  );

  const revealSingleRemainingCard = useCallback(
    (cardId: string) => {
      dispatchAction(
        (gm, code) => gm.revealSingleRemainingCard(HOST_LOCAL_ID, code, cardId),
        { type: 'reveal_one', cardId }
      );
    },
    [dispatchAction]
  );

  const revealAllRemainingCards = useCallback(() => {
    dispatchAction(
      (gm, code) => gm.revealAllRemainingCards(HOST_LOCAL_ID, code),
      { type: 'reveal_all' }
    );
  }, [dispatchAction]);

  const nextRound = useCallback(() => {
    const cur = sessionRef.current;
    if (!cur?.isHost || !gmRef.current) return;
    const res = gmRef.current.nextRound(HOST_LOCAL_ID, cur.roomCode);
    if (!res.ok && res.error) setError(res.error);
  }, []);

  const resetToLobby = useCallback(() => {
    const cur = sessionRef.current;
    if (!cur?.isHost || !gmRef.current) return;
    gmRef.current.resetToLobby(HOST_LOCAL_ID, cur.roomCode);
  }, []);

  return {
    connected: true,
    session,
    roomState,
    personal,
    error,
    setError,
    statusMessage,
    reconnecting,
    retryReconnectNow,
    createRoom,
    joinRoom,
    joinMonitor,
    leaveRoom,
    updateConfig,
    kickPlayer,
    shuffleLobbyOrder,
    moveLobbyPlayer,
    startGame,
    proceedFromIntro,
    rerollTheme,
    submitChallengerChoice,
    submitBalancerChoice,
    submitAnswer,
    selectCard,
    declareAndFlipCard,
    revealSingleRemainingCard,
    revealAllRemainingCards,
    nextRound,
    resetToLobby,
  };
}
