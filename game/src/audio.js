// Tiny garden sounds, synthesized with WebAudio: a soft pop as each letter is
// picked, a little arpeggio when a word blooms, a low thud for a word that is
// not in the dictionary. No audio files, nothing to download.

let ctx = null;
let enabled = true;

export function setSound(on) { enabled = on; }

function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (!enabled) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + when;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

export function popSound(step) { tone(420 + step * 55, 0.09, 'sine', 0.16); }
export function unpopSound() { tone(320, 0.07, 'sine', 0.1); }
export function bloomSound(golden, chain) {
  const base = golden ? 660 : 523;
  [0, 4, 7, 12].forEach((s, i) => tone(base * Math.pow(2, s / 12), 0.22, 'triangle', 0.15, i * 0.055));
  if (chain) tone(base * 2, 0.3, 'triangle', 0.13, 0.24);
}
export function thudSound() { tone(150, 0.16, 'sine', 0.18, 0, 90); }
export function winSound() {
  [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.3, 'triangle', 0.14, i * 0.11));
}
export function beeSound() { tone(880, 0.5, 'sawtooth', 0.03, 0, 660); }
