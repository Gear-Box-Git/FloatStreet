import { expect } from 'vitest';
import { playQuest } from '../support/quests';
import { add, outside, plain, within } from './_hands';
import type { Play } from '../support/play';

const perch = (p: Play) => { const t = add(p, 'side-table', 'deck', 7, 11.4, { look: plain('coral') }); add(p, 'cooking-pot', 'deck', 0, 0, { on: t }); };
playQuest('gull-lodger', {
  roof: [
    { say: ['roof'], make: (p) => outside(p, { roofLook: plain('rose') }), also: 'all that pink' },
    { say: ['roof'], make: (p) => outside(p, { roofLook: { ...plain('navy', 'check'), c: ['navy', 'white', 'white'] } }), also: 'sideways' },
  ],
  deck: [
    { say: ['deck'], make: within(250, perch), also: 'coral table' },
    { say: ['deck'], make: within(250, (p) => { perch(p); add(p, 'floor-lamp', 'deck', 8, 11.4); }), also: 'its own lamp' },
  ],
  terms: [
    { say: ['terms', 'quiet'], also: ['small print', 'building up'] },
    { say: ['terms', 'rent'], also: 'whose spoons', then: (p) => expect(p.s.facts['gull-lodger.clause']).toBe('rent') },
    { say: ['terms', 'look'], also: 'I miss the look' },
  ],
});
