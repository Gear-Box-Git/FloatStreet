import { expect } from 'vitest';
import { deck, inRoom, playQuest } from '../support/quests';
import type { Play } from '../support/play';
import type { GameState } from '@/core/types';
import { look } from '@/data/palette';
import { act, add, dress, find, onto, paint } from './hands';

const was = (facts: GameState['facts']) => (s: GameState) => { Object.assign(s.facts, facts); };
const oda = 'oda-house', bed = inRoom('home.bed');

playQuest('page-300-1', {
  study: [
    { say: ['study'], make: (p) => { add(p, 'home', 'desk', bed, 2.9, 3.65, { rot: Math.PI }); add(p, 'home', 'stool', bed, 2.9, 3.05); }, also: 'It’s blue. It’s very good' },
    // A room for it, once there is space for one more.
    { say: ['study'], before: (s) => { s.houses.home.raft = { w: 16, d: 14, maxRooms: 6 }; }, make: (p) => { act(p, 'room.add', { house: 'home', def: 'study', furnished: false, id: 'study', x: 8, z: 1, rot: 0, level: 0, raised: false }); add(p, 'home', 'desk', inRoom('study'), 1.7, 3.6, { rot: Math.PI }); add(p, 'home', 'stool', inRoom('study'), 1.7, 3); }, also: 'wrote “Chapter One”' },
  ],
  coat: [
    { say: ['coat'], make: (p) => { dress(p, 'ellis', 'cold', 'coat', 'coat-reefer', 'slate'); dress(p, 'ellis', 'cold', 'hat', 'hat-sunhat', 'slate'); }, also: ['in that grey coat', 'forty-one pages'], then: (p) => { expect(p.s.facts['page.where']).toBe('coat'); expect(p.s.residents.ellis.wearing).toBe('everyday'); } },
    { say: ['coat'], make: (p) => { dress(p, 'ellis', 'cold', 'coat', 'coat-reefer', 'orange'); dress(p, 'ellis', 'cold', 'hat', 'hat-beanie', 'ink'); }, also: 'follow anybody in that orange' },
  ],
  ferry: [{ say: ['ferry'], also: 'quite a long pause' }],
});

const hers = (p: Play, x: number, z: number) => { const id = Object.values(p.s.houses[oda].items).find((i) => i.def === 'dining-chair' && i.at.kind === 'room')!.id; act(p, 'item.move', { house: oda, item: id, at: deck, x, z, y: 0, rot: 0 }); };
playQuest('page-300-2', {
  reading: [
    { say: ['reading'], before: was({ 'page.where': 'study' }), make: (p) => { for (const x of [5.9, 6.9, 7.9]) hers(p, x, 9.6); add(p, oda, 'floor-lamp', deck, 8.7, 8.7, { look: look('coral') }); }, also: ['I’m the wall', 'by that coral lamp', 'Two boats stopped'] },
    { say: ['reading'], before: was({ 'page.where': 'coat' }), make: (p) => { for (const x of [0.6, 1.3, 2]) add(p, oda, 'stool', inRoom('oda.bed'), x, 3.6); add(p, oda, 'floor-lamp', inRoom('oda.bed'), 2.7, 3.6); }, also: ['gull near a sandwich', 'so had the chewing'] },
  ],
  disguise: [{ say: ['disguise'], before: was({ 'page.where': 'ferry' }), make: (p) => { dress(p, 'oda', 'work', 'hat', 'hat-sunhat', 'sage'); dress(p, 'oda', 'work', 'coat', 'coat-blazer', 'cream'); dress(p, 'oda', 'work', 'top', 'top-shirt', 'white'); }, also: ['stopped, and will not', 'in that green hat', '“Perhaps.”'], then: (p) => expect(p.s.residents.oda.wearing).toBe('everyday') }],
  owls: [{ say: ['owls'], before: was({ 'page.where': 'ferry' }), also: ['annoyingly good', 'nineteen'] }],
});

playQuest('page-300-3', {
  launch: [{ say: ['launch'], before: was({ 'page.where': 'study', 'page.owls': 'reading' }), make: (p) => {
    onto(p, 'home', find(p, 'home', 'coffee-table', 'deck'), 'book-mug'); add(p, 'home', 'floor-lamp', deck, 3.6, 11.3); add(p, 'home', 'bench', deck, 5.4, 11.2); add(p, 'home', 'bench', deck, 9.8, 11.2);
  }, also: ['Mostly Oda’s', 'I said what I saw', 'dedicated it to a wall'], then: (p) => expect(p.s.recipes['gift.page-300'].look.print).toBe('waves') }],
  cover: [{ say: ['cover'], before: was({ 'page.where': 'coat', 'page.owls': 'disguise' }), make: (p) => paint(p, 'home', find(p, 'home', 'armchair'), look('plum', 'lemon', 'bark', 'dots')), also: ['since page ninety', '“Dots”, in plum', 'on the armchair', 'to a coat'], then: (p) => expect(p.s.recipes['gift.page-300']).toMatchObject({ name: 'Some Other Harbour', maker: 'Ellis', look: { c: ['plum', 'lemon', 'bark'], print: 'dots' } }) }],
  shelf: [{ say: ['shelf'], before: was({ 'page.where': 'ferry', 'page.owls': 'owls' }), also: ['take out an owl', 'about knots', 'the four o’clock boat'], then: (p) => expect(p.s.facts['page.end']).toBe('shelf') }],
});
