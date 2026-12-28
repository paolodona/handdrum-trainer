// Every tune is ONE sequence of moments. A moment is a right stroke, a left
// stroke, or both together. There are never separate left and right parts.
//
// Notation: "R1" right hand on pad 1, "LD" left hand on the ding,
// "R1+L4" both at once, ":2" = lasts two beats (default is one).
//
// Hands are written for a pan with 1 in front of you, 2 left, 3 right, and so on
// up to 8 at the far side: odd pads right hand, even pads left hand.
// The app swaps them automatically for a mirrored pan.

export const NOTES = ['D', '1', '2', '3', '4', '5', '6', '7', '8'];
export const MIDI = { D: 50, 1: 57, 2: 58, 3: 60, 4: 62, 5: 64, 6: 65, 7: 67, 8: 69 };
export const freq = n => 440 * 2 ** ((MIDI[n] - 69) / 12);

export const TUNES = [
  // ---- First strokes -------------------------------------------------------
  {
    id: 'hello', group: 'First strokes', name: 'Hello, ding', bpm: 60,
    about: 'One hand, then the other, on the big note in the middle.',
    tip: 'Tap and bounce straight off, then let it ring.',
    phrases: ['RD:2 LD:2 RD:2 LD:2'],
  },
  {
    id: 'back-and-forth', group: 'First strokes', name: 'Back and forth', bpm: 66,
    about: 'Your hands take turns. Neither one has to move.',
    tip: 'Let each hand hover over its own pad.',
    phrases: ['R1 L4 R1 L4', 'R3 L6 R3 L6'],
  },
  {
    id: 'both', group: 'First strokes', name: 'Both at once', bpm: 60,
    about: 'Two hands, one sound. Lift together, land together.',
    tip: 'Breathe in as your hands lift, out as they land.',
    phrases: ['R1+L4:2 R1+L4:2', 'R3+L6:2 R3+L6:2', 'R5+L8:2 R3+L6:2'],
  },
  {
    id: 'three-moves', group: 'First strokes', name: 'The three moves', bpm: 66,
    about: 'Right, left, together. Every tune here is made of these.',
    tip: 'Say it out loud as you play: right, left, together.',
    phrases: ['R1 L4 R1+L4:2', 'L4 R1 R1+L4:2', 'R3 L6 R3+L6:2'],
  },
  {
    id: 'staircase', group: 'First strokes', name: 'The staircase', bpm: 66,
    about: 'Climb all eight pads and come back. The pan takes turns for you.',
    tip: 'A zigzag that climbs away from you: right, left, right, left.',
    phrases: ['R1 L2 R3 L4', 'R5 L6 R7 L8:2', 'L8 R7 L6 R5', 'L4 R3 L2 R1:2'],
  },

  // ---- Mellow patterns -----------------------------------------------------
  {
    id: 'morning-mist', group: 'Mellow patterns', name: 'Morning Mist', bpm: 84,
    about: 'Your right hand stays on one pad. Only the left hand travels.',
    tip: 'The right hand is your heartbeat. Keep it soft.',
    phrases: ['LD R1 L4 R1', 'L6 R1 L4 R1', 'L8 R1 L6 R1', 'L4 R1 LD+R1:2'],
  },
  {
    id: 'still-water', group: 'Mellow patterns', name: 'Still Water', bpm: 80,
    about: 'Three slow steps, then both hands land together and rest.',
    tip: 'The start is always the same. Only the landing changes.',
    phrases: ['LD R1 L4 R1+L6:3', 'LD R1 L4 R3+L6:3', 'LD R1 L4 R3+L8:3', 'LD R1 L6 R1+L4:3'],
  },
  {
    id: 'four-lanterns', group: 'Mellow patterns', name: 'Four Lanterns', bpm: 80,
    about: 'One movement in four places: together, right, left, right.',
    tip: 'In the last part your left hand reaches across the top to 7.',
    phrases: ['RD+L6 R1 L4 R1', 'RD+L2 RD L4 RD', 'R1+L6 R3 L8 R3', 'R3+L7 R5 L7 R5'],
  },
  {
    id: 'moonrise', group: 'Mellow patterns', name: 'Moonrise', bpm: 72,
    about: 'A slow melody floating over the ding.',
    tip: 'Leave the long notes alone. The ringing is part of the tune.',
    phrases: [
      'RD+L8:2 R7 L6 R5:2 L4:2',
      'RD+L6:2 R5 L4 R1+L4:4',
      'RD+L2:2 R3 L4 R1+L6:2 R5 L4',
      'R3:2 L2:2 RD+L4:4',
    ],
  },

  // ---- Songs you know (all public domain) ----------------------------------
  {
    id: 'ode', group: 'Songs you know', name: 'Ode to Joy', by: 'Beethoven', bpm: 72,
    about: 'Slow and warm. The melody walks up and down neighbouring pads.',
    tip: 'Five small pieces, and the first three come round twice.',
    phrases: ['R5 R5 L6 R7', 'LD+R7 L6 R5 L4', 'R3 R3 L4 R5', 'R5:1.5 L4:.5 RD+L4:2', 'L4:1.5 R3:.5 R3:2'],
    order: [0, 1, 2, 3, 0, 1, 2, 4],
  },
  {
    id: 'star', group: 'Songs you know', name: 'Little Star', by: 'Traditional', bpm: 72,
    about: 'The lullaby everyone knows, with a soft low note underneath.',
    tip: 'Left hand sings the high notes, right hand adds the low ones.',
    phrases: [
      'R3 R3 R3+L7 L7 R3+L8 L8 R3+L7:2',
      'R1+L6 L6 R5 R5 RD+L4 L4 R3:2',
      'R3+L7 L7 R1+L6 L6 R5 R5 RD+L4:2',
    ],
    order: [0, 1, 2, 2, 0, 1],
  },
  {
    id: 'clair', group: 'Songs you know', name: 'Au Clair de la Lune', by: 'Traditional French', bpm: 76,
    about: 'A quiet song by moonlight.',
    tip: 'The last piece is the staircase again, walking down.',
    phrases: [
      'R1+L6 L6 L6 R7 R3+L8:2 R7:2',
      'R1+L6 L8 R7 R7 R1+L6:4',
      'LD+R7 R7 R7 R7 RD+L4:2 L4:2',
      'R7 L6 R5 L4 R3:4',
    ],
    order: [0, 1, 0, 1, 2, 3, 0, 1],
  },
  {
    id: 'home', group: 'Songs you know', name: "Goin' Home", by: 'Dvořák', bpm: 60,
    about: 'The great slow melody from the New World Symphony.',
    tip: 'Long, short, long. Do not rush the short one.',
    phrases: [
      'R5:1.5 L7:.5 R3+L7:2',
      'R5:1.5 L4:.5 R3:2',
      'RD+L4:1.5 R5:.5 L7:1.5 R5:.5 RD+L4:4',
      'RD+L4:1.5 R5:.5 L4:1.5 R3:.5 R3:4',
    ],
    order: [0, 1, 2, 0, 1, 3],
  },
  {
    id: 'midwinter', group: 'Songs you know', name: 'In the Bleak Midwinter', by: 'Holst', bpm: 66,
    about: 'A hushed winter carol, and the longest tune here.',
    tip: 'The opening piece comes round three times.',
    phrases: [
      'R5:1.5 L6:.5 R7 R5 RD+L4:2 R3:2',
      'RD+L4:1.5 R5:.5 L4 R1 RD+L4:4',
      'L4 R5 L4:1.5 R3:.5 R3:4',
      'R1+L6:1.5 R5:.5 L6 R7 R3+L8:2 R5:2',
      'R7 R5 L4 R3 RD+L4:4',
    ],
    order: [0, 1, 0, 2, 3, 4, 0, 2],
  },
];

