import { TUNES, buildSequence } from './js/tunes.js';
import { Pan } from './js/pan.js';
import { unlock, playNote, audioContext } from './js/audio.js';

const $ = id => document.getElementById(id);
const MODES = { watch: 'Watch', step: 'Step by step', loop: 'Slow loop', memory: 'From memory' };
const word = e => !e ? '' : e.L && e.R ? 'Together' : e.L ? 'Left' : 'Right';
const say = n => n === 'D' ? 'ding' : n;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

let mirror = false, sound = false;
let tune = TUNES.find(t => t.id === 'still-water'), mode = 'loop', sel = [0, 0], speed = 50;
let pan, seq, tops = [], at = 0, running = false, clock = 0, last = 0, done = -1, hits = {}, peek = 0;

const ring = (note, level = 1) => { if (sound) playNote(note, 0, level); };

// ---- practice ---------------------------------------------------------------
function build() {
  running = false; at = 0; hits = {};
  seq = buildSequence(tune, sel, mirror);
  let y = 0;
  tops = [];
  $('rows').innerHTML = seq.events.map((e, i) => {
    const h = Math.min(98, 30 + 22 * e.dur); tops.push(y); y += h;
    const waits = Math.max(0, Math.ceil(e.dur) - 1);
    return `<div class="row ${e.first && i ? 'cut' : ''}" style="height:${h}px">${e.L && e.R ? '<i class="bar"></i>' : ''}${e.L ? `<i class="l">${e.L}</i>` : ''}${e.R ? `<i class="r">${e.R}</i>` : ''}${waits ? `<span class="wait">${'●'.repeat(waits)}</span>` : ''}</div>`;
  }).join('');
  $('tname').textContent = tune.name;
  $('modes').innerHTML = Object.entries(MODES).map(([k, v]) => `<button data-mode="${k}" aria-pressed="${k === mode}">${v}</button>`).join('');
  const n = tune.phrases.length;
  $('chips').innerHTML = (n > 1 ? tune.phrases.map((_, i) => `<button data-sel="${i}" aria-label="Piece ${i + 1}" aria-pressed="${sel !== 'all' && sel[0] === i}">${i + 1}</button>`).join('') : '')
    + `<button data-sel="all" aria-pressed="${sel === 'all'}">All</button>`;
  controls(); show(0);
}

function controls() {
  const timed = mode === 'watch' || mode === 'loop';
  $('ctx').innerHTML = timed
    ? `<button data-speed="-10" aria-label="Slower">−</button><span>${speed}% speed</span><button data-speed="10" aria-label="Faster">+</button>`
    : `<span style="text-align:left">${mode === 'step' ? 'No clock. Tap the pads that light up.' : 'Play what you remember. Hints appear if you pause.'}</span>`;
  $('play').textContent = timed ? (running ? 'Pause' : 'Play') : 'Next stroke';
}

function show(i) {
  at = i;
  const e = seq.events[i], many = seq.events.length, ahead = {};
  for (const h of ['L', 'R']) for (let k = 1; k <= many; k++) {
    const x = seq.events[(i + k) % many]; if (x[h]) { ahead[h] = x[h]; break; }
  }
  const hidden = mode === 'memory' && !peek;
  if (hidden) pan.rest(); else pan.focus(e, ahead);
  $('cue').className = 'cue ' + (hidden || (e.L && e.R) ? '' : e.L ? 'L' : 'R');
  $('cue').innerHTML = hidden ? 'Your turn' : `${word(e)}<small>${[e.L, e.R].filter(Boolean).map(say).join(' and ')}</small>`;
  [...$('rows').children].forEach((r, k) => {
    r.classList.toggle('now', k === i); r.classList.toggle('past', k < i);
    r.classList.toggle('hide', mode === 'memory' && (k > i || (k === i && !peek)));
  });
  $('rows').style.transform = `translateY(${58 - tops[i]}px)`;
}

function strike(e, silent) {
  pan.strike(e);
  if (!silent) for (const h of ['L', 'R']) if (e[h]) ring(e[h], .8);
}
let hint;
function advance() {
  hits = {}; peek = 0; clearTimeout(hint);
  show((at + 1) % seq.events.length);
  if (mode === 'memory') armHint();
}
function armHint() { clearTimeout(hint); hint = setTimeout(() => { if (mode === 'memory') { peek = 1; show(at); } }, 3500); }

function run() {
  running = true; clock = -1.5; done = -1; last = performance.now();
  show(0); controls(); requestAnimationFrame(frame);
}
function frame(now) {
  if (!running) return;
  const bps = tune.bpm / 60 * speed / 100;
  clock += Math.min(now - last, 100) / 1000 * bps; last = now;
  const n = seq.events.length;
  const time = k => Math.floor(k / n) * seq.total + seq.events[k % n].t;
  if (clock >= time(done + 1)) {
    done++; const e = seq.events[done % n];
    show(done % n); strike(e);
    if (mode === 'watch' && (done + 1) % n === 0) {
      setTimeout(() => { if (running && mode === 'watch') { running = false; show(0); controls(); } }, e.dur / bps * 1000);
    }
  }
  const next = done + 1, from = done < 0 ? -1.5 : time(done), gap = time(next) - from;
  if (!(mode === 'watch' && next === n)) {
    if (at !== next % n && clock - from > Math.min(.3 * gap, .28 * bps)) show(next % n);
    if (at === next % n) pan.closing(Math.max(0, Math.min(1, 1 - (time(next) - clock) / Math.min(gap, 2))));
  }
  requestAnimationFrame(frame);
}

