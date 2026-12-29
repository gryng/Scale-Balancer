import { useCallback, useEffect, useRef, useState } from 'react';
import { SoundCue } from '../../../shared/types';

export function useSound(defaultEnabled: boolean) {
  const [enabled, setEnabled] = useState(defaultEnabled);
  const ctxRef = useRef<AudioContext | null>(null);
  const streakStepRef = useRef<number>(0);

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
    return () => window.removeEventListener('pointerdown', unlock);
  }, [ensureContext]);

  const play = useCallback(
    (cue: SoundCue) => {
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
        gainPeak = 0.14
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
          tone(520, 0, 0.06, 'sine', 0.09);
          break;
        case 'reveal_drumroll': {
          // Crisp ~1s accelerating tabletop drumroll buildup!
          const step = Math.min(streakStepRef.current, 6);
          const beats = [0, 0.19, 0.36, 0.51, 0.64, 0.75, 0.84, 0.91];
          beats.forEach((offset, idx) => {
            const base = 115 + idx * 14 + step * 10;
            const gain = 0.09 + idx * 0.013;
            tone(base, offset, 0.09, 'triangle', gain);
            tone(base * 1.5, offset + 0.01, 0.06, 'sine', gain * 0.45);
          });
          break;
        }
        case 'card_correct': {
          // Escalating bright fanfare chime as streak climbs!
          const step = Math.min(streakStepRef.current, 7);
          streakStepRef.current += 1;
          const semitoneRatio = Math.pow(2, step / 12);
          const root = 523.25 * semitoneRatio;
          tone(root, 0, 0.14, 'triangle', 0.16);
          tone(root * 1.25, 0.06, 0.2, 'sine', 0.16);
          tone(root * 1.5, 0.12, 0.34, 'sine', 0.15);
          if (step >= 2) {
            // Extra sparkle octave on 3+ streak!
            tone(root * 2, 0.18, 0.42, 'triangle', 0.13);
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
          tone(392, 0, 0.11, 'triangle', 0.12);
          tone(523.25, 0.06, 0.15, 'triangle', 0.12);
          break;
        case 'scale_balanced':
          // Celebratory board-game chime fanfare for 50/50!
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
          // Dramatic comical scale-tipping crash for 6:0 / 0:6 overweight penalty!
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
    [enabled, ensureContext]
  );

  return { enabled, setEnabled, play };
}
