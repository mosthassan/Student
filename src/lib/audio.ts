import type { GradeLevel } from '../types';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakGain = 0.14,
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playTapSound(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 520, 0, 0.06, 'triangle', 0.05);
}

export function playCorrectSound(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  // Bright uplifting marimba chime (C5 -> E5 -> G5)
  playTone(ctx, 523.25, 0, 0.16, 'triangle', 0.14);
  playTone(ctx, 659.25, 0.08, 0.18, 'triangle', 0.14);
  playTone(ctx, 783.99, 0.16, 0.28, 'sine', 0.15);
}

export function playGentleWrongSound(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  // Soft encouraging woody nudge (never harsh buzzer)
  playTone(ctx, 330, 0, 0.14, 'sine', 0.09);
  playTone(ctx, 293.66, 0.1, 0.2, 'sine', 0.08);
}

export function playStageCompleteSound(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  // Joyful celebratory fanfare arpeggio
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(ctx, n, idx * 0.09, idx === notes.length - 1 ? 0.5 : 0.22, 'triangle', 0.15);
  });
}

export function playRewardSound(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 880, 0, 0.14, 'sine', 0.12);
  playTone(ctx, 1174.66, 0.09, 0.3, 'triangle', 0.14);
}

export function playSparkleSound(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  // Magical fairy harp glissando loved by kids
  const sparkleNotes = [659.25, 783.99, 987.77, 1318.51, 1567.98];
  sparkleNotes.forEach((freq, i) => {
    playTone(ctx, freq, i * 0.055, 0.24, 'sine', 0.11);
  });
}

// Arabic Text-to-Speech (Web Speech API)
export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech errors
  }
}

export function speakArabic(
  text: string,
  grade: GradeLevel,
  callbacks?: { onStart?: () => void; onEnd?: () => void },
): void {
  if (!isSpeechSupported() || !text.trim()) {
    callbacks?.onEnd?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const cleaned = text.replace(/___/g, ' فراغ ');
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = 'ar-SA';
    utterance.rate = grade <= 3 ? 0.88 : 0.98;
    utterance.pitch = grade <= 3 ? 1.06 : 1.0;

    const voices = window.speechSynthesis.getVoices();
    const arabicVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('ar-sa')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ar-eg')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
    if (arabicVoice) {
      utterance.voice = arabicVoice;
    }

    utterance.onstart = () => callbacks?.onStart?.();
    utterance.onend = () => callbacks?.onEnd?.();
    utterance.onerror = () => callbacks?.onEnd?.();

    window.speechSynthesis.speak(utterance);
  } catch {
    callbacks?.onEnd?.();
  }
}