function tapPad(note) {
  ring(note);
  const e = seq.events[at];
  if (running || mode === 'watch' || mode === 'loop') return pan.ripple(note);
  const hand = e.L === note ? 'L' : e.R === note ? 'R' : null;
  if (!hand) { pan.ripple(note); return peek || mode === 'step' ? pan.nudge(e) : null; }
  hits[hand] = performance.now(); pan.ripple(note, hand); pan.tapHand(hand);
  const need = ['L', 'R'].filter(h => e[h]);
  if (need.every(h => hits[h] && performance.now() - hits[h] < 1200)) setTimeout(advance, 180);
}

function makePan() {
  pan?.destroy();
  pan = new Pan($('panbox'), { mirror }); pan.onTap = tapPad;
}

// ---- other screens ----------------------------------------------------------
const homePan = new Pan($('homepan'), { hands: false, label: 'Tap to play freely' });
homePan.onTap = n => { homePan.ripple(n); ring(n); };
let checkPan;
function makeCheck() {
  checkPan?.destroy();
  checkPan = new Pan($('checkpan'), { hands: false, mirror });
  checkPan.onTap = n => { checkPan.ripple(n); ring(n); };
  for (const n of ['1', '2']) { checkPan.pads[n].g.classList.add(mirror === (n === '1') ? 'L' : 'R'); checkPan.pads[n].text.textContent = '?'; checkPan.pads[n].text.classList.add('on'); }
}
let html = '', group = '';
for (const t of TUNES) {
  if (t.group !== group) html += `<h3>${group = t.group}</h3>`;
  html += `<button data-tune="${t.id}" class="${t.id === 'hello' ? 'next' : ''}"><b>${t.name}</b><small>${t.about}</small><em>${t.by ?? (t.id === 'hello' ? 'Start here' : t.phrases.length + ' pieces')}</em></button>`;
}
$('list').innerHTML = html;

function go(name) {
  if (name !== 'practice') { running = false; clearTimeout(hint); controls(); }
  for (const v of ['practice', 'home', 'check']) $(v).hidden = v !== name;
  document.querySelectorAll('nav [data-go]').forEach(b => b.setAttribute('aria-pressed', b.dataset.go === name));
}

// ---- wiring -----------------------------------------------------------------
document.addEventListener('pointerdown', () => { if (!sound) { sound = true; unlock(); } }, true);
document.addEventListener('keydown', () => { if (!sound) { sound = true; unlock(); } }, true);
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.go) go(d.go);
  if (d.tune) { tune = TUNES.find(t => t.id === d.tune); sel = tune.phrases.length > 1 ? [0, 0] : 'all'; mode = 'watch'; speed = 50; build(); go('practice'); }
  if (d.mode) { mode = d.mode; peek = 0; clearTimeout(hint); build(); if (mode === 'memory') armHint(); }
  if (d.sel) { sel = d.sel === 'all' ? 'all' : [+d.sel, +d.sel]; const was = running; build(); if (was) run(); }
  if (d.speed) { speed = Math.max(20, Math.min(100, speed + +d.speed)); controls(); }
  if (d.low) {
    mirror = d.low === 'L'; makeCheck(); makePan(); build();
    document.querySelectorAll('[data-low]').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('ans').textContent = mirror ? 'Got it. Yours is mirrored, so 1 is on your left. Every tune now swaps hands to match.' : 'Got it. Yours is the usual layout, with 1 on your right.';
    $('start').hidden = false;
  }
  if (b.id === 'play') {
    if (mode === 'step' || mode === 'memory') { peek = 1; strike(seq.events[at]); setTimeout(advance, 220); }
    else if (running) { running = false; controls(); } else run();
  }
  if (b.id === 'full') { $('stage').classList.add('full'); fit(); }
  if (b.id === 'close') { $('stage').classList.remove('full'); fit(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { $('stage').classList.remove('full'); fit(); } });

function fit() {
  const s = $('screen');
  if ($('stage').classList.contains('full')) {
    const w = innerWidth, h = innerHeight, turn = h > w, W = turn ? h : w, H = turn ? w : h;
    const k = Math.min(W / 844, H / 390), dx = (W - 844 * k) / 2, dy = (H - 390 * k) / 2;
    s.style.transform = turn ? `translate(${w - dy}px,${dx}px) rotate(90deg) scale(${k})` : `translate(${dx}px,${dy}px) scale(${k})`;
  } else {
    const k = $('phone').clientWidth / 868;
    s.style.transform = `translate(${12 * k}px,${12 * k}px) scale(${k})`;
  }
}
const watchSize = new ResizeObserver(fit); watchSize.observe($('phone')); addEventListener('resize', fit);

makePan(); makeCheck(); build(); go('practice'); fit();
if (!calm) run();
