// audio.js — procedural WebAudio sound, zero audio files.
// A tiny synth: UI blips, paper-flutter moves, stamp thuds, kite-string
// plucks, lightning zaps, healing chimes and a breezy pentatonic music
// loop. Starts on first user gesture (browser autoplay rules); M mutes.

let ctx = null;
let muted = false;
let musicTimer = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  if (ctx) startMusic();
}
export const toggleMute = () => { muted = !muted; return muted; };
export const isMuted = () => muted;

function tone(freq, dur = 0.15, type = 'sine', vol = 0.12, slide = 0, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur = 0.2, vol = 0.1, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const gain = ctx.createGain(); gain.gain.value = vol;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 900;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  select: () => tone(880, 0.07, 'triangle', 0.06),
  move:   () => { noise(0.18, 0.05); tone(520, 0.12, 'sine', 0.04, 240); },
  hit:    () => { noise(0.12, 0.14); tone(160, 0.16, 'square', 0.08, -80); },
  crit:   () => { tone(1200, 0.2, 'sawtooth', 0.08, -700); noise(0.2, 0.12); },
  miss:   () => tone(700, 0.14, 'sine', 0.05, -350),
  heal:   () => { tone(660, 0.18, 'sine', 0.08); tone(990, 0.24, 'sine', 0.08, 0, 0.1); },
  zap:    () => { tone(1800, 0.22, 'sawtooth', 0.07, -1500); noise(0.18, 0.08); },
  stamp:  () => { tone(90, 0.25, 'sine', 0.2, -40); noise(0.1, 0.1); },
  level:  () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, 'triangle', 0.09, 0, i * 0.09)),
  win:    () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, 0, i * 0.13)),
  lose:   () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'sine', 0.1, 0, i * 0.18)),
  turn:   () => tone(1046, 0.09, 'triangle', 0.05),
};

// Gentle pentatonic breeze: soft plucks over a slow pad, looped sparsely.
function startMusic() {
  const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
  let step = 0;
  const tick = () => {
    if (!muted && ctx) {
      if (step % 8 === 0) tone(261.63, 3.2, 'sine', 0.025);
      if (step % 8 === 4) tone(196.0, 3.2, 'sine', 0.022);
      if (Math.random() < 0.75) {
        const f = scale[Math.floor(Math.random() * scale.length)];
        tone(f, 0.9, 'triangle', 0.035);
      }
    }
    step++;
    musicTimer = setTimeout(tick, 620);
  };
  tick();
}
export const stopMusic = () => { if (musicTimer) clearTimeout(musicTimer); };
