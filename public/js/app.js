import { TUNES } from './tunes.js';
import { Pan } from './pan.js';
import { Trainer } from './trainer.js';
import { unlock, playNote } from './audio.js';
import { store, save } from './store.js';
import { micCheck } from './miccheck.js';

const $ = id => document.getElementById(id);
const trainer = new Trainer();
let homePan, setupPan, demo, stopCheck;

function go(view) {
  if (view !== 'practice') trainer.close();
  clearInterval(demo);
  stopCheck?.(); stopCheck = null;
  for (const v of ['home', 'practice', 'setup']) $(v).hidden = v !== view;
}

const playable = pan => { pan.onTap = n => { unlock().then(() => playNote(n)); pan.ripple(n); }; return pan; };

function home() {
  go('home');
  homePan?.destroy();
  homePan = playable(new Pan($('homepan'), { mirror: store.mirror, turned: store.turned, hands: false, label: 'Tap to play freely' }));
  const next = TUNES.find(t => t.id === store.last && !store.done[t.id]) ?? TUNES.find(t => !store.done[t.id]);
  let html = '', group = '';
  for (const t of TUNES) {
    if (t.group !== group) html += `<h2>${group = t.group}</h2>`;
    const begun = store.route[t.id] > 0;
    const state = t === next ? (begun ? 'Carry on' : 'Start here') : store.done[t.id] ? 'Learned' : begun ? 'Started' : t.by ?? '';
    html += `<button class="tune ${t === next ? 'next' : ''}" data-tune="${t.id}"><b>${t.name}</b><small>${t.about}</small><em>${state}</em></button>`;
  }
  $('tunes').innerHTML = html;
}

function open(id) { go('practice'); trainer.open(TUNES.find(t => t.id === id)); }

// ---- First-time setup --------------------------------------------------------
const STEPS = {
  sit: () => ({
    title: 'Get comfortable', next: 'climb',
    body: 'Rest the pan on your lap and prop the phone where you can see it. Take off any rings. Loose shoulders, loose wrists.',
  }),
  shape: () => ({
    title: 'What is closest to you?',
    body: 'Forget the big dome in the middle. Look at the ring of pads around it, on the side nearest your tummy.',
    choices: [['Two pads, side by side', 'pair', { turned: false }], ['One pad, straight in front', 'single', { turned: true }]],
  }),
  pair: () => ({
    title: 'Which one sounds lower?', mark: ['1', '2'],
    body: 'Tap those two pads on your own pan, one after the other.',
    choices: [['The left one', 'climb', { mirror: true }], ['The right one', 'climb', { mirror: false }]],
  }),
  single: () => ({
    title: 'Which one sounds lower?', mark: ['2', '3'],
    body: 'Now tap the pads on either side of that front one, first left, then right.',
    choices: [['The left one', 'climb', { mirror: false }], ['The right one', 'climb', { mirror: true }]],
  }),
  climb: () => ({
    title: 'Climb your pan', climb: true,
    body: 'Follow the lights on your own pan, starting closest to you. Each note should sound a little higher than the last.',
    choices: [['Yes, it climbs', 'touch', {}], ['No, mine is different', 'shape', {}]],
  }),
  touch: () => ({
    title: 'Touch, do not press', demo: [{ R: '1' }, { L: '4' }],
    body: 'Thumbs play the ding and pads 1 to 3, index fingers play 4 to 8. Use the soft pad near the edge of the dimple. Bounce straight off, as if testing whether a kettle is warm. Soft is better than loud.',
    next: 'moves',
  }),
  moves: () => ({
    title: 'There are only three moves', demo: [{ R: '1' }, { L: '4' }, { R: '1', L: '4' }],
    body: '<b class="r">Right</b>, <b class="l">left</b>, and together. Every tune here is a slow line of those three, one at a time. There is never a second part to add later.',
    last: true,
  }),
};

function setup(name) {
  go('setup');
  const s = STEPS[name]();
  setupPan?.destroy();
  setupPan = playable(new Pan($('setuppan'), { mirror: store.mirror, turned: store.turned, hands: !!s.demo }));
  s.mark?.forEach(n => {
    const p = setupPan.pads[n];
    p.g.classList.add(p.p.x < 0 ? 'L' : 'R'); p.text.classList.add('on');
  });
  if (name === 'shape' || s.mark) for (const n in setupPan.pads) setupPan.pads[n].text.textContent = s.mark?.includes(n) ? '?' : '';
  $('ask').innerHTML = `<h2>${s.title}</h2><p>${s.body}</p><div class="acts"></div>`;
  const acts = $('ask').querySelector('.acts');
  const add = (label, cls, fn) => { const b = document.createElement('button'); b.className = cls; b.textContent = label; b.onclick = () => { unlock(); fn(); }; acts.append(b); };
  s.choices?.forEach(([label, to, patch]) => add(label, to === 'touch' ? 'play' : 'quiet', () => { save(patch); setup(to); }));
  if (s.next) add('Next', 'play', () => setup(s.next));
  if (s.last) add('Start playing', 'play', () => { const first = !store.ready; save({ ready: true }); first ? open('hello') : home(); });
  if (store.ready && !s.last) add('Skip', 'quiet', home);

  if (s.climb) {
    let i = 0;
    const step = () => {
      const n = String(i % 9 + 1); i++;
      if (n === '9') return setupPan.rest();
      setupPan.focus(setupPan.pads[n].p.x < 0 ? { L: n } : { R: n });
      setupPan.ripple(n); playNote(n, 0, .8);
    };
    step(); demo = setInterval(step, 1300);
  }
  if (s.demo) {
    const seq = s.demo.map(e => store.mirror ? { L: e.R, R: e.L } : e);
    const home = store.mirror ? { L: '1', R: '4' } : { R: '1', L: '4' };
    let i = 0;
    setupPan.focus(seq[0], home);
    demo = setInterval(() => {
      const e = seq[i % seq.length]; i++;
      setupPan.focus(e, home); setupPan.strike(e);
      for (const h of ['L', 'R']) if (e[h]) playNote(e[h], 0, .7);
    }, 1700);
  }
}

