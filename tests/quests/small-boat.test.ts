import { expect } from 'vitest';
import { deck, inRoom, playQuest } from '../support/quests';
import type { Play } from '../support/play';
import type { GameState } from '@/core/types';
import { look } from '@/data/palette';
import { scenes } from '@/quests/contracts';
import { act, add, dress, find, onto, paint } from './hands';

const table = (p: Play) => { const t = add(p, 'home', 'side-table', deck, 6, 11); add(p, 'home', 'dining-chair', deck, 5.4, 11, { rot: Math.PI / 2, look: look('coral') }); return t; };
playQuest('small-boat-1', {
  table: [
    { say: ['table'], make: (p) => { onto(p, 'home', table(p), 'table-lamp'); }, also: ['coral chair', 'by a lamp'], then: (p) => { expect(p.s.facts['finnoda.soup']).toBe('table'); expect(p.s.residents.finn.bonds.oda.love).toBeGreaterThan(10); } },
    { say: ['table'], make: (p) => { onto(p, 'home', table(p), 'cooking-pot'); }, also: 'looked at the cooking pot' },
  ],
  dress: [
    { say: ['dress'], make: (p) => { dress(p, 'finn', 'party', 'top', 'top-shirt', 'plum'); dress(p, 'finn', 'party', 'coat', 'coat-blazer', 'cream'); }, also: 'come out in my plum', then: (p) => expect(p.s.residents.finn.wearing).toBe('everyday') },
    { say: ['dress'], make: (p) => { dress(p, 'finn', 'party', 'hat', 'hat-sunhat', 'sand'); dress(p, 'finn', 'party', 'top', 'top-shirt', 'lagoon'); }, also: 'all that turquoise' },
  ],
  spoons: [{ say: ['spoons'], also: ['string in it', 'This one’s mine'] }],
});

const was = (facts: GameState['facts']) => (s: GameState) => { Object.assign(s.facts, facts); };
const oda = 'oda-house', supper = was({ 'finnoda.soup': 'table', 'finnoda.seat': 'coral chair' });
/** Oda's bed moves along to let a door through. One bedside cabinet moves with it, and the other goes by the wall. */
const bedAlong = (p: Play) => {
  const room = inRoom('oda.bed'), h = p.s.houses[oda], [a, b] = Object.values(h.items).filter((i) => i.def === 'nightstand');
  for (const [id, x, z] of [[b.id, 3.7, 3.7], [find(p, oda, 'bed-double'), 3.1, 1.15], [a.id, 1.98, 0.3]] as const) act(p, 'item.move', { house: oda, item: id, at: room, x, z, y: 0, rot: 0 });
};
playQuest('small-boat-2', {
  corner: [
    { say: ['corner'], before: supper, make: (p) => { add(p, oda, 'armchair', inRoom('oda.kitchen'), 0.65, 1.4, { rot: Math.PI / 2, look: look('navy') }); add(p, oda, 'floor-lamp', inRoom('oda.kitchen'), 4.6, 1.6, { look: look('brick') }); add(p, oda, 'picture-abstract', inRoom('oda.kitchen'), 0, 1.4, { wall: 'w', y: 1.5, rot: Math.PI / 2 }); }, also: ['that coral chair', 'A corner’s plenty', 'every hour', 'All that navy'], then: (p) => { expect(p.s.facts['finnoda.live']).toBe('together'); expect(p.s.residents.finn.home).not.toBe(oda); } },
    { say: ['corner'], before: was({ 'finnoda.soup': 'dress', 'finnoda.colour': 'plum' }), make: (p) => { bedAlong(p); act(p, 'room.add', { house: oda, def: 'study', furnished: true, id: 'finns', x: 1, z: 0, rot: 1, level: 0, raised: true }); act(p, 'room.style', { house: oda, room: 'finns', part: 'wall', look: look('navy') }); paint(p, oda, find(p, oda, 'desk-chair', 'finns'), look('brick')); }, also: ['To post a letter', 'A whole room', 'just bobbing'] },
  ],
  lights: [
    { say: ['lights'], before: was({ 'finnoda.soup': 'spoons' }), make: (p) => { add(p, oda, 'floor-lamp', deck, 8.8, 9.6, { look: look('sun') }); add(p, 'home', 'floor-lamp', deck, 11.5, 10.8, { look: look('sun') }); }, also: ['four spoons', 'Two yellow lights'], then: (p) => expect(p.s.facts['finnoda.live']).toBe('apart') },
    { say: ['lights'], before: supper, make: (p) => { add(p, oda, 'floor-lamp', deck, 8.8, 9.6, { look: look('rose') }); add(p, 'home', 'floor-lamp', deck, 11.5, 10.8); }, also: 'Mine’s pink and his is cream' },
  ],
  argue: [{ say: ['argue'], before: supper, also: ['A bit.', 'doing it again on Thursday'] }],
});

