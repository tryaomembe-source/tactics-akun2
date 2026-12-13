// audio.js — procedural WebAudio effects, no files, no network.
// Short synthesized voices: a click for orders, a thock for steel, a
// whoosh for arrows and fire, a chime for mending, a low bell for defeat.

let ctx = null;
let enabled = true;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setSound(on) { enabled = on; }
export function soundOn() { return enabled; }

function tone(freq, dur, type, gain, slideTo) {
  if (!enabled || !ensureContext()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, gain, filterFreq) {
  if (!enabled || !ensureContext()) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.08, 880); },
  move() { noise(0.12, 0.05, 500); },
  sword() { noise(0.14, 0.16, 2400); tone(190, 0.12, 'square', 0.05, 90); },
  arrow() { noise(0.22, 0.1, 3200); },
  fire() { noise(0.4, 0.2, 700); tone(120, 0.35, 'sawtooth', 0.06, 45); },
  heal() { tone(523, 0.25, 'sine', 0.09); setTimeout(() => tone(784, 0.35, 'sine', 0.09), 110); },
  hurt() { tone(220, 0.16, 'square', 0.07, 130); },
  miss() { noise(0.16, 0.07, 1800); },
  death() { tone(320, 0.5, 'triangle', 0.1, 60); },
  turn() { tone(440, 0.14, 'triangle', 0.08); setTimeout(() => tone(587, 0.2, 'triangle', 0.08), 120); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.1), i * 150)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.45, 'sine', 0.1), i * 190)); },
};
