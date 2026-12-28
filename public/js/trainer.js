// The practice screen.
import { buildSequence, buildPlan, thumb, TUNES } from './tunes.js';
import { Pan } from './pan.js';
import { playNote, tick, audioContext, unlock, speak, hush } from './audio.js';
import { Listener } from './listen.js';
import { Rail } from './rail.js';
import { store, save } from './store.js';

const $ = id => document.getElementById(id);
const MODES = { loop: 'Play', memory: 'From memory' };
const HINT_AFTER = 4000;
// Seconds: how far off the beat still counts, and how long the microphone takes to report
const WINDOW = 0.35, LAG = 0.45;
const word = e => e.L && e.R ? 'Together' : e.L ? 'Left' : 'Right';
const stroke = n => `${thumb(n) ? 'thumb' : 'finger'} on ${n === 'D' ? 'ding' : n}`;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export class Trainer {
  constructor() {
    this.listener = new Listener((notes, at) => this.heard(notes, at));
    this.rail = new Rail($('path'), $('rows'));
    this.run = 0; this.hits = {};
  }

  open(tune) {
    this.tune = tune;
    this.plan = buildPlan();
    save({ last: tune.id });
    this.pan?.destroy();
    this.pan = new Pan($('panbox'), store);
    this.pan.onTap = n => this.tapPad(n);
    $('tname').textContent = tune.name;
    this.follow(Math.min(store.route[tune.id] ?? 0, this.plan.length - 1));
    this.keepAwake();
  }

  close() { this.stop(); clearTimeout(this.hint); clearTimeout(this.pending); this.listener.stop(); hush(); this.lock?.release?.().catch(() => {}); this.lock = null; this.tune = null; }

  async keepAwake() {
    try { this.lock = await navigator.wakeLock?.request('screen'); } catch { /* not allowed right now */ }
  }

  /** Go to a step of the guided route. */
  follow(i) {
    const p = this.plan[i];
    this.speed = p.speed ?? 60;
    this.set(p.mode, p.sel);
  }

  get timed() { return this.mode === 'loop'; }

  set(mode, sel) {
    this.stop(); hush();
    clearTimeout(this.pending); this.pending = 0; clearTimeout(this.hint);
    this.mode = mode; this.sel = sel; this.passes = 0; this.offer = null; this.peek = false; this.hits = {};
    this.seq = buildSequence(this.tune, sel, store.mirror);
    if (store.listen && !this.listener.active) this.listen(true);
    this.rail.load(this.seq); this.lap = 0; this.clearScore(); this.controls(); this.show(0);
    this.tip(this.tune.tip);
  }

  controls() {
    $('modes').innerHTML = Object.entries(MODES).map(([k, v]) => `<button data-mode="${k}" aria-pressed="${k === this.mode}">${v}</button>`).join('');
    const n = this.tune.phrases.length, s = this.sel;
    $('chips').innerHTML = (n > 1 ? this.tune.phrases.map((_, i) => `<button data-sel="${i}" aria-label="Piece ${i + 1}" aria-pressed="${s !== 'all' && i >= s[0] && i <= s[1]}">${i + 1}</button>`).join('') : '')
      + `<button data-sel="all" aria-pressed="${s === 'all'}">All</button>`;
    if (this.timed) {
      $('ctx').innerHTML = `<button class="step" data-speed="-5" aria-label="Slower">−</button><span>${this.speed}% speed</span><button class="step" data-speed="5" aria-label="Faster">+</button>`
        + (this.mode === 'loop' ? `<button class="step ear" data-act="mic" aria-pressed="${this.listener.active}" aria-label="Listen to my pan"><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg></button>` : '');
    } else {
      const on = this.listener.active;
      $('ctx').innerHTML = `<button class="mic" data-act="mic" aria-pressed="${on}">${on ? 'Listening to your pan' : 'Listen to my pan'}</button>`;
    }
    $('play').textContent = this.timed ? (this.run ? 'Stop' : 'Play') : 'Next stroke';
  }

  tip(text) { $('notebox').innerHTML = ''; if (text) { const d = document.createElement('div'); d.className = 'note'; d.textContent = text; $('notebox').append(d); setTimeout(() => d.remove(), 6000); } }

  suggest() {
    const id = this.tune.id, at = store.route[id] ?? 0, p = this.plan[at];
    if (!p || this.offer || p.mode !== this.mode || !same(p.sel, this.sel)) return;
    save({ route: { ...store.route, [id]: at + 1 } });
    const next = this.plan[at + 1];
    const b = document.createElement('button');
    b.className = 'note';
    if (next) {
      b.innerHTML = `<b>Lovely. Carry on</b>${next.mode === 'memory' ? 'from memory' : `loop at ${next.speed}%`}`;
      b.dataset.act = 'next';
    } else {
      save({ done: { ...store.done, [id]: true } });
      const nt = TUNES[TUNES.indexOf(this.tune) + 1];
      b.innerHTML = `<b>You can play ${this.tune.name}</b>${nt ? 'Next: ' + nt.name : 'That was the last one. Pick a favourite.'}`;
      b.dataset.act = nt ? 'nexttune' : 'home';
    }
    this.offer = b;
    $('notebox').replaceChildren(b);
  }

  show(i) {
    this.at = i;
    const ev = this.seq.events, e = ev[i], ahead = {};
    for (const h of ['L', 'R']) for (let k = 1; k <= ev.length; k++) {
      const x = ev[(i + k) % ev.length]; if (x[h]) { ahead[h] = x[h]; break; }
    }
    const hidden = this.mode === 'memory' && !this.peek;
    if (hidden) this.pan.rest(); else this.pan.focus(e, ahead);
    this.cue(hidden ? 'Your turn' : word(e), hidden ? '' : [e.L, e.R].filter(Boolean).map(stroke).join(', '), hidden || (e.L && e.R) ? '' : e.L ? 'L' : 'R');
    // While a loop plays the rail is moved every frame instead
    if (!(this.timed && this.run)) {
      const k = this.lap * ev.length + i;
      this.drawRail(this.rail.time(k), k, !this.timed);
    }
    clearTimeout(this.hint);
    if (hidden) this.hint = setTimeout(() => { this.peek = true; this.show(this.at); }, HINT_AFTER);
  }

  drawRail(pos, now, smooth = false) {
    this.rail.draw(pos, k => {
      const hidden = this.mode === 'memory' && (k > now || (k === now && !this.peek));
      return [k === now ? 'now' : k < now ? 'past' : '', hidden ? 'hide' : '', this.marks.get(k) ?? ''].join(' ');
    }, smooth);
  }

  // ---- The game: only when the microphone is on while playing -----------
  get scoring() { return this.mode === 'loop' && !!this.run && this.listener.active; }

  clearScore() {
    this.marks = new Map(); this.got = new Map(); this.due = 0;
    this.score = { hit: 0, miss: 0, streak: 0 };
    $('score').textContent = ''; $('call').textContent = '';
  }

  call(text, cls) {
    const c = $('call');
    c.textContent = text; c.className = 'call ' + cls;
    c.getAnimations().forEach(x => x.cancel());
    c.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1.15)', offset: .2 }, { opacity: 1, transform: 'scale(1)', offset: .7 }, { opacity: 0, transform: 'translateY(-18px)' }],
      { duration: 800, fill: 'forwards' });
  }

  mark(k, how) {
    const s = this.score;
    this.marks.set(k, how); s[how]++;
    s.streak = how === 'hit' ? s.streak + 1 : 0;
    this.call(how === 'miss' ? 'Missed' : s.streak >= 4 ? `${s.streak} in a row!` : 'Hit!', how);
    $('score').innerHTML = `<b class="hit">✓ ${s.hit}</b><b class="miss">✗ ${s.miss}</b>`;
  }

  /** A note was heard: find the nearest moment still waiting for it. */
  strike(note, at) {
    if (!this.scoring) return;
    const n = this.seq.events.length, beat = this.clock - (performance.now() - at) / 1000 * this.bps, win = WINDOW * this.bps;
    let best = null;
    for (let k = this.due; this.rail.time(k) <= beat + win; k++) {
      const e = this.seq.events[k % n], h = e.L === note ? 'L' : e.R === note ? 'R' : null;
      const off = Math.abs(this.rail.time(k) - beat);
      if (h && off <= win && !this.marks.has(k) && !this.got.get(k)?.has(h) && (!best || off < best.off)) best = { k, h, e, off };
    }
    if (!best) return;
    const got = this.got.get(best.k) ?? new Set();
    this.got.set(best.k, got.add(best.h));
    this.pan.ripple(note, best.h);
    if (['L', 'R'].every(h => !best.e[h] || got.has(h))) this.mark(best.k, 'hit');
  }

  judge() {
    const late = this.scoring ? (WINDOW + LAG) * this.bps : 0;
    while (this.rail.time(this.due) + late < this.clock) {
      if (this.scoring && !this.marks.has(this.due)) this.mark(this.due, 'miss');
      this.due++;
    }
  }

  cue(big, small = '', cls = '') {
    $('cue').className = 'cue ' + cls;
    $('cue').innerHTML = `${big}${small ? `<small>${small}</small>` : ''}`;
  }

  sayCue(e) {
    if (!store.voice) return;
    speak(word(e).toLowerCase());
    if (this.listener.active) this.listener.reset(900);
  }

  // ---- Timed modes ---------------------------------------------------------
  toggle() {
    if (!this.timed) return this.manualNext();
    if (this.run) { this.stop(); hush(); this.show(0); this.controls(); } else this.start();
  }

  get bps() { return this.tune.bpm / 60 * this.speed / 100; }

  async start() {
    const token = this.run = Math.random() + 1;
    await unlock();
    if (this.run !== token) return;
    if (!this.offer) this.tip('');
    if (!this.lock || this.lock.released) this.keepAwake();
    this.clearScore(); this.show(0); this.controls();
    if (this.mode === 'loop' && store.listen && !this.listener.active) this.listen(true);
    this.done = -1; this.queued = -1; this.beat = 0; this.passes = 0;
    // Count-in: three ticks, never more than a second apart
    const gap = Math.min(1, 1 / this.bps);
    const n = 3;
    this.leadIn = n * gap * this.bps; this.countGap = gap;
    this.clock = -this.leadIn; this.last = performance.now();
    { const t = audioContext().currentTime + .02; for (let i = 0; i < 3; i++) tick(t + i * gap, i === 0); }
    const loop = now => { if (this.run === token) { this.frame(now); requestAnimationFrame(loop); } };
    requestAnimationFrame(loop);
  }

  stop() { this.run = 0; this.pan?.closing(null); }

  frame(now) {
    // The phone can suspend sound mid-loop (a call, another app). Wait for it
    // rather than carry on in silence.
    const audio = audioContext();
    if (audio.state !== 'running') {
      this.last = now; this.silent ||= now;
      audio.resume().catch(() => {});
      if (now - this.silent > 1500) { this.stop(); this.show(0); this.controls(); this.tip('The sound stopped. Tap Play to start again.'); }
      return;
    }
    this.silent = 0;
    this.clock += Math.min(now - this.last, 250) / 1000 * this.bps; this.last = now;
    const { events, total } = this.seq, n = events.length;
    const time = k => Math.floor(k / n) * total + events[k % n].t;

    // Sound is queued slightly ahead on the audio clock so it never wobbles
    const soon = this.clock + 0.12 * this.bps;
    const at = beat => audioContext().currentTime + Math.max(0, (beat - this.clock) / this.bps);
    while (time(this.queued + 1) <= soon) {
      const e = events[++this.queued % n];
      // With the microphone on the app keeps quiet, so it only hears your pan
      if (store.notes && !this.listener.active) for (const h of ['L', 'R']) if (e[h]) playNote(e[h], at(time(this.queued)), .8);
    }
    while (this.beat <= soon) {
      if (store.pulse) tick(at(this.beat), this.beat % total === 0);
      this.beat++;
    }

    if (this.clock < 0) {
      const c = Math.min(3, Math.floor((this.clock + this.leadIn) / (this.countGap * this.bps)) + 1);
      if (c !== this.shownCount) { this.shownCount = c; this.cue(4 - c, 'get ready'); }
    } else if (this.shownCount) { this.shownCount = 0; this.show(this.at); }

    if (this.clock >= time(this.done + 1)) {
      const i = ++this.done % n, e = events[i];
      if (this.at !== i) this.show(i);
      this.pan.closing(null); this.pan.strike(e);
      if (i === n - 1) this.pass();
    }
    const next = this.done + 1, from = this.done < 0 ? -this.leadIn : time(this.done), gap = time(next) - from;
    if (this.at !== next % n && this.clock - from > Math.min(.3 * gap, .28 * this.bps)) {
      this.show(next % n);
      if (gap / this.bps >= .9 && !this.scoring) this.sayCue(events[next % n]);
    }
    if (this.at === next % n) this.pan.closing(Math.max(0, Math.min(1, 1 - (time(next) - this.clock) / Math.min(gap, 2))));
    this.judge();
    this.drawRail(this.clock, this.done + 1);
  }

  pass() {
    this.passes++;
    const whole = this.sel === 'all' && this.tune.phrases.length > 1;
    const need = { loop: whole ? 2 : 3, memory: 1 }[this.mode];
    if (this.passes >= need) this.suggest();
    if (this.mode === 'loop' && store.ramp && this.passes % 2 === 0 && this.speed < 100) this.setSpeed(5);
  }

  setSpeed(d) { this.speed = Math.max(20, Math.min(100, this.speed + d)); this.controls(); }

  // ---- Untimed modes: the app waits for her --------------------------------
  manualNext() {
    if (this.pending) return;
    const e = this.seq.events[this.at];
    if (!this.listener.active) for (const h of ['L', 'R']) if (e[h]) playNote(e[h], 0, .8);
    if (this.mode === 'memory' && !this.peek) { this.peek = true; this.show(this.at); }
    this.pan.strike(e); this.advance(220);
  }

  advance(wait) {
    clearTimeout(this.hint);
    this.listener.active && this.listener.reset(wait + 220);
    this.pending = setTimeout(() => {
      this.pending = 0; this.hits = {}; this.peek = false;
      const end = this.at === this.seq.events.length - 1;
      if (!this.offer) this.tip('');
      if (!end) this.show(this.at + 1);
      if (end) this.pass();
      if (end) { this.lap++; this.show(0); }
      this.sayCue(this.seq.events[this.at]);
    }, wait);
  }

  /** Returns true when the note belongs to the current moment. */
  hit(note, showIt) {
    const e = this.seq.events[this.at], now = performance.now();
    const hand = e.L === note ? 'L' : e.R === note ? 'R' : null;
    if (!hand || this.pending) return false;
    const fresh = !(now - this.hits[hand] < 300);
    this.hits[hand] = now;
    if (showIt || fresh) { this.pan.ripple(note, hand); if (this.peek) this.pan.tapHand(hand); }
    if (['L', 'R'].every(h => !e[h] || now - this.hits[h] < 1300)) this.advance(180);
    return true;
  }

  tapPad(note) {
    unlock().then(() => playNote(note));
    this.listener.active && this.listener.reset(500);
    if (this.timed) return this.pan.ripple(note);

    if (!this.hit(note, true)) this.pan.ripple(note);
  }

  heard(notes, at) {
    if (this.tune) for (const n of notes) if (this.timed) this.strike(n, at); else this.hit(n, false);
  }

  async listen(on) {
    if (!on) { this.listener.stop(); save({ listen: false }); return this.controls(); }
    try {
      await unlock(); await this.listener.start();
      save({ listen: true });
      if (!this.tune) this.listener.stop();
      else this.tip(this.mode === 'loop' ? 'The app stays quiet now. Hit each note as it reaches your hands.' : 'Play the pads that light up. I will wait for each one.');
    } catch (e) {
      save({ listen: false });
      this.tip(e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this site in your phone settings.' : 'The microphone is not available here. Tap the pads or Next stroke instead.');
    }
    if (this.tune) this.controls();
  }

  jump(k) {
    if (this.timed || this.pending) return;
    const n = this.seq.events.length;
    this.hits = {}; this.lap = Math.floor(k / n); this.show(k % n);
  }
}
