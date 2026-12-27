import { expect } from 'vitest';
import { playQuest, deck } from '../support/quests';
import { look } from '@/data/palette';
import { add, find, paint, room, store } from './hands-a';

playQuest('mara-bench', {
  bench: [
    { say: ['bench'], make: (p) => { store(p, find(p, 'home', 'armchair').id); add(p, 'home', 'workbench', room('home.living'), 1, 2.6); add(p, 'home', 'floor-lamp', room('home.living'), 0.4, 1.6); }, also: ['dead level', 'one metre forty'] },
    { say: ['bench'], make: (p) => { add(p, 'home', 'workbench', deck, 11.9, 5); add(p, 'home', 'floor-lamp', deck, 11.9, 6.2); }, also: 'extension' },
  ],
  corner: [
    { say: ['corner'], make: (p) => { store(p, find(p, 'home', 'armchair').id); add(p, 'home', 'workbench', room('home.living'), 1, 2.6, { look: look('sun', 'oak') }); add(p, 'home', 'stool', room('home.living'), 1.6, 3.4, { look: look('sun', 'oak') }); paint(p, 'home', 'home.living', 'wall', look('sun')); }, also: ['my yellow', 'the end one'] },
    // With a bigger raft there is space for the real thing.
    { say: ['corner'], before: (s) => { Object.assign(s.houses.home.raft, { w: 14, maxRooms: 6 }); }, make: (p) => { const had = p.s.shells; expect(p.game.store.dispatch('room.add', { house: 'home', def: 'workshop', furnished: true, id: 'shed', x: 9, z: 1, rot: 0, level: 0, raised: !!p.s.houses.home.rooms['home.bath'].raised })).toMatchObject({ ok: true }); p.edit((s) => { s.shells = had; }); paint(p, 'home', 'shed', 'wall', look('blue')); paint(p, 'home', 'shed', 'floor', look('blue')); add(p, 'home', 'stool', room('shed'), 2, 2, { look: look('blue') }); }, also: 'shut the door' },
  ],
  ear: [{ say: ['ear'], also: ['slept in it', 'your spoon'] }],
});
