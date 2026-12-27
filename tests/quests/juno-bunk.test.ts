import { expect } from 'vitest';
import { playQuest } from '../support/quests';
import type { Play } from '../support/play';
import { look } from '@/data/palette';
import { add, find, room, store } from './hands-a';

const O = 'oda-house', livesAt = (home: string, fact: string) => (p: Play) => { expect(p.s.residents.juno.home).toBe(home); expect(p.s.facts['juno.home']).toBe(fact); };
playQuest('juno-bunk', {
  home: [
    { say: ['home'], make: (p) => { store(p, find(p, 'home', 'sofa-three').id, find(p, 'home', 'armchair').id, find(p, 'home', 'coffee-table', 'home.living').id); add(p, 'home', 'bed-double', room('home.living'), 1.2, 2, { rot: Math.PI / 2, look: look('navy', 'sun', 'oak') }); }, also: ['my navy', 'pillow'], then: livesAt('home', 'home') },
    { say: ['home'], make: (p) => { add(p, 'home', 'bed-double', room('home.bed'), 2.5, 3.2, { rot: Math.PI / 2, look: look('white', 'white', 'oak', null, { width: 0 }) }); add(p, 'home', 'stool', room('home.bed'), 1, 2.6, { look: look('sun') }); }, also: ['my yellow', 'key of G'] },
    { say: ['home'], make: (p) => { /* No window by the bed, or she looks out of it instead. */ expect(p.game.store.dispatch('opening.set', { house: 'home', room: 'home.kitchen', id: 'home.kitchen.o2', opening: null })).toMatchObject({ ok: true }); store(p, ...Object.values(p.s.houses.home.items).filter((i) => i.def === 'dining-table').map((i) => i.id)); add(p, 'home', 'bed-double', room('home.kitchen'), 3.8, 2.8, { look: look('sun', 'navy', 'oak') }); }, also: 'before I could drop off' },
  ],
  oda: [
    { say: ['oda'], make: (p) => { add(p, O, 'bed-double', room('oda.kitchen'), 4, 2.7, { look: look('red', 'red', 'oak', null, { width: 0 }) }); }, also: ['endings louder', 'thrilled'], then: livesAt(O, O) },
    { say: ['oda'], make: (p) => { expect(p.game.store.dispatch('room.add', { house: O, def: 'bedroom', furnished: true, x: 5, z: 3, rot: 0, level: 1, raised: true })).toMatchObject({ ok: true }); }, also: 'a bell' },
  ],
  ferry: [{ say: ['ferry'], also: 'wrong town', then: livesAt('', 'ferry') }],
});
