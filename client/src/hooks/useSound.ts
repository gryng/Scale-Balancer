import { useCallback, useEffect, useRef, useState } from 'react';
import { ChoiceKey, RemainingRevealTension, SoundCue } from '../../../shared/types';

export interface SoundCueMeta {
  streakBefore?: number;
  durationMs?: number;
  isMatchPoint?: boolean;
  streakCount?: number;
  remainingStepIndex?: number;
  remainingTotalSteps?: number;
  remainingTension?: RemainingRevealTension;
  lastChoice?: ChoiceKey | null;
}

export function useSound(defaultEnabled: boolean) {
  const [enabled, setEnabled] = useState(defaultEnabled);
  const ctxRef = useRef<AudioContext | null>(null);
  const streakStepRef = useRef<number>(0);
  const suspenseNodesRef = useRef<OscillatorNode[]>([]);

  const stopSuspenseAudio = useCallback(() => {
    const nodes = suspenseNodesRef.current;
    suspenseNodesRef.current = [];
    for (const node of nodes) {
      try {
        node.stop();
      } catch {
        // already stopped
      }
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    }
  }, []);

  const ensureContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    if (!ctxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        ctxRef.current = new AudioCtx();
      }
    }
    if (ctxRef.current && ctxRef.current.state === 'suspended') {
      ctxRef.current.resume().catch(() => {});
    }
    return ctxRef.current;
  }, []);

  useEffect(() => {
    const unlock = () => {
      ensureContext();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      stopSuspenseAudio();
    };
  }, [ensureContext, stopSuspenseAudio]);

  const play = useCallback(
    (cue: SoundCue, meta?: SoundCueMeta) => {
      if (
        cue === 'reveal_drumroll' ||
        cue === 'card_correct' ||
        cue === 'card_wrong' ||
        cue === 'challenger_perfect' ||
        cue === 'round_start' ||
        cue === 'reveal_remaining' ||
        cue === 'scale_balanced' ||
        cue === 'scale_unbalanced' ||
        cue === 'overweight_crash'
      ) {
        stopSuspenseAudio();
      }
      if (cue === 'round_start' || cue === 'card_wrong' || cue === 'all_answered') {
        streakStepRef.current = 0;
      }
      if (!enabled) return;
      const ctx = ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;

      const tone = (
        freq: number,
        startOffset: number,
        duration: number,
        type: OscillatorType = 'sine',
        gainPeak = 0.14,
        trackSuspense = false
      ) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + duration + 0.02);
        if (trackSuspense) {
          suspenseNodesRef.current.push(osc);
        }
      };

      const heartbeat = (offset: number, baseFreq: number, peak: number) => {
        // Double thump: ドクン (lub-dub)
        const playThump = (at: number, freq: number, g: number, dur: number) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq * 1.45, now + at);
          osc.frequency.exponentialRampToValueAtTime(freq, now + at + 0.07);
          gain.gain.setValueAtTime(0.0001, now + at);
          gain.gain.exponentialRampToValueAtTime(g, now + at + 0.016);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + at);
          osc.stop(now + at + dur + 0.02);
          suspenseNodesRef.current.push(osc);
        };
        playThump(offset, baseFreq, peak, 0.14);
        playThump(offset + 0.13, baseFreq * 0.78, peak * 0.72, 0.16);
      };

      const tensionRiser = (
        startOffset: number,
        endOffset: number,
        startFreq: number,
        endFreq: number,
        gainPeak: number,
        type: OscillatorType = 'sine'
      ) => {
        if (endOffset <= startOffset + 0.1) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(startFreq, now + startOffset);
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + endOffset);
        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.linearRampToValueAtTime(gainPeak * 0.45, now + startOffset + (endOffset - startOffset) * 0.55);
        gain.gain.linearRampToValueAtTime(gainPeak, now + endOffset - 0.02);
        // Abrupt cut into breathless silence vacuum!
        gain.gain.exponentialRampToValueAtTime(0.0001, now + endOffset);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + startOffset);
        osc.stop(now + endOffset + 0.02);
        suspenseNodesRef.current.push(osc);
      };

      switch (cue) {
        case 'round_start':
          tone(392, 0, 0.18, 'triangle', 0.14);
          tone(523.25, 0.09, 0.22, 'triangle', 0.14);
          tone(659.25, 0.18, 0.4, 'sine', 0.14);
          break;
        case 'choice_locked':
          tone(523.25, 0, 0.1, 'triangle', 0.12);
          tone(698.46, 0.06, 0.16, 'sine', 0.12);
          break;
        case 'all_answered':
          tone(440, 0, 0.15, 'triangle', 0.13);
          tone(554.37, 0.08, 0.18, 'triangle', 0.13);
          tone(880, 0.16, 0.38, 'sine', 0.14);
          break;
        case 'card_select':
          if (meta?.remainingStepIndex) {
            const base = 440 + (meta.remainingStepIndex - 1) * 48;
            tone(base, 0, 0.055, 'triangle', 0.09);
            tone(base * 1.18, 0.075, 0.07, 'sine', 0.07);
          } else {
            tone(520, 0, 0.06, 'sine', 0.09);
          }
          break;
        case 'reveal_drumroll': {
          const streak = meta?.streakBefore ?? streakStepRef.current;
          const tier = meta?.isMatchPoint || streak >= 3 ? 3 : Math.min(streak, 2);
          const durSec = Math.max(1.1, (meta?.durationMs ?? 1350) / 1000);
          const silenceGap =
            tier === 0 ? 0.14 : tier === 1 ? 0.24 : tier === 2 ? 0.34 : 0.44;
          const activeEnd = Math.max(0.7, durSec - silenceGap);

          if (tier === 0) {
            // Playful accelerating tabletop drumroll ticks cutting into brief silence
            let t = 0;
            let interval = 0.19;
            let idx = 0;
            while (t < activeEnd - 0.04) {
              const base = 115 + idx * 14;
              const g = Math.min(0.18, 0.085 + idx * 0.012);
              tone(base, t, 0.085, 'triangle', g, true);
              tone(base * 1.5, t + 0.01, 0.055, 'sine', g * 0.42, true);
              t += interval;
              interval = Math.max(0.065, interval * 0.84);
              idx += 1;
            }
          } else if (tier === 1) {
            // Warm double-thump heartbeat + woodblock ticks + soft rising shimmer
            let t = 0;
            let interval = 0.56;
            let idx = 0;
            while (t < activeEnd - 0.12) {
              heartbeat(t, 68, Math.min(0.24, 0.14 + idx * 0.025));
              t += interval;
              interval = Math.max(0.32, interval * 0.83);
              idx += 1;
            }
            let tickT = 0.08;
            let tickGap = 0.22;
            let ti = 0;
            while (tickT < activeEnd - 0.04) {
              tone(260 + ti * 22, tickT, 0.055, 'triangle', Math.min(0.1, 0.04 + ti * 0.008), true);
              tickT += tickGap;
              tickGap = Math.max(0.08, tickGap * 0.86);
              ti += 1;
            }
            tensionRiser(activeEnd * 0.35, activeEnd, 220, 360, 0.045, 'sine');
          } else if (tier === 2) {
            // Deeper sub-bass heartbeat + rising pitch ticks + tension swell
            let t = 0;
            let interval = 0.62;
            let idx = 0;
            while (t < activeEnd - 0.14) {
              heartbeat(t, 62, Math.min(0.28, 0.17 + idx * 0.028));
              t += interval;
              interval = Math.max(0.29, interval * 0.8);
              idx += 1;
            }
            let tickT = 0.06;
            let tickGap = 0.21;
            let ti = 0;
            while (tickT < activeEnd - 0.04) {
              tone(290 + ti * 28, tickT, 0.05, 'triangle', Math.min(0.11, 0.045 + ti * 0.008), true);
              tickT += tickGap;
              tickGap = Math.max(0.065, tickGap * 0.85);
              ti += 1;
            }
            tensionRiser(0.12, activeEnd, 170, 390, 0.07, 'sine');
            tensionRiser(activeEnd * 0.4, activeEnd, 240, 480, 0.032, 'triangle');
          } else {
            // Tier 3 / Match Point: heavy pulse -> brief tease dip at ~40% -> frantic heartbeats + harmonic riser -> total silence!
            const teaseStart = activeEnd * 0.36;
            const rushStart = activeEnd * 0.49;

            heartbeat(0, 58, 0.22);
            if (teaseStart > 0.56) {
              heartbeat(0.56, 58, 0.24);
            }
            // Brief tease knock during pull-back pause
            tone(185, teaseStart + 0.06, 0.08, 'triangle', 0.08, true);

            let t = rushStart;
            let interval = 0.42;
            let idx = 0;
            while (t < activeEnd - 0.14) {
              heartbeat(t, 58 + idx * 2, Math.min(0.32, 0.21 + idx * 0.022));
              t += interval;
              interval = Math.max(0.24, interval * 0.82);
              idx += 1;
            }

            let tickT = rushStart;
            let tickGap = 0.15;
            let ti = 0;
            while (tickT < activeEnd - 0.03) {
              tone(330 + ti * 34, tickT, 0.045, 'triangle', Math.min(0.12, 0.05 + ti * 0.007), true);
              tickT += tickGap;
              tickGap = Math.max(0.052, tickGap * 0.84);
              ti += 1;
            }

            tensionRiser(rushStart - 0.05, activeEnd, 180, 560, 0.078, 'sine');
            tensionRiser(rushStart + 0.1, activeEnd, 360, 1120, 0.038, 'triangle');
          }
          break;
        }
        case 'card_correct': {
          // Escalating bright fanfare chime synced to authoritative streakCount!
          const step = Math.min(
            meta?.streakCount && meta.streakCount > 0 ? meta.streakCount - 1 : streakStepRef.current,
            7
          );
          streakStepRef.current = step + 1;
          const semitoneRatio = Math.pow(2, step / 12);
          const root = 523.25 * semitoneRatio;
          tone(root, 0, 0.15, 'triangle', 0.17);
          tone(root * 1.25, 0.055, 0.22, 'sine', 0.16);
          tone(root * 1.5, 0.11, 0.36, 'sine', 0.16);
          if (step >= 2) {
            // Rich sparkle chord on 3+ streak!
            tone(root * 2, 0.16, 0.48, 'triangle', 0.14);
            tone(root * 2.5, 0.22, 0.52, 'sine', 0.09);
          }
          break;
        }
        case 'card_wrong':
          // Big dramatic gong/crash impact!
          tone(130.81, 0, 0.35, 'sawtooth', 0.14);
          tone(261.63, 0, 0.22, 'sawtooth', 0.11);
          tone(196, 0.11, 0.42, 'triangle', 0.19);
          tone(146.83, 0.24, 0.55, 'sine', 0.16);
          break;
        case 'challenger_perfect':
          // Grand victorious brass + sparkling bell arpeggio for PERFECT SWEEP!
          tone(523.25, 0, 0.2, 'triangle', 0.17);
          tone(659.25, 0.08, 0.22, 'triangle', 0.17);
          tone(783.99, 0.16, 0.26, 'triangle', 0.18);
          tone(1046.5, 0.25, 0.55, 'sine', 0.19);
          tone(1318.5, 0.34, 0.72, 'sine', 0.17);
          tone(1567.98, 0.44, 0.95, 'triangle', 0.16);
          tone(2093.0, 0.54, 1.05, 'sine', 0.12);
          break;
        case 'score_up':
          tone(659.25, 0, 0.12, 'triangle', 0.13);
          tone(880, 0.06, 0.18, 'sine', 0.14);
          tone(1174.66, 0.12, 0.28, 'sine', 0.13);
          break;
        case 'reveal_remaining':
          if (meta?.remainingStepIndex) {
            const semitoneRatio = Math.pow(2, Math.min(meta.remainingStepIndex - 1, 7) / 12);
            const root = (meta.lastChoice === 'B' ? 440 : 392) * semitoneRatio;
            tone(root, 0, 0.12, meta.lastChoice === 'B' ? 'sine' : 'triangle', 0.13);
            tone(root * 1.25, 0.055, 0.18, 'triangle', 0.12);
            if (
              meta.remainingTension === 'decided' &&
              meta.remainingStepIndex < (meta.remainingTotalSteps ?? 0)
            ) {
              tone(146.83, 0.02, 0.16, 'sine', 0.08);
            }
          } else {
            tone(392, 0, 0.11, 'triangle', 0.12);
            tone(523.25, 0.06, 0.15, 'triangle', 0.12);
          }
          break;
        case 'scale_balanced':
          tone(523.25, 0, 0.18, 'triangle', 0.16);
          tone(659.25, 0.08, 0.22, 'triangle', 0.16);
          tone(783.99, 0.16, 0.28, 'sine', 0.16);
          tone(1046.5, 0.26, 0.75, 'triangle', 0.18);
          tone(1318.5, 0.34, 0.85, 'sine', 0.13);
          break;
        case 'scale_unbalanced':
          tone(293.66, 0, 0.2, 'triangle', 0.14);
          tone(246.94, 0.13, 0.34, 'triangle', 0.14);
          tone(196, 0.25, 0.44, 'sine', 0.11);
          break;
        case 'overweight_crash':
          tone(185, 0, 0.18, 'sawtooth', 0.13);
          tone(130.81, 0.12, 0.32, 'sawtooth', 0.14);
          tone(92.5, 0.26, 0.55, 'triangle', 0.2);
          break;
        case 'game_over':
          tone(392, 0, 0.25, 'triangle', 0.15);
          tone(523.25, 0.1, 0.3, 'triangle', 0.15);
          tone(659.25, 0.2, 0.4, 'sine', 0.16);
          tone(783.99, 0.32, 0.55, 'sine', 0.15);
          tone(1046.5, 0.44, 0.95, 'triangle', 0.17);
          break;
      }
    },
    [enabled, ensureContext, stopSuspenseAudio]
  );

  return { enabled, setEnabled, play };
}
