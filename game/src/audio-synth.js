// Tiny WebAudio synth: every sound is an oscillator, so the game ships no
// audio files. A soft step tick, a dull wall bump, a bright key chime, a
// moth flutter and a small finish arpeggio give the run its feel.

let context = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (typeof window === "undefined") return null;
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === "suspended") context.resume();
  return context;
}

function tone(freq, seconds, type, gain, slideTo = null, delay = 0) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const startAt = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, startAt + seconds);
  amp.gain.setValueAtTime(gain, startAt);
  amp.gain.exponentialRampToValueAtTime(0.0001, startAt + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + seconds + 0.02);
}

export const sfx = {
  step() { tone(196 + Math.random() * 36, 0.06, "triangle", 0.045, 150); },
  bump() { tone(90, 0.12, "square", 0.06, 60); },
  key() { tone(880, 0.14, "sine", 0.09); tone(1320, 0.2, "sine", 0.08, null, 0.09); },
  gate() { tone(140, 0.35, "sawtooth", 0.05, 320); },
  flask() { tone(520, 0.16, "sine", 0.08, 780); },
  torch() { tone(392, 0.2, "triangle", 0.09); tone(587, 0.26, "triangle", 0.09, null, 0.1); },
  moth() { tone(700, 0.25, "square", 0.04, 300); },
  hint() { tone(1046, 0.18, "sine", 0.06, 1568); },
  finish() {
    [523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.32, "triangle", 0.1, null, i * 0.12));
  },
};
