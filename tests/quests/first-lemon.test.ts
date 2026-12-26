import { expect } from 'vitest';
import { playQuest } from '../support/quests';
import { dress, hands, helped, order, stand, top, was } from './hands-b';
import type { Play } from '../support/play';

const love = (p: Play, a: string, b: string) => p.s.residents[a].bonds[b]?.love ?? 0;
const sweet = (yes: boolean) => (p: Play) => { expect(p.s.facts['lemon.sweet'] === true).toBe(yes); for (const [a, b] of [['theo', 'noor'], ['noor', 'theo']]) if (yes) expect(love(p, a, b)).toBeGreaterThanOrEqual(50); else expect(love(p, a, b)).toBe(0); };

playQuest('first-lemon-1', {
  deck: [{ say: ['deck'], make: hands((p) => { stand(p, 'planter-box', 'deck', 8, 11, ['white', 'violet', 'fern']); stand(p, 'planter-box', 'deck', 6, 11); stand(p, 'plant-spiky', 'deck', 11.8, 6); }), also: ['out of your window', 'straight to the violet'], before: was({ 'lemon.end': 'window' }) }],
  bee: [
    { say: ['bee'], make: hands((p) => { dress(p, 'theo', 'hat', 'hat-sunhat', 'rose'); dress(p, 'theo', 'top', 'top-tee', 'sun', 'stripe'); dress(p, 'theo', 'scarf', 'scarf-knit', 'coral'); }), also: ['very decent', 'landed on my stripes'], before: was({ 'lemon.end': 'deck' }) },
    { say: ['bee'], make: hands((p) => { dress(p, 'theo', 'hat', 'hat-sunhat', 'rose', 'dots'); dress(p, 'theo', 'scarf', 'scarf-knit', 'coral'); }), also: 'my pink hat' },
  ],
  brush: [{ say: ['brush'], also: ['Odyssey', 'the horizon'], before: was({ 'lemon.end': 'oda' }) }],
}, helped(12));

const six = (place: string, x: number, z: number) => hands((p) => { const t = stand(p, 'dining-table', place, x, z); top(p, 'flower-pot', t); for (const [i, dx] of [-1.2, -0.4, 0.4, 1.2, -0.8, 0.8].entries()) stand(p, 'stool', place, x + dx, z + (i < 4 ? 1 : -1)); });
playQuest('first-lemon-2', {
  table: [
    { say: ['hers', 'table'], make: six('deck', 8, 10.6), also: ['like an aunt', 'out on the deck', 'just an expression'], before: was({ 'lemon.flower': 'deck' }) },
    { say: ['fair', 'table'], make: hands((p) => { const t = Object.values(p.s.houses.home.items).find((i) => i.def === 'dining-table')!; stand(p, 'stool', 'home.kitchen', t.x - 1.2, t.z); stand(p, 'stool', 'home.kitchen', t.x + 1.2, t.z); top(p, 'book-mug', t.id, 0.45); }), also: ['through the kitchen', 'not a list person'] },
  ],
  judge: [
    { say: ['hers', 'judge'], make: hands((p) => { dress(p, 'oda', 'coat', 'coat-reefer', 'soot'); dress(p, 'oda', 'hat', 'hat-beanie', 'white'); }), also: ['put the hat back on', 'all that black', 'wait the longest'], before: was({ 'lemon.flower': 'bee' }) },
    { say: ['fair', 'judge'], make: hands((p) => { dress(p, 'oda', 'dress', 'dress-slip', 'orange'); dress(p, 'oda', 'scarf', 'scarf-knit', 'red'); }), also: 'came in orange' },
  ],
  truth: [{ say: ['fair', 'truth'], also: ['my chin', 'the same whale'], before: was({ 'lemon.flower': 'brush' }), then: (p) => expect(p.s.facts['lemon.noor']).toBe('fair') }],
}, was({ 'lemon.flower': 'deck' }));

const kin = (place: string, x: number, z: number, def: string) => hands((p) => { for (const i of [0, 1, 2]) stand(p, def, place, x + i, z, ['cream', 'lilac', 'fern']); stand(p, 'stool', place, x + 1, z + 1); });
playQuest('first-lemon-3', {
  tart: [
    { say: ['tart'], make: hands((p) => { dress(p, 'theo', 'top', 'top-shirt', 'plum', null, 'everyday'); dress(p, 'noor', 'hat', 'hat-hijab', 'plum'); }), also: ['It’s pencil', 'by weight', 'both in plum', 'I noticed'], before: was({ 'lemon.noor': 'kind', 'lemon.slices': 'table' }), then: sweet(true) },
    { say: ['tart'], make: hands((p) => { dress(p, 'theo', 'scarf', 'scarf-knit', 'coral'); dress(p, 'noor', 'top', 'top-jumper', 'coral'); }), also: ['cake tin', 'both in coral', 'towards yourself'], then: sweet(false) },
  ],
  plant: [
    { say: ['plant'], make: kin('deck', 6, 11, 'planter-box'), also: ['a chart', 'among the lilac', 'one bun', 'I noticed'], before: was({ 'lemon.noor': 'kind', 'lemon.slices': 'judge' }), then: sweet(true) },
    { say: ['plant'], make: hands((p) => { const t = Object.values(p.s.houses.home.items).find((i) => i.def === 'coffee-table' && i.at.kind === 'room')!; order(p, 'item.store', { house: 'home', item: Object.values(p.s.houses.home.items).find((i) => i.on === t.id)!.id }); for (const dx of [-0.36, 0.33]) top(p, 'flower-pot', t.id, dx, ['cream', 'teal', 'fern']); stand(p, 'plant-spiky', 'home.living', 4, 2.8, ['teal', 'fern', 'white']); stand(p, 'stool', 'home.living', 3.5, 2.6); }), also: ['in the living room', 'all in teal'] },
  ],
  leave: [{ say: ['leave'], also: ['just nod', 'go home quieter', 'towards yourself'], before: was({ 'lemon.slices': 'truth' }), then: sweet(false) }],
}, was({ 'lemon.noor': 'fair', 'lemon.slices': 'table' }));
