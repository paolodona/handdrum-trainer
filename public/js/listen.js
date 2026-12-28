// Hears the real pan through the microphone so the app can wait for her, with
// both hands staying on the instrument. Nothing is recorded or sent anywhere.
//
// It only ever asks "did the note we are waiting for just ring?", which is far
// more forgiving than transcribing everything that is played.
import { NOTES, freq } from './tunes.js';
import { audioContext, setSession } from './audio.js';

const POLL = 25, HISTORY = 18, SETTLE = 260;

export class Listener {
  constructor(onHeard) { this.onHeard = onHeard; this.active = false; }

  async start() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
    setSession('play-and-record');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (e) { setSession('playback'); throw e; }
    const ctx = audioContext();
    if (ctx.state !== 'running') await ctx.resume();
    this.src = ctx.createMediaStreamSource(this.stream);
    this.tone = ctx.createAnalyser();
    this.tone.fftSize = 8192; this.tone.smoothingTimeConstant = 0;
    this.src.connect(this.tone);
    // The click of a fingertip lives higher up than the ringing notes.
    this.hp = ctx.createBiquadFilter(); this.hp.type = 'highpass'; this.hp.frequency.value = 1500;
    this.click = ctx.createAnalyser(); this.click.fftSize = 1024;
    this.src.connect(this.hp); this.hp.connect(this.click);
    this.bins = new Float32Array(this.tone.frequencyBinCount);
    this.wave = new Float32Array(1024);
    this.hz = ctx.sampleRate / 8192;
    this.active = true;
    this.reset();
    this.timer = setInterval(() => this.poll(), POLL);
  }

  stop() {
    if (!this.active) return;
    this.active = false;
    clearInterval(this.timer);
    this.src.disconnect(); this.hp.disconnect();
    this.stream.getTracks().forEach(t => t.stop());
    setSession('playback');
  }

  /** Forget what is ringing now and wait for a fresh strike. */
  reset(ms = SETTLE) {
    this.quietUntil = performance.now() + ms;
    this.past = []; this.clicks = []; this.onsetAt = 0;
  }

  poll() {
    const now = performance.now();
    if (now < this.quietUntil) return;
    this.tone.getFloatFrequencyData(this.bins);
    this.click.getFloatTimeDomainData(this.wave);

    let sum = 0;
    for (const v of this.wave) sum += v * v;
    const rms = Math.sqrt(sum / this.wave.length);
    const usual = this.clicks.length ? this.clicks.slice().sort((a, b) => a - b)[this.clicks.length >> 1] : rms;
    if (rms > 0.0015 && rms > usual * 3) this.onsetAt = now;
    this.clicks.push(rms); if (this.clicks.length > HISTORY) this.clicks.shift();

    const level = {};
    for (const n of NOTES) {
      const mid = freq(n) / this.hz;
      let m = -160;
      for (let b = Math.floor(mid - 1); b <= Math.ceil(mid + 1); b++) m = Math.max(m, this.bins[b]);
      level[n] = m;
    }
    if (this.past.length >= 3) {
      const onset = now - this.onsetAt < 220;
      const heard = NOTES.filter((n, i) => {
        const base = Math.min(...this.past.map(p => p[n]));
        const rise = level[n] - base;
        const neighbours = [NOTES[i - 1], NOTES[i + 1]].filter(Boolean).map(x => level[x]);
        const clear = level[n] >= Math.max(...neighbours) - 3;
        return clear && level[n] > -72 && (rise > 10 || (onset && rise > 2.5));
      });
      if (heard.length) this.onHeard(heard);
    }
    this.past.push(level); if (this.past.length > HISTORY) this.past.shift();
  }
}
