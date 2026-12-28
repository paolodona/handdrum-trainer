// The pan, seen from the player's seat: near edge at the bottom.
import { NOTES, thumb } from './tunes.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (name, attrs = {}, parent) => {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent?.append(e);
  return e;
};

// Angle away from the near edge, and size. Odd pads sit right, even pads left.
const PADS = {
  1: [21, 37, 30], 2: [21, 36, 29], 3: [63, 34, 27], 4: [63, 33, 26],
  5: [108, 31, 25], 6: [108, 30, 24], 7: [154, 29, 23], 8: [154, 28, 22],
};
// Some pans sit turned an eighth: pad 1 straight in front, pad 8 at the far side.
const TURNED = { 1: 0, 2: 45, 3: 45, 4: 90, 5: 90, 6: 135, 7: 135, 8: 180 };
const REST = { L: [-92, 158], R: [92, 158] };

export function place(note, mirror, turned) {
  if (note === 'D') return { x: 0, y: 0, rx: 45, ry: 45, rot: 0 };
  const [paired, rx, ry] = PADS[note];
  const deg = turned ? TURNED[note] : paired;
  const side = (Number(note) % 2 ? 1 : -1) * (mirror ? -1 : 1);
  const a = deg * Math.PI / 180;
  return { x: side * 131 * Math.sin(a), y: 131 * Math.cos(a), rx, ry, rot: -side * deg };
}

// Left hand from above, index fingertip at the origin, pointing up.
// The thumb's tip, in the same coordinates:
const THUMB_TIP = [21, 62];
export const HAND = `
  <path d="M-17 78 L-15 150" stroke-width="35"/>
  <path d="M-34 66 Q-18 58 -2 64 L-4 92 Q-18 102 -30 92 Z" stroke-width="20"/>
  <path d="M0 7 L-1 60" stroke-width="14.5"/>
  <path d="M-16 14 L-15 60" stroke-width="14.5"/>
  <path d="M-31 21 L-27 62" stroke-width="13.5"/>
  <path d="M-45 38 L-37 70" stroke-width="11.5"/>
  <path d="M-4 94 Q16 84 21 62" stroke-width="13.5"/>`;
const NAILS = `<path d="M0 5.5 L0 8" stroke-width="7"/>`;

let uid = 0;

export class Pan {
  constructor(host, { mirror = false, turned = false, hands = true, label = 'Handpan' } = {}) {
    this.mirror = mirror; this.turned = turned;
    const id = this.id = 'p' + uid++;
    const svg = this.svg = el('svg', { viewBox: '-204 -204 408 408', class: 'pan', role: 'group', 'aria-label': label });
    svg.innerHTML = `
      <defs>
        <radialGradient id="${id}shell" cx="42%" cy="34%" r="72%">
          <stop offset="0" stop-color="#8a7f7c"/><stop offset=".45" stop-color="#5d5659"/><stop offset="1" stop-color="#2c2b34"/>
        </radialGradient>
        <radialGradient id="${id}pad" cx="50%" cy="42%" r="65%">
          <stop offset="0" stop-color="#4a454b"/><stop offset=".75" stop-color="#5c5558"/><stop offset="1" stop-color="#776d6b"/>
        </radialGradient>
        <radialGradient id="${id}ding" cx="42%" cy="34%" r="70%">
          <stop offset="0" stop-color="#a99b92"/><stop offset=".6" stop-color="#6f6665"/><stop offset="1" stop-color="#4c474d"/>
        </radialGradient>
        <linearGradient id="${id}fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset=".62" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
        <mask id="${id}mask" maskUnits="userSpaceOnUse" x="-70" y="-15" width="125" height="190">
          <rect x="-70" y="-15" width="125" height="190" fill="url(#${id}fade)"/>
        </mask>
      </defs>
      <circle r="196" fill="#b08d62"/><circle r="191" fill="url(#${id}shell)"/>
      <circle r="183" fill="none" stroke="#fff" stroke-opacity=".08"/>
      <line class="bond"/>`;
    this.bond = svg.querySelector('.bond');
    this.padsG = el('g', {}, svg);
    this.fx = el('g', { class: 'fx' }, svg);
    this.labels = el('g', { class: 'labels' }, svg);
    this.handsG = el('g', { class: 'hands' }, svg);
    this.pads = {};
    for (const n of NOTES) this.addPad(n);
    if (hands) this.hands = { L: this.addHand('L'), R: this.addHand('R') };
    host.append(svg);
    this.rest();
  }

