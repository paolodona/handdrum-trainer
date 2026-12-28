// Hears the real pan through the microphone so the app can wait for her, with
// both hands staying on the instrument. Nothing is recorded or sent anywhere.
//
// It only ever asks "did the note we are waiting for just ring?", which is far
// more forgiving than transcribing everything that is played.
import { NOTES, freq } from './tunes.js';
import { audioContext, setSession } from './audio.js';

const POLL = 25, HISTORY = 18, SETTLE = 260, HOLD = 7;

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
    this.past = []; this.clicks = []; this.held = {}; this.onsetAt = 0;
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

    const level = {}, pure = {};
    for (const n of NOTES) {
      const mid = freq(n) / this.hz, lo = Math.floor(mid), hi = Math.ceil(mid);
      level[n] = Math.max(this.bins[lo], this.bins[hi]);
      // A pan note is a clean spike. A voice glides, which smears its peaks.
      // It also carries energy an octave below, where the pan has none (pads 4
      // and 8 sit an octave above the ding and pad 1, so they skip that check).
      const under = n === '4' || n === '8' ? -160 : this.bins[Math.round(mid / 2)];
      pure[n] = under > level[n] - 12 ? 0 : level[n] - Math.min(this.bins[lo - 4], this.bins[hi + 4]);
    }
    if (this.past.length >= 3) {
      const loudest = Math.max(...Object.values(level));
      const onset = now - this.onsetAt < 260;
      const heard = NOTES.filter((n, i) => {
        const rise = level[n] - Math.min(...this.past.map(p => p[n]));
        const beside = [NOTES[i - 1], NOTES[i + 1]].filter(Boolean).map(x => level[x]);
        // Other pads hum in sympathy, well below the one that was struck
        const ok = level[n] > -72 && level[n] > loudest - 13 && pure[n] > 16 && level[n] >= Math.max(...beside) - 3 && (rise > 10 || (onset && rise > 2.5));
        // It must also hold steady, which speech and bumps do not
        this.held[n] = ok ? (this.held[n] ?? 0) + 1 : 0;
        return this.held[n] >= HOLD;
      });
      if (heard.length) this.onHeard(heard);
    }
    this.past.push(level); if (this.past.length > HISTORY) this.past.shift();
  }
}