export function parsePhrase(text, mirror = false) {
  return text.trim().split(/\s+/).map(tok => {
    const [strokes, dur] = tok.split(':');
    const ev = { dur: dur ? Number(dur) : 1 };
    for (const s of strokes.split('+')) {
      const hand = mirror ? (s[0] === 'R' ? 'L' : 'R') : s[0];
      ev[hand] = s[1];
    }
    return ev;
  });
}

/** sel is 'all' (whole tune, in song order) or [from, to] phrase indexes. */
export function buildSequence(tune, sel, mirror = false) {
  const idx = sel === 'all'
    ? (tune.order ?? tune.phrases.map((_, i) => i))
    : tune.phrases.map((_, i) => i).filter(i => i >= sel[0] && i <= sel[1]);
  const events = [];
  let t = 0;
  for (const phrase of idx) {
    parsePhrase(tune.phrases[phrase], mirror).forEach((ev, i) => {
      events.push({ ...ev, t, phrase, first: i === 0 });
      t += ev.dur;
    });
  }
  return { events, total: t };
}

/** Guided route: learn a piece, join it to what came before, then the whole. */
export function buildPlan(tune) {
  const plan = [];
  const n = tune.phrases.length;
  for (let i = 0; i < n; i++) {
    const one = n === 1 ? 'all' : [i, i];
    plan.push({ mode: 'watch', sel: one }, { mode: 'step', sel: one }, { mode: 'loop', sel: one, speed: 40 });
    if (i > 0 && i < n - 1) plan.push({ mode: 'loop', sel: [0, i], speed: 40 });
  }
  if (n > 1) plan.push({ mode: 'step', sel: 'all' }, { mode: 'loop', sel: 'all', speed: 40 });
  plan.push({ mode: 'loop', sel: 'all', speed: 60 }, { mode: 'memory', sel: 'all' }, { mode: 'loop', sel: 'all', speed: 80 });
  return plan;
}
