// The practice screen.
import { buildSequence, buildPlan, TUNES } from './tunes.js';
import { Pan } from './pan.js';
import { playNote, tick, audioContext, unlock, speak, hush } from './audio.js';
import { Listener } from './listen.js';
import { store, save } from './store.js';

const $ = id => document.getElementById(id);
const MODES = { watch: 'Watch', step: 'Step by step', loop: 'Slow loop', memory: 'From memory' };
const HINT_AFTER = 4000;
const word = e => e.L && e.R ? 'Together' : e.L ? 'Left' : 'Right';
const padName = n => n === 'D' ? 'ding' : n;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export class Trainer {
  constructor() {
    this.listener = new Listener(notes => this.heard(notes));
    this.run = 0; this.hits = {};
  }

  open(tune) {
    this.tune = tune;
    this.plan = buildPlan(tune);
    save({ last: tune.id });
    this.pan?.destroy();
    this.pan = new Pan($('panbox'), store);
    this.pan.onTap = n => this.tapPad(n);
    $('tname').textContent = tune.name;
    this.follow(Math.min(store.plan[tune.id] ?? 0, this.plan.length - 1));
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

  get timed() { return this.mode === 'watch' || this.mode === 'loop'; }

  set(mode, sel) {
    this.stop(); hush();
    clearTimeout(this.pending); this.pending = 0; clearTimeout(this.hint);
    this.mode = mode; this.sel = sel; this.passes = 0; this.offer = null; this.peek = false; this.hits = {};
    this.seq = buildSequence(this.tune, sel, store.mirror);
    if (this.timed) this.listener.stop();
    else if (store.listen && !this.listener.active) this.listen(true);
    this.drawRows(); this.controls(); this.show(0);
    this.tip(this.tune.tip);
  }

  drawRows() {
    let y = 0;
    this.tops = [];
    $('rows').innerHTML = this.seq.events.map((e, i) => {
      const h = Math.min(98, 30 + 22 * e.dur); this.tops.push(y); y += h;
      const waits = Math.max(0, Math.ceil(e.dur) - 1);
      return `<div class="row ${e.first && i ? 'cut' : ''}" data-row="${i}" style="height:${h}px">`
        + (e.L && e.R ? '<i class="bar"></i>' : '') + (e.L ? `<i class="l">${e.L}</i>` : '') + (e.R ? `<i class="r">${e.R}</i>` : '')
        + (waits ? `<span class="wait">${'●'.repeat(waits)}</span>` : '') + '</div>';
    }).join('');
  }

  controls() {
    $('modes').innerHTML = Object.entries(MODES).map(([k, v]) => `<button data-mode="${k}" aria-pressed="${k === this.mode}">${v}</button>`).join('');
    const n = this.tune.phrases.length, s = this.sel;
    $('chips').innerHTML = (n > 1 ? this.tune.phrases.map((_, i) => `<button data-sel="${i}" aria-label="Piece ${i + 1}" aria-pressed="${s !== 'all' && i >= s[0] && i <= s[1]}">${i + 1}</button>`).join('') : '')
      + `<button data-sel="all" aria-pressed="${s === 'all'}">All</button>`;
    if (this.timed) {
      $('ctx').innerHTML = `<button class="step" data-speed="-5" aria-label="Slower">−</button><span>${this.speed}% speed</span><button class="step" data-speed="5" aria-label="Faster">+</button>`;
    } else {
      const on = this.listener.active;
      $('ctx').innerHTML = `<button class="mic" data-act="mic" aria-pressed="${on}">${on ? 'Listening to your pan' : 'Listen to my pan'}</button>`;
    }
    $('play').textContent = this.timed ? (this.run ? 'Pause' : 'Play') : 'Next stroke';
  }

  tip(text) { $('notebox').innerHTML = ''; if (text) { const d = document.createElement('div'); d.className = 'note'; d.textContent = text; $('notebox').append(d); } }

  suggest() {
    const id = this.tune.id, at = store.plan[id] ?? 0, p = this.plan[at];
    if (!p || this.offer || p.mode !== this.mode || !same(p.sel, this.sel)) return;
    save({ plan: { ...store.plan, [id]: at + 1 } });
    const next = this.plan[at + 1];
    const b = document.createElement('button');
    b.className = 'note';
    if (next) {
      const what = next.sel === 'all' ? (this.tune.phrases.length > 1 ? 'the whole tune' : '') : next.sel[0] === next.sel[1] ? `piece ${next.sel[0] + 1}` : `pieces ${next.sel[0] + 1} to ${next.sel[1] + 1} joined up`;
      const how = { watch: 'watch', step: 'step by step', loop: `loop at ${next.speed}%`, memory: 'from memory' }[next.mode];
      b.innerHTML = `<b>Lovely. Carry on</b>${[what, how].filter(Boolean).join(', ')}`;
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
    this.cue(hidden ? 'Your turn' : word(e), hidden ? '' : [e.L, e.R].filter(Boolean).map(padName).join(' and '), hidden || (e.L && e.R) ? '' : e.L ? 'L' : 'R');
    [...$('rows').children].forEach((r, k) => {
      r.classList.toggle('now', k === i); r.classList.toggle('past', k < i);
      r.classList.toggle('hide', this.mode === 'memory' && (k > i || (k === i && !this.peek)));
    });
    $('rows').style.transform = `translateY(${58 - this.tops[i]}px)`;
    clearTimeout(this.hint);
    if (hidden) this.hint = setTimeout(() => { this.peek = true; this.show(this.at); }, HINT_AFTER);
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
    if (this.run) { this.stop(); this.controls(); } else this.start();
  }

  get bps() { return this.tune.bpm / 60 * this.speed / 100; }

  async start() {
    const token = this.run = Math.random() + 1;
    await unlock();
    if (this.run !== token) return;
    if (!this.offer) this.tip('');
    this.show(0); this.controls();
    this.done = -1; this.queued = -1; this.beat = 0; this.passes = 0;
    // Count-in: three ticks, never more than a second apart
    const gap = this.mode === 'loop' ? Math.min(1, 1 / this.bps) : 0.4;
    const n = this.mode === 'loop' ? 3 : 1;
    this.leadIn = n * gap * this.bps; this.countGap = gap; this.counts = n;
    this.clock = -this.leadIn; this.last = performance.now();
    if (n === 3) { const t = audioContext().currentTime + .02; for (let i = 0; i < 3; i++) tick(t + i * gap, i === 0); }
    const loop = now => { if (this.run === token) { this.frame(now); requestAnimationFrame(loop); } };
    requestAnimationFrame(loop);
  }

  stop() { this.run = 0; this.pan?.closing(null); }

  frame(now) {
    this.clock += Math.min(now - this.last, 250) / 1000 * this.bps; this.last = now;
    const { events, total } = this.seq, n = events.length;
    const time = k => Math.floor(k / n) * total + events[k % n].t;
    const last = this.mode === 'watch' ? n - 1 : Infinity;

    // Sound is queued slightly ahead on the audio clock so it never wobbles
    const soon = this.clock + 0.12 * this.bps;
    const at = beat => audioContext().currentTime + Math.max(0, (beat - this.clock) / this.bps);
    while (this.queued < last && time(this.queued + 1) <= soon) {
      const e = events[++this.queued % n];
      if (store.notes || this.mode === 'watch') for (const h of ['L', 'R']) if (e[h]) playNote(e[h], at(time(this.queued)), .8);
    }
    while (this.beat <= soon) {
      if (store.pulse && this.mode === 'loop') tick(at(this.beat), this.beat % total === 0);
      this.beat++;
    }

    if (this.clock < 0 && this.counts === 3) {
      const c = Math.min(3, Math.floor((this.clock + this.leadIn) / (this.countGap * this.bps)) + 1);
      if (c !== this.shownCount) { this.shownCount = c; this.cue(4 - c, 'get ready'); }
    } else if (this.shownCount) { this.shownCount = 0; this.show(this.at); }

    if (this.done < last && this.clock >= time(this.done + 1)) {
      const i = ++this.done % n, e = events[i];
      if (this.at !== i) this.show(i);
      this.pan.closing(null); this.pan.strike(e);
      if (i === n - 1) this.pass();
    }
    if (this.done === last) {
      if (this.clock >= total) { this.stop(); this.show(0); this.controls(); this.suggest(); }
      return;
    }
    const next = this.done + 1, from = this.done < 0 ? -this.leadIn : time(this.done), gap = time(next) - from;
    if (this.at !== next % n && this.clock - from > Math.min(.3 * gap, .28 * this.bps)) {
      this.show(next % n);
      if (gap / this.bps >= .9) this.sayCue(events[next % n]);
    }
    if (this.at === next % n) this.pan.closing(Math.max(0, Math.min(1, 1 - (time(next) - this.clock) / Math.min(gap, 2))));
  }

  pass() {
    this.passes++;
    if (this.mode === 'watch') return;
    const whole = this.sel === 'all' && this.tune.phrases.length > 1;
    const need = { step: whole ? 1 : 2, loop: whole ? 2 : 3, memory: 1 }[this.mode];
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
      this.show(end ? 0 : this.at + 1);
      if (end) this.pass();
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
    if (showIt || fresh) { this.pan.ripple(note, hand); if (this.mode === 'step' || this.peek) this.pan.tapHand(hand); }
    if (['L', 'R'].every(h => !e[h] || now - this.hits[h] < 1300)) this.advance(180);
    return true;
  }

  tapPad(note) {
    unlock().then(() => playNote(note));
    this.listener.active && this.listener.reset(500);
    if (this.timed) return this.pan.ripple(note);
    if (!this.hit(note, true)) {
      this.pan.ripple(note);
      if (this.mode === 'step') this.pan.nudge(this.seq.events[this.at]);
    }
  }

  heard(notes) { if (this.tune && !this.timed) for (const n of notes) this.hit(n, false); }

  async listen(on) {
    if (!on) { this.listener.stop(); save({ listen: false }); return this.controls(); }
    try {
      await unlock(); await this.listener.start();
      save({ listen: true });
      if (!this.tune || this.timed) this.listener.stop();
      else this.tip('Play the pads that light up. I will wait for each one.');
    } catch (e) {
      save({ listen: false });
      this.tip(e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this site in your phone settings.' : 'The microphone is not available here. Tap the pads or Next stroke instead.');
    }
    if (this.tune) this.controls();
  }

  jump(i) { if (!this.timed && !this.pending) { this.hits = {}; this.show(i); } }
}
