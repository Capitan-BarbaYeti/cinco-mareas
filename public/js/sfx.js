// Efectos de sonido sintetizados en el navegador (sin archivos): golpes,
// cañonazos, muertes, cartas, victoria y derrota. Volumen propio en el perfil.
import { music } from './music.js';

let ctx = null, master = null;
const load = (k, d) => { try { const x = localStorage.getItem(k); return x === null ? d : Number(x); } catch { return d; } };
export const sfx = {
  get volume() { return load('cm_sfx', 0.6); },
  set volume(v) { try { localStorage.setItem('cm_sfx', String(v)); } catch {} if (master) master.gain.value = v * 0.5; },
};

function ac() {
  if (music.muted || sfx.volume <= 0) return null;
  try {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = sfx.volume * 0.5; master.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch { return null; }
}
let noiseBuf = null;
function noise(c) {
  if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(); s.buffer = noiseBuf; return s;
}
function env(c, g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(c, { type = 'sine', f0, f1, t = 0, a = 0.005, d = 0.2, peak = 0.5 }) {
  const o = c.createOscillator(), g = c.createGain(), now = c.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f0, now); if (f1) o.frequency.exponentialRampToValueAtTime(f1, now + a + d);
  env(c, g, now, a, d, peak); o.connect(g).connect(master); o.start(now); o.stop(now + a + d + 0.05);
}
function burst(c, { t = 0, d = 0.15, peak = 0.5, lp = 2000, hp = 0 }) {
  const s = noise(c), g = c.createGain(), f = c.createBiquadFilter(), now = c.currentTime + t;
  f.type = 'lowpass'; f.frequency.value = lp;
  let node = s.connect(f);
  if (hp) { const h2 = c.createBiquadFilter(); h2.type = 'highpass'; h2.frequency.value = hp; node = node.connect(h2); }
  env(c, g, now, 0.003, d, peak); node.connect(g).connect(master); s.start(now); s.stop(now + d + 0.05);
}

let last = 0;
const play = fn => { const c = ac(); if (!c) return; const n = performance.now(); if (n - last < 25) return; last = n; fn(c); };

export const SFX = {
  card: () => play(c => { burst(c, { d: 0.06, peak: 0.25, lp: 5000, hp: 1500 }); tone(c, { type: 'triangle', f0: 520, f1: 760, d: 0.08, peak: 0.12 }); }),
  confirm: () => play(c => { tone(c, { type: 'triangle', f0: 440, d: 0.1, peak: 0.2 }); tone(c, { type: 'triangle', f0: 660, t: 0.09, d: 0.14, peak: 0.2 }); }),
  reveal: () => play(c => { burst(c, { d: 0.35, peak: 0.25, lp: 1500 }); tone(c, { type: 'sawtooth', f0: 220, f1: 330, d: 0.3, peak: 0.08 }); }),
  slash: dmg => play(c => { burst(c, { d: 0.09 + Math.min(dmg, 6) * 0.01, peak: 0.45, lp: 6000, hp: 900 }); tone(c, { type: 'square', f0: 300, f1: 120, d: 0.08, peak: 0.08 }); }),
  cannon: () => play(c => { burst(c, { d: 0.5, peak: 0.9, lp: 500 }); tone(c, { f0: 90, f1: 35, d: 0.45, peak: 0.7 }); }),
  heroHit: () => play(c => { tone(c, { f0: 140, f1: 60, d: 0.3, peak: 0.6 }); burst(c, { d: 0.2, peak: 0.4, lp: 900 }); }),
  death: () => play(c => { tone(c, { type: 'sawtooth', f0: 330, f1: 70, d: 0.45, peak: 0.15 }); burst(c, { t: 0.05, d: 0.25, peak: 0.25, lp: 1200 }); }),
  heal: () => play(c => { tone(c, { f0: 660, f1: 990, d: 0.25, peak: 0.15 }); tone(c, { f0: 880, f1: 1320, t: 0.08, d: 0.25, peak: 0.1 }); }),
  buff: () => play(c => { tone(c, { type: 'triangle', f0: 392, f1: 523, d: 0.18, peak: 0.15 }); }),
  win: () => play(c => { [523, 659, 784, 1047].forEach((f, i) => tone(c, { type: 'triangle', f0: f, t: i * 0.13, d: 0.35, peak: 0.25 })); }),
  lose: () => play(c => { [392, 330, 262, 196].forEach((f, i) => tone(c, { type: 'triangle', f0: f, t: i * 0.18, d: 0.4, peak: 0.2 })); }),
  coins: () => play(c => { [1320, 1760, 1568, 2093].forEach((f, i) => tone(c, { type: 'square', f0: f, t: i * 0.06, d: 0.1, peak: 0.06 })); }),
};
