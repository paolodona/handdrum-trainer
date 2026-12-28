// Mic check: listen to the room, then to each pad, and remember how loud and how
// sharp this pan sounds through this phone. The listener uses that afterwards.
import { NOTES, freq } from './tunes.js';
import { Listener } from './listen.js';
import { save } from './store.js';

const name = n => n === 'D' ? 'the ding' : 'pad ' + n;

/** ui(title, body, buttons, level), pan is the on-screen pan. Returns a stop function. */
export function micCheck(pan, ui, done) {
  const mic = new Listener(() => {});
  const room = {}, found = {};
  let timer, i = 0, stopped = false;
  const stop = () => { stopped = true; clearTimeout(timer); mic.probe = null; mic.stop(); };
  const leave = () => { stop(); done(); };

  async function begin() {
    ui('Microphone check', 'Allow the microphone if your phone asks.', [['Cancel', leave]]);
    try { await mic.start(); } catch (e) {
      return ui('No microphone', e.name === 'NotAllowedError' ? 'It is blocked. Allow it for this site in your phone settings.' : 'It is not available here.', [['Done', leave]]);
    }
    if (stopped) return mic.stop();
    ui('Stay quiet', 'Listening to the room for a moment. Do not touch the pan.', [['Cancel', leave]]);
    const samples = Object.fromEntries(NOTES.map(n => [n, []]));
    mic.probe = (bins, hz) => { for (const n of NOTES) samples[n].push(peak(bins, hz, n).level); };
    timer = setTimeout(() => {
      for (const n of NOTES) {
        const s = samples[n].sort((a, b) => a - b);
        room[n] = Math.max(-110, s[Math.floor(s.length * .9)] ?? -100);
      }
      ask();
    }, 2500);
  }

  function peak(bins, hz, n) {
    const mid = freq(n) / hz;
    let p = Math.round(mid);
    for (let b = Math.floor(mid * .96); b <= Math.ceil(mid * 1.04); b++) if (bins[b] > bins[p]) p = b;
    const [a, b, c] = [bins[p - 1], bins[p], bins[p + 1]];
    const shift = b >= a && b >= c && a - 2 * b + c ? .5 * (a - c) / (a - 2 * b + c) : 0;
    return { level: b, spike: b >= a && b >= c ? b - Math.min(bins[p - 5], bins[p + 5]) : 0, ratio: (p + shift) / mid };
  }

  function ask() {
    mic.probe = null;
    if (i === NOTES.length) return report();
    const n = NOTES[i];
    pan.focus(n === 'D' || pan.pads[n].p.x >= 0 ? { R: n } : { L: n });
    const skip = () => { i++; ask(); };
    ui(`Play ${name(n)}`, `${i + 1} of ${NOTES.length}. Strike it once and let it ring.`, [['It will not catch it', skip], ['Cancel', leave]], 0);
    let held = 0, best = null;
    mic.probe = (bins, hz) => {
      const got = peak(bins, hz, n);
      const loudest = Math.max(...NOTES.map(x => peak(bins, hz, x).level));
      const level = Math.max(0, Math.min(1, (got.level - room[n]) / 40));
      ui.meter(level);
      const ok = got.level > room[n] + 15 && got.spike > 14 && got.level > loudest - 8;
      if (ok) { held++; if (!best || got.level > best.level) best = got; } else if (!best || held < 6) { held = 0; best = null; }
      if (held < 6 || !best) return;
      mic.probe = null; found[n] = best; pan.ripple(n);
      ui('Got it', `${name(n)[0].toUpperCase() + name(n).slice(1)} came through.`, [['Cancel', leave]], 1);
      i++; timer = setTimeout(ask, 900);
    };
  }

  function report() {
    pan.rest();
    const missed = NOTES.filter(n => !found[n]);
    const gate = {}, tune = {};
    for (const n of NOTES) {
      const f = found[n];
      gate[n] = f ? Math.max(room[n] + 10, f.level - 20) : room[n] + 12;
      tune[n] = f ? f.ratio : 1;
    }
    const noisy = Object.values(room).some(v => v > -60);
    if (missed.length < NOTES.length) save({ mic: { gate, tune } });
    mic.stop();
    const text = missed.length === NOTES.length ? 'Nothing came through. Move the phone closer to the pan and try again.'
      : (missed.length ? `Heard ${NOTES.length - missed.length} of ${NOTES.length}. Not caught: ${missed.map(name).join(', ')}. Try moving the phone closer. ` : 'All nine came through. The app is now set to your pan and this room. ')
        + (noisy ? 'This room is quite noisy, which makes it harder.' : '');
    ui(missed.length ? 'Check finished' : 'Sounds good', text, [['Done', leave], ['Try again', () => { i = 0; for (const n in found) delete found[n]; begin(); }]]);
  }

  begin();
  return stop;
}