const doors = (how: string) => was({ 'finnoda.soup': 'table', 'finnoda.doors': how, 'finnoda.live': how === 'corner' ? 'together' : 'apart' });
const hearts = (p: Play) => { for (const [a, b] of [['finn', 'oda'], ['oda', 'finn']]) expect(p.s.residents[a].bonds[b].love).toBeGreaterThanOrEqual(50); expect(p.said.some((l) => /^(finn|oda): .*[Yy]e?s\.|So do I/.test(l)), 'the vows').toBe(true); for (let i = 0; i < 2; i++) scenes.get('small-boat-wedding').settle(p.game); expect([...p.game.actors.values()].every((a) => !a.held)).toBe(true); };
const crowd = (p: Play) => { add(p, 'home', 'bench', deck, 5, 11.2); add(p, 'home', 'bench', deck, 9.8, 11.2); add(p, 'home', 'stool', deck, 11.6, 11.2); };
// As the first two parts leave them.
const fond = (s: GameState) => { for (const [a, b] of [['finn', 'oda'], ['oda', 'finn']]) s.residents[a].bonds[b] = { like: 30, love: 32, met: true }; };
playQuest('small-boat-3', {
  match: [
    { say: ['match'], before: doors('corner'), make: (p) => { dress(p, 'finn', 'party', 'coat', 'coat-blazer', 'cream'); dress(p, 'oda', 'party', 'dress', 'dress-slip', 'cream'); }, also: ['measure my hall', 'Both of us in cream', 'both bowls'], then: (p) => { hearts(p); expect(p.s.residents.finn.home).toBe(oda); expect(p.s.residents.oda.wearing).toBe('everyday'); expect(p.s.recipes['gift.small-boat']).toBeTruthy(); } },
    { say: ['match'], before: doors('lights'), make: (p) => { dress(p, 'finn', 'party', 'top', 'top-shirt', 'blue', 'dots'); dress(p, 'oda', 'party', 'scarf', 'scarf-knit', 'lemon', 'dots'); }, also: ['left it on so', 'see the join', 'saying goodnight'], then: (p) => { hearts(p); expect(p.s.residents.finn.home).not.toBe(oda); } },
  ],
  deck: [
    { say: ['deck'], before: doors('argue'), make: (p) => { crowd(p); add(p, 'home', 'floor-lamp', deck, 7.4, 11.2); paint(p, 'home', find(p, 'home', 'planter-box', 'deck'), look('white', 'rose', 'fern')); }, also: ['letterbox', 'Seats for five', 'bright square', 'thirty years'], then: hearts },
    { say: ['deck'], before: doors('corner'), make: (p) => { crowd(p); add(p, 'home', 'stool', deck, 7.4, 11.2); for (const d of ['planter-box', 'plant-spiky']) paint(p, 'home', find(p, 'home', d, 'deck'), look('white', 'rose', 'fern')); }, also: ['Seats for six', 'nothing but elbows'], then: hearts },
  ],
  ferry: [{ say: ['ferry'], before: doors('lights'), also: ['before the second buoy', 'We held hands'], then: hearts }],
}, fond);