// ---- Microphone check ----------------------------------------------------------
function checkMic() {
  go('setup');
  setupPan?.destroy();
  setupPan = new Pan($('setuppan'), { mirror: store.mirror, turned: store.turned, hands: false });
  const ui = (title, body, buttons, level) => {
    $('ask').innerHTML = `<h2>${title}</h2><p>${body}</p>${level === undefined ? '' : '<div class="meter"><i></i></div>'}<div class="acts"></div>`;
    ui.meter(level ?? 0);
    buttons.forEach(([label, fn], i) => {
      const b = document.createElement('button');
      b.className = i ? 'quiet' : 'play'; b.textContent = label; b.onclick = () => { unlock(); fn(); };
      $('ask').querySelector('.acts').append(b);
    });
  };
  ui.meter = v => { const bar = $('ask').querySelector('.meter i'); if (bar) bar.style.width = v * 100 + '%'; };
  unlock().then(() => { stopCheck = micCheck(setupPan, ui, home); });
}

// ---- Wiring --------------------------------------------------------------------
let installer;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; $('install').hidden = false; });
const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
$('ios').hidden = standalone || !/iPhone|iPad/.test(navigator.userAgent);

// Browsers without the Fullscreen API (iPhone) and the installed app get no button.
$('full').hidden = !document.fullscreenEnabled || matchMedia('(display-mode: fullscreen)').matches;
document.addEventListener('fullscreenchange', () => {
  const on = !!document.fullscreenElement;
  $('full').classList.toggle('on', on);
  $('full').setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen');
});

const ACTS = {
  full: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() => {}),
  home, play: () => trainer.toggle(), mic: () => trainer.listen(!trainer.listener.active),
  next: () => { trainer.follow(store.route[trainer.tune.id]); if (trainer.timed) trainer.start(); },
  nexttune: () => open(TUNES[TUNES.indexOf(trainer.tune) + 1].id),
  settings: () => { trainer.tune && trainer.run && trainer.toggle(); document.querySelectorAll('[data-opt]').forEach(i => { i.checked = store[i.dataset.opt]; }); $('settings').showModal(); },
  close: () => $('settings').close(),
  miccheck: () => { $('settings').close(); checkMic(); },
  setup: () => { $('settings').close(); setup('climb'); },
  install: async () => { installer?.prompt(); $('install').hidden = true; },
};
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-act],[data-tune],[data-mode],[data-sel],[data-speed],[data-row]');
  if (!b) return;
  unlock();
  const d = b.dataset;
  if (d.act) ACTS[d.act]();
  if (d.tune) open(d.tune);
  if (d.mode) { trainer.set(d.mode, trainer.sel); }
  if (d.sel) { const was = trainer.run; trainer.set(trainer.mode, d.sel === 'all' ? 'all' : [+d.sel, +d.sel]); if (was) trainer.start(); }
  if (d.speed) trainer.setSpeed(+d.speed);
  if (d.row) trainer.jump(+d.row);
});
document.addEventListener('change', e => { if (e.target.dataset.opt) save({ [e.target.dataset.opt]: e.target.checked }); });
document.addEventListener('visibilitychange', () => {
  if (!trainer.tune) return;
  if (document.hidden) { trainer.listener.stop(); if (trainer.run) trainer.toggle(); else trainer.controls(); }
  else { trainer.keepAwake(); if (store.listen) trainer.listen(true); }
});
document.addEventListener('contextmenu', e => e.preventDefault());

store.ready ? home() : setup('sit');
// A new release installs in the background, then the page reloads itself as soon
// as that will not interrupt anything.
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker;
  let stale = false, had = !!sw.controller;
  const apply = () => {
    if (stale && !trainer.run && !stopCheck && !$('settings').open) { stale = false; location.reload(); }
  };
  sw.addEventListener('controllerchange', () => { stale = had; had = true; apply(); });
  sw.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); apply(); });
    setInterval(() => { check(); apply(); }, 60000);
  }).catch(() => {});
}
