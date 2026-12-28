// Handpan voice, synthesised so the app needs no downloads and works offline.
// A real tone field rings at its fundamental, octave and twelfth.
import { NOTES, freq } from './tunes.js';

let ctx, master, wet;
const buffers = {};

function renderNote(note, rate) {
  const f = freq(note);
  const ding = note === 'D';
  const secs = ding ? 5 : 4;
  const len = Math.floor(secs * rate);
  const out = new Float32Array(len);
  const k = Math.sqrt(220 / f);
  const partials = [
    // ratio, level, decay time constant
    [1, 1, 1.25 * k], [1.0025, 0.28, 1.5 * k],
    [2, 0.42, 0.85 * k], [2.004, 0.12, 0.9 * k],
    [3, 0.2, 0.5 * k], [4.02, 0.05, 0.22], [5.4, 0.035, 0.1],
  ];
  for (const [ratio, level, tau] of partials) {
    const w = 2 * Math.PI * f * ratio / rate;
    for (let i = 0; i < len; i++) out[i] += level * Math.exp(-i / (tau * rate)) * Math.sin(w * i);
  }
  // Fingertip: a tiny soft thud
  let lp = 0;
  for (let i = 0; i < rate * 0.05; i++) {
    lp += 0.18 * ((Math.random() * 2 - 1) - lp);
    out[i] += lp * 0.5 * Math.exp(-i / (0.008 * rate));
  }
  const attack = 0.004 * rate, fade = 0.3 * rate;
  for (let i = 0; i < len; i++) {
    out[i] *= 0.3 * Math.min(1, i / attack) * Math.min(1, (len - i) / fade);
  }
  return out;
}

export function audioContext() {
  if (ctx) return ctx;
  setSession('playback');
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 3;
  comp.connect(ctx.destination);
  master = ctx.createGain(); master.gain.value = 0.9; master.connect(comp);

  const len = ctx.sampleRate * 2.4;
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const x = i / len;
      lp += (0.35 - 0.28 * x) * ((Math.random() * 2 - 1) - lp);
      d[i] = lp * (1 - x) ** 3;
    }
  }
  const conv = ctx.createConvolver(); conv.buffer = ir;
  wet = ctx.createGain(); wet.gain.value = 0.35;
  wet.connect(conv); conv.connect(comp);

  for (const n of NOTES) {
    const data = renderNote(n, ctx.sampleRate);
    const b = ctx.createBuffer(1, data.length, ctx.sampleRate);
    b.copyToChannel(data, 0);
    buffers[n] = b;
  }
  return ctx;
}

// On iPhone this keeps sound on even when the ring/silent switch is off.
export function setSession(type) {
  try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* unsupported */ }
}

/** Must be called from a tap: browsers keep audio locked until then. */
export async function unlock() {
  const c = audioContext();
  if (c.state !== 'running') {
    // resume() can stay pending on some phones, so never wait on it forever.
    await Promise.race([c.resume().catch(() => {}), new Promise(r => setTimeout(r, 800))]);
  }
  return c;
}

export function playNote(note, when = 0, level = 1) {
  const c = audioContext();
  const src = c.createBufferSource(); src.buffer = buffers[note];
  const g = c.createGain(); g.gain.value = level;
  src.connect(g); g.connect(master); g.connect(wet);
  src.start(Math.max(when, c.currentTime));
  return () => {
    g.gain.cancelScheduledValues(c.currentTime);
    g.gain.setTargetAtTime(0, c.currentTime, 0.08);
    src.stop(c.currentTime + 0.5);
  };
}

export function tick(when = 0, strong = false) {
  const c = audioContext();
  const o = c.createOscillator(), g = c.createGain();
  const t = Math.max(when, c.currentTime);
  o.frequency.value = strong ? 1050 : 820;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(strong ? 0.12 : 0.07, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + 0.1);
}

export function speak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-GB'; u.rate = 1.1; u.volume = 0.9;
  speechSynthesis.speak(u);
}
export const hush = () => window.speechSynthesis?.cancel();
