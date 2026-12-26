import { expect } from 'vitest';
import { playQuest } from '../support/quests';
import { look } from '@/data/palette';
import { add, find, room, store, wears } from './hands-a';

const awake = (p: { s: { residents: Record<string, { wearing: string }> } }) => expect(p.s.residents.finn.wearing).toBe('everyday');
playQuest('finn-drip', {
  bed: [
    { say: ['bed'], make: (p) => { store(p, find(p, 'home', 'armchair').id); const s = find(p, 'home', 'sofa-three'); store(p, s.id); add(p, 'home', 'sofa-three', room('home.living'), 2.5, 0.6, { look: look('coral') }); }, also: ['coral sofa', 'listen to it'] },
    { say: ['bed'], make: (p) => { store(p, find(p, 'home', 'sofa-three').id, find(p, 'home', 'armchair').id); add(p, 'home', 'bed-double', room('home.living'), 2.3, 1.1, { look: look('navy') }); }, also: 'in navy' },
    { say: ['bed'], make: (p) => { const b = find(p, 'home', 'bed-double'); p.game.store.dispatch('item.move', { house: 'home', item: b.id, at: b.at, x: b.x, y: 0, z: b.z + 0.05, rot: b.rot }); add(p, 'home', 'bed-double', room('home.bed'), 2.5, 3.2, { rot: Math.PI / 2, look: look('mist', 'mist', 'oak', null, { width: 0 }) }); }, also: 'net’s in' },
  ],
  dress: [
    { say: ['dress'], make: (p) => { wears(p, 'finn', 'hat', 'hat-sunhat', 'sand', null, 'sleep'); wears(p, 'finn', 'coat', null, '', null, 'sleep'); wears(p, 'finn', 'top', 'top-tee', 'lilac', 'dots', 'sleep'); }, also: ['I’m a house', 'expected somewhere'], then: awake },
    { say: ['dress'], make: (p) => { wears(p, 'finn', 'hat', 'hat-beanie', 'red', null, 'sleep'); wears(p, 'finn', 'coat', null, '', null, 'sleep'); wears(p, 'finn', 'top', 'top-jumper', 'rose', null, 'sleep'); }, also: ['gives up', 'the pink'] },
  ],
  stories: [{ say: ['stories'], also: 'seventeen fish' }],
});
