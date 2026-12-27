import { expect } from 'vitest';
import { playQuest, deck } from '../support/quests';
import { look } from '@/data/palette';
import { add, find, room, store } from './hands-a';

playQuest('pip-den', {
  den: [
    { say: ['den'], make: (p) => { store(p, find(p, 'home', 'armchair').id); add(p, 'home', 'stool', room('home.living'), 1.4, 2); add(p, 'home', 'stool', room('home.living'), 1.4, 2.8); add(p, 'home', 'floor-lamp', room('home.living'), 0.8, 2.6); }, also: ['white bit', 'four times'], then: (p) => { expect(p.s.recipes['gift.pip'].maker).toBe('Pip'); expect(Object.values(p.s.storage).some((i) => i.def === 'cooking-pot')).toBe(true); } },
    { say: ['den'], make: (p) => { add(p, 'home', 'rug-plain', room('home.bed'), 2.2, 2.9, { look: look('plum', 'sun') }); add(p, 'home', 'stool', room('home.bed'), 1.6, 3); add(p, 'home', 'stool', room('home.bed'), 2.4, 3); add(p, 'home', 'floor-lamp', room('home.bed'), 3.2, 3.2); }, also: ['plum bit', 'the file'] },
    { say: ['den'], make: (p) => { add(p, 'home', 'rug-check', room('home.kitchen'), 3.5, 1.4, { look: look('red') }); add(p, 'home', 'stool', room('home.kitchen'), 4, 1.6); add(p, 'home', 'stool', room('home.kitchen'), 4, 2.4); add(p, 'home', 'floor-lamp', room('home.kitchen'), 4.6, 2); }, also: 'more jam' },
  ],
  lookout: [
    { say: ['lookout'], make: (p) => { add(p, 'home', 'stool', deck, 8, 11.3); add(p, 'home', 'plant-spiky', deck, 9, 11.2); add(p, 'home', 'floor-lamp', deck, 7.3, 11.3); }, also: 'searched Wren' },
    { say: ['lookout'], make: (p) => { add(p, 'home', 'stool', deck, 12.3, 7.4); add(p, 'home', 'floor-lamp', deck, 12.3, 6.6); }, also: 'to the plant' },
  ],
  table: [{ say: ['table'], also: 'no hoovers' }],
});
