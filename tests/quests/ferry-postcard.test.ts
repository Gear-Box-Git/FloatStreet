import { playQuest, deck, owns } from '../support/quests';
import { look } from '@/data/palette';
import { add, find, outside, top } from './hands-a';

playQuest('ferry-postcard', {
  paint: [
    { say: ['paint'], before: owns('porch:porch-pergola'), make: (p) => outside(p, { sidingLook: look('red', 'white', 'white'), porch: 'porch-pergola' }), also: ['that red', 'the porch was a mistake'] },
    { say: ['paint'], before: owns('siding:siding-shake'), make: (p) => outside(p, { siding: 'siding-shake', sidingLook: look('mint', 'white', 'white'), hullLook: look('teal', 'white', 'soot') }), also: ['that mint', 'saw the hull'] },
  ],
  green: [
    { say: ['green'], make: (p) => { add(p, 'home', 'tree-pot', deck, 7, 11); add(p, 'home', 'plant-spiky', deck, 5, 11); add(p, 'home', 'planter-box', deck, 11, 11); }, also: 'behind the tree' },
    { say: ['green'], make: (p) => { const t = find(p, 'home', 'coffee-table'), out = Object.values(p.s.houses.home.items).find((i) => i.def === t.def && i.at.kind === 'deck')!; for (const x of [-0.35, 0, 0.35]) top(p, 'home', 'flower-pot', out.id, x); }, also: 'isn’t in a pot' },
  ],
  row: [{ say: ['row'], also: 'going up' }],
});
