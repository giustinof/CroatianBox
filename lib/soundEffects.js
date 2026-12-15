// Zero-dependency Web Audio API Synthesizer for gamified tactile feedback

let audioCtx = null;
let muted = false;

export function setSoundMuted(isMuted) {
  muted = Boolean(isMuted);
}

function getCtx() {
  if (typeof window === 'undefined' || muted) return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, startOffset, duration, type = 'sine', gainPeak = 0.14) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playPopSound() {
  playTone(540, 0, 0.06, 'sine', 0.1);
}

export function playCorrectSound() {
  // Bright Duolingo-style ascending two-note major chime (E5 -> B5)
  playTone(659.25, 0, 0.11, 'triangle', 0.16);
  playTone(987.77, 0.09, 0.22, 'triangle', 0.18);
}

export function playErrorSound() {
  // Soft low wood-thud descending (Eb3 -> C3)
  playTone(155.56, 0, 0.12, 'sawtooth', 0.09);
  playTone(130.81, 0.1, 0.18, 'sawtooth', 0.09);
}

export function playStreakFanfare() {
  // Adriatic Gold Victory Arpeggio (C5 -> E5 -> G5 -> C6)
  playTone(523.25, 0, 0.11, 'triangle', 0.15);
  playTone(659.25, 0.09, 0.11, 'triangle', 0.16);
  playTone(783.99, 0.18, 0.12, 'triangle', 0.17);
  playTone(1046.5, 0.27, 0.34, 'triangle', 0.2);
}

export function playWalkPromptChime() {
  // Gentle meditative bell before 3.5s speaking pause in Audio Walk mode
  playTone(740, 0, 0.18, 'sine', 0.11);
}
