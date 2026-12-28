import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNES, MIDI, buildSequence, buildPlan } from '../public/js/tunes.js';

const NAME = { D: 'd', 1: 'A,', 2: 'Bb,', 3: 'C', 4: 'D', 5: 'E', 6: 'F', 7: 'G', 8: 'A' };
const tune = id => TUNES.find(t => t.id === id);
// Melody = the highest note of each moment
const melody = id => buildSequence(tune(id), 'all').events.map(e => {
  const top = [e.L, e.R].filter(Boolean).sort((a, b) => MIDI[b] - MIDI[a])[0];
  return NAME[top] + (e.dur === 1 ? '' : e.dur);
}).join(' ');

test('every stroke is a real pad, and both hands never share one', () => {
  for (const t of TUNES) for (const e of buildSequence(t, 'all').events) {
    assert.ok(e.L || e.R);
    for (const h of ['L', 'R']) if (e[h]) assert.ok(MIDI[e[h]], `${t.id} ${e[h]}`);
    assert.notEqual(e.L, e.R);
  }
});

test('notes struck together are never harsh', () => {
  for (const t of TUNES) for (const e of buildSequence(t, 'all').events) if (e.L && e.R) {
    const i = Math.abs(MIDI[e.L] - MIDI[e.R]) % 12;
    assert.ok(![1, 2, 6, 10, 11].includes(i), `${t.id}: ${e.L}+${e.R}`);
  }
});

test('hands stay on their own side, except the left reaching for 7', () => {
  for (const t of TUNES) for (const e of buildSequence(t, 'all').events) {
    if (e.R && e.R !== 'D') assert.ok(e.R % 2 === 1, `${t.id} R${e.R}`);
    if (e.L && e.L !== 'D') assert.ok(e.L % 2 === 0 || e.L === '7', `${t.id} L${e.L}`);
  }
});

test('songs carry the right melody', () => {
  assert.equal(melody('ode'), 'E E F G G F E D C C D E E1.5 D0.5 D2 E E F G G F E D C C D E D1.5 C0.5 C2');
  assert.equal(melody('star'), 'C C G G A A G2 F F E E D D C2 G G F F E E D2 G G F F E E D2 C C G G A A G2 F F E E D D C2');
  const a = 'F F F G A2 G2 F A G G F4';
  assert.equal(melody('clair'), `${a} ${a} G G G G D2 D2 G F E D C4 ${a}`);
  assert.equal(melody('home'), 'E1.5 G0.5 G2 E1.5 D0.5 C2 D1.5 E0.5 G1.5 E0.5 D4 E1.5 G0.5 G2 E1.5 D0.5 C2 D1.5 E0.5 D1.5 C0.5 C4');
  // Holst's "Cranham", moved from F to C so that it fits the pan
  const open = 'E1.5 F0.5 G E D2 C2', close = 'D E D1.5 C0.5 C4';
  assert.equal(melody('midwinter'), `${open} D1.5 E0.5 D A, D4 ${open} ${close} F1.5 E0.5 F G A2 E2 G E D C D4 ${open} ${close}`);
  const bridge = 'G1.5 A0.5 G F E F G2';
  assert.equal(melody('london'), `${bridge} D E F2 E F G2 ${bridge} D2 G2 E C3`);
  const jingle = 'E E E2 E E E2 E G C1.5 D0.5 E4 F F F1.5 F0.5 F E E E0.5 E0.5';
  assert.equal(melody('jingle'), `${jingle} E D D E D2 G2 ${jingle} G G F D C4`);
  assert.equal(melody('saints'), 'C E F G5 C E F G5 C E F G2 E2 C2 E2 D5 E E D C3 C E2 G2 G G F4 E F G2 E2 C2 D2 C4');
  const mood = 'G E D C D E G E D C D0.5 E0.5 D0.5 E0.5 G E G A E A G E D C3';
  assert.equal(melody('morning-mood'), `${mood} ${mood}`);
});

test('a mirrored pan swaps the hands and nothing else', () => {
  for (const t of TUNES) {
    const a = buildSequence(t, 'all').events, b = buildSequence(t, 'all', true).events;
    a.forEach((e, i) => { assert.equal(e.L, b[i].R); assert.equal(e.R, b[i].L); });
  }
});

test('plans finish on the whole tune', () => {
  for (const t of TUNES) assert.equal(buildPlan(t).at(-1).sel, 'all');
});
