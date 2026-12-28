// The note rail: two lanes, strokes falling towards your hands.
// Moment k counts on for ever, so a loop simply keeps coming.
import { HAND } from './pan.js';

const hand = h => `<svg class="${h}" viewBox="-60 0 120 96"><g transform="scale(${h === 'L' ? 1 : -1} 1)">${HAND}</g></svg>`;

export class Rail {
  constructor(path, rows) {
    this.path = path; this.rows = rows; this.els = new Map();
    path.querySelector('.hands2').innerHTML = hand('L') + hand('R');
  }

  load(seq) { this.seq = seq; this.els.clear(); this.rows.textContent = ''; }

  time(k) { const n = this.seq.events.length; return Math.floor(k / n) * this.seq.total + this.seq.events[k % n].t; }

  /** pos is the beat that sits on the hit line. state(k) gives the classes for moment k. */
  draw(pos, state, smooth = false) {
    const hit = this.path.clientHeight - parseFloat(getComputedStyle(this.path).getPropertyValue('--hit'));
    const ppb = Math.max(46, Math.min(80, hit / 3));
    const n = this.seq.events.length, lo = pos - 2.5, hi = pos + hit / ppb + .5;
    const seen = new Set();
    for (let k = Math.max(0, Math.floor(lo / this.seq.total) * n); this.time(k) <= hi; k++) {
      if (this.time(k) < lo) continue;
      seen.add(k);
      let el = this.els.get(k);
      const fresh = !el;
      if (fresh) this.els.set(k, el = this.make(k, ppb));
      el.className = 'row ' + el.dataset.base + ' ' + state(k);
      el.style.transition = smooth && !fresh ? '' : 'none';
      el.style.transform = `translateY(${hit - (this.time(k) - pos) * ppb}px)`;
    }
    for (const [k, el] of this.els) if (!seen.has(k)) { el.remove(); this.els.delete(k); }
  }

  make(k, ppb) {
    const n = this.seq.events.length, e = this.seq.events[k % n];
    const el = document.createElement('button');
    el.dataset.row = k; el.dataset.base = e.first && k ? 'cut' : '';
    const tail = e.dur > 1 ? (e.dur - 1) * ppb : 0;
    el.innerHTML = (e.L && e.R ? '<b class="bar"></b>' : '')
      + ['L', 'R'].filter(h => e[h]).map(h => (tail ? `<u class="${h.toLowerCase()}" style="height:${tail}px"></u>` : '') + `<i class="${h.toLowerCase()}">${e[h]}</i>`).join('');
    this.rows.append(el);
    return el;
  }
}
