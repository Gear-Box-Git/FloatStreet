import { playQuest, owns } from '../support/quests';
import { add, outside, plain, within } from './_hands';
import type { Play } from '../support/play';

const house = 'oda-house';
const rugs = (p: Play) => { for (const x of [1.6, 8.3]) add(p, 'rug-check', 'deck', x, 9.9, { house, look: plain('coral') }); add(p, 'coffee-table', 'deck', 8.3, 9.9, { house }); };
playQuest('oda-nine', {
  inside: [
    { say: ['inside'], make: within(0, (p) => { for (const [x, z] of [[1.2, 2.2], [1.2, 2.9], [3.6, 2.2], [3.6, 2.9], [2.4, 3.7]]) add(p, 'stool', 'oda.kitchen', x, z, { house }); }), also: ['chairs for four', 'speaking terms'] },
    { say: ['inside'], make: within(0, (p) => { add(p, 'stool', 'oda.kitchen', 1.2, 2.4, { house }); add(p, 'armchair', 'oda.bed', 0.6, 3.4, { house }); add(p, 'side-table', 'oda.bed', 1.5, 3.4, { house }); add(p, 'sofa-three', 'oda.bed', 2.8, 3.4, { house }); }), also: 'an argument' },
  ],
  picnic: [
    { say: ['picnic'], make: within(0, (p) => { rugs(p); add(p, 'tree-pot', 'deck', 1, 8, { house }); }), also: ['coral rug', 'By name'] },
    { say: ['picnic'], before: owns('porch:porch-gable'), make: within(0, (p) => { rugs(p); outside(p, { porch: 'porch-gable' }, house); }), also: 'It didn’t dare' },
  ],
  sittings: [{ say: ['sittings'], also: ['all three, then', 'sat on them'] }],
});