  addPad(n) {
    const p = place(n, this.mirror, this.turned);
    const t = `translate(${p.x} ${p.y}) rotate(${p.rot})`;
    const g = el('g', { class: 'pad', 'data-note': n, role: 'button', tabindex: 0, 'aria-label': n === 'D' ? 'Ding' : 'Pad ' + n }, this.padsG);
    const inner = el('g', { transform: t }, g);
    el('ellipse', { rx: p.rx + 13, ry: p.ry + 13, class: 'reach' }, inner);
    el('ellipse', { rx: p.rx, ry: p.ry, class: 'face', fill: `url(#${this.id}${n === 'D' ? 'ding' : 'pad'})` }, inner);
    el('ellipse', { rx: p.rx * .56, ry: p.ry * .56, class: 'dimple' }, inner);
    const ring = el('ellipse', { rx: p.rx, ry: p.ry, class: 'closing' }, inner);
    // Numbers sit toward the far edge of the pad so a fingertip never hides them.
    const text = el('text', { x: p.x, y: p.y - p.ry * .28, class: 'num' }, this.labels);
    text.textContent = n;
    this.pads[n] = { g, inner, ring, text, p };
    g.addEventListener('pointerdown', e => { e.preventDefault(); this.onTap?.(n); });
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.onTap?.(n); } });
  }

  addHand(h) {
    const g = el('g', { class: 'hand ' + h }, this.handsG);
    g.innerHTML = `<g class="lift"><g transform="scale(${h === 'L' ? .92 : -.92} .92)"><g mask="url(#${this.id}mask)">
      <g class="edge">${HAND.replace(/stroke-width="([\d.]+)"/g, (_, w) => `stroke-width="${+w + 5}"`)}</g><g class="skin">${HAND}</g><g class="nail">${NAILS}</g></g><circle class="tip" r="9"/></g>
      <text class="tag" x="${h === 'L' ? -14 : 14}" y="84">${h}</text></g>`;
    return g;
  }

  moveHand(h, note) {
    if (!this.hands) return;
    const p = note ? this.pads[note].p : { x: REST[h][0], y: REST[h][1], ry: 0 };
    // Fingertip lands just below the number
    const x = p.x, y = p.y + (note ? p.ry * .36 : 0);
    const ax = h === 'L' ? -105 : 105;
    const ang = Math.max(-38, Math.min(38, Math.atan2(x - ax, 270 - y) * 180 / Math.PI));
    // Put the finger that does the work on the pad: thumb or index
    const side = h === 'L' ? 1 : -1, byThumb = !!note && thumb(note);
    const [fx, fy] = byThumb ? [side * THUMB_TIP[0] * .92, THUMB_TIP[1] * .92] : [0, 0];
    const a = ang * Math.PI / 180;
    const dx = 1.1 * (fx * Math.cos(a) - fy * Math.sin(a)), dy = 1.1 * (fx * Math.sin(a) + fy * Math.cos(a));
    this.hands[h].style.transform = `translate(${x - dx}px, ${y - dy}px) rotate(${ang}deg)`;
    const tip = this.hands[h].querySelector('.tip');
    tip.setAttribute('cx', byThumb ? THUMB_TIP[0] : 0); tip.setAttribute('cy', byThumb ? THUMB_TIP[1] : 7);
  }

  /** Show what to do now (ev) and send each hand to where it is needed next. */
  focus(ev, ahead = {}) {
    this.now = ev;
    for (const n in this.pads) {
      const c = this.pads[n].g.classList;
      c.toggle('L', ev?.L === n); c.toggle('R', ev?.R === n);
      this.pads[n].text.classList.toggle('on', ev?.L === n || ev?.R === n);
    }
    for (const h of ['L', 'R']) {
      if (!this.hands) break;
      const c = this.hands[h].classList;
      c.toggle('active', !!ev?.[h]);
      c.toggle('waiting', !ev?.[h]);
      this.moveHand(h, ev?.[h] ?? ahead[h]);
    }
    const both = ev?.L && ev?.R;
    this.bond.classList.toggle('on', !!both);
    if (both) {
      const a = this.pads[ev.L].p, b = this.pads[ev.R].p;
      for (const [k, v] of Object.entries({ x1: a.x, y1: a.y, x2: b.x, y2: b.y })) this.bond.setAttribute(k, v);
    }
    this.closing(null);
  }

  /** 0 = far off, 1 = strike now. null hides the ring. */
  closing(x) {
    for (const n in this.pads) {
      const { ring, p } = this.pads[n];
      const on = x !== null && this.now && (this.now.L === n || this.now.R === n);
      ring.style.opacity = on ? Math.min(1, .15 + x * 1.1) : 0;
      if (on) {
        const grow = (1 - x) * 38;
        ring.setAttribute('rx', p.rx + grow); ring.setAttribute('ry', p.ry + grow);
      }
    }
  }

  strike(ev) {
    for (const h of ['L', 'R']) if (ev[h]) { this.ripple(ev[h], h); this.tapHand(h); }
  }
  tapHand(h) {
    this.hands?.[h].firstElementChild.animate(
      [{ transform: 'scale(1.1) translateY(7px)' }, { transform: 'scale(.95) translateY(0)', offset: .3 }, { transform: 'scale(1.1) translateY(7px)' }],
      { duration: 260, easing: 'ease-out' });
  }
  ripple(n, cls = '') {
    const { p } = this.pads[n];
    for (const [delay, k] of [[0, 1.75], [130, 2.3]]) {
      const w = el('g', { transform: `translate(${p.x} ${p.y}) rotate(${p.rot})` }, this.fx);
      const e = el('ellipse', { rx: p.rx, ry: p.ry, class: 'ripple ' + cls }, w);
      e.animate([{ transform: 'scale(.9)', opacity: .9 }, { transform: `scale(${k})`, opacity: 0 }],
        { duration: 950, delay, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'both' }).onfinish = () => w.remove();
    }
  }

  rest() { this.focus(null); }
  destroy() { this.svg.remove(); }
}
