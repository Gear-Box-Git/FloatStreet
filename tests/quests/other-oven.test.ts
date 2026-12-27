import { expect } from 'vitest';
import { deck, inRoom, playQuest } from '../support/quests';
import type { Play } from '../support/play';
import type { GameState } from '@/core/types';
import { items } from '@/data/defs';
import { look } from '@/data/palette';
import { act, add, dress, find, onto, paint } from './hands';

const kitchen = 'home.kitchen', was = (facts: GameState['facts']) => (s: GameState) => { Object.assign(s.facts, facts); };
const dyed = (p: Play, def: string, c: string) => { const id = find(p, 'home', def), l = p.s.houses.home.items[id].look; paint(p, 'home', id, { ...l, c: [c, l.c[1], l.c[2]] }); };

playQuest('other-oven-1', {
  dress: [
    { say: ['dress'], make: (p) => { dress(p, 'noor', 'work', 'coat', 'coat-blazer', 'marigold'); dress(p, 'noor', 'work', 'legs', 'legs-trousers', 'marigold'); }, also: ['me in yellow', 'You’ll be the buns'], then: (p) => { expect(p.s.facts['oven.colour']).toBe('yellow'); expect(p.s.residents.noor.wearing).toBe('everyday'); } },
    { say: ['dress'], make: (p) => { dress(p, 'noor', 'work', 'top', 'top-shirt', 'navy'); dress(p, 'noor', 'work', 'shoes', 'shoes-loafers', 'navy'); }, also: 'official in the navy' },
  ],
  kitchen: [{ say: ['kitchen'], make: (p) => { act(p, 'room.style', { house: 'home', room: kitchen, part: 'wall', style: 'tile', look: look('chalk') }); dyed(p, 'cooker', 'tide'); }, also: 'ovens were green, like yours' }],
  miss: [{ say: ['miss'], also: ['quite a long nothing', 'Which book?'] }],
});

const cope = (p: Play) => { dyed(p, 'cooker', 'red'); add(p, 'home', 'pendant-lamp', inRoom(kitchen), 2.5, 1); add(p, 'home', 'stool', inRoom(kitchen), 3.8, 1.2); };
playQuest('other-oven-2', {
  kitchen: [
    { say: ['kitchen'], before: was({ 'oven.interview': 'dress', 'oven.colour': 'yellow' }), make: cope, also: ['It says Nora', 'the red one', 'It’s got a middle'] },
    { say: ['kitchen'], before: was({ 'oven.interview': 'kitchen' }), make: cope, also: 'like a photograph' },
  ],
  colours: [
    { say: ['colours'], before: was({ 'oven.interview': 'miss' }), make: (p) => dress(p, 'noor', 'work', 'scarf', 'scarf-knit', 'tide'), also: ['It is now', 'There was Ellis’s green'], then: (p) => expect(p.s.facts['oven.whose']).toBe('Ellis’s green') },
    { say: ['colours'], before: was({ 'oven.interview': 'miss' }), make: (p) => dress(p, 'noor', 'work', 'top', 'top-tee', 'sun'), also: 'There was your yellow' },
  ],
  truth: [{ say: ['truth'], before: was({ 'oven.interview': 'dress', 'oven.colour': 'navy' }), also: ['lean to the left', 'varnished'] }],
});

const stall = (p: Play) => {
  const t = add(p, 'home', 'counter', deck, 6, 11.2, { look: { ...items.get('counter').look, c: ['red', 'white', 'sun'] } });
  onto(p, 'home', t, 'cooking-pot', -0.2); onto(p, 'home', t, 'flower-pot', 0.25);
};
playQuest('other-oven-3', {
  bakery: [
    { say: ['bakery'], before: was({ 'oven.trial': 'kitchen' }), make: (p) => { stall(p); add(p, 'home', 'floor-lamp', deck, 7, 11.2); }, also: ['a plait', 'my red counter', 'all of it at once'], then: (p) => { expect(p.s.facts['noor.job']).toBe('bakery'); expect(p.s.residents.noor.job).toMatch(/smallest bakery/); } },
    { say: ['bakery'], before: was({ 'oven.trial': 'truth' }), make: stall, also: ['For ballast', 'see that red'] },
  ],
  city: [
    { say: ['city'], before: was({ 'oven.trial': 'colours', 'oven.whose': 'Mara’s yellow' }), make: (p) => { dress(p, 'noor', 'cold', 'coat', 'coat-reefer', 'teal'); dress(p, 'noor', 'cold', 'scarf', 'scarf-knit', 'coral', 'gulls'); }, also: ['worn Mara’s yellow', '“Gulls.”', 'Home every weekend'], then: (p) => { expect(p.s.facts['noor.job']).toBe('city'); expect(p.s.residents.noor.job).toMatch(/Head of Buns/); } },
    { say: ['city'], before: was({ 'oven.trial': 'kitchen' }), make: (p) => { dress(p, 'noor', 'cold', 'coat', 'coat-reefer', 'teal'); dress(p, 'noor', 'cold', 'shoes', 'shoes-boots', 'wine'); }, also: 'underneath my teal' },
  ],
  both: [{ say: ['both'], before: was({ 'oven.trial': 'kitchen' }), also: ['Badly?', 'Ask me in the spring'], then: (p) => expect(p.s.facts['noor.job']).toBe('both') }],
});
