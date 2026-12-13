let audioCtx: AudioContext | null = null;
let soundEnabled = true;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || !soundEnabled) return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

function playTone(freq: number, durationSec: number, type: OscillatorType = 'sine', startOffset = 0, gainVal = 0.08): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);

  gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(gainVal, ctx.currentTime + startOffset + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + durationSec + 0.02);
}

export function playSuccessChime(): void {
  playTone(523.25, 0.14, 'triangle', 0, 0.09);
  playTone(659.25, 0.14, 'triangle', 0.09, 0.09);
  playTone(783.99, 0.22, 'triangle', 0.18, 0.1);
}

export function playGentleTryAgain(): void {
  playTone(320, 0.14, 'sine', 0, 0.06);
  playTone(280, 0.18, 'sine', 0.1, 0.05);
}

export function playErrorTone(): void {
  playGentleTryAgain();
}

export function playStarCollect(): void {
  playTone(880, 0.1, 'sine', 0, 0.08);
  playTone(1046.5, 0.18, 'triangle', 0.08, 0.09);
}

export function playQuestFanfare(): void {
  playTone(523.25, 0.12, 'triangle', 0, 0.09);
  playTone(659.25, 0.12, 'triangle', 0.1, 0.09);
  playTone(783.99, 0.12, 'triangle', 0.2, 0.09);
  playTone(1046.5, 0.35, 'triangle', 0.3, 0.11);
}

export function speakText(text: string): void {
  if (!soundEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.88;
    utterance.pitch = 1.08;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Gracefully ignore speech synthesis errors in unsupported browsers
  }
}
