import { playQuest, deck } from '../support/quests';
import { look } from '@/data/palette';

playQuest('ellis-nook', {
  corner: [
    { say: ['corner'], make: (p) => { p.put('nook', 'home', 'armchair', { kind: 'room', id: 'home.bed' }, 3.3, 3.2, { look: look('coral') }); p.put('lamp', 'home', 'floor-lamp', { kind: 'room', id: 'home.bed' }, 3.7, 2.4); p.put('leaf', 'home', 'plant-spiky', { kind: 'room', id: 'home.bed' }, 2.4, 3.6); }, also: 'coral armchair' },
    { say: ['corner'], make: (p) => { p.put('nook', 'home', 'armchair', { kind: 'room', id: 'home.bed' }, 1.2, 3.3, { look: look('coral') }); p.put('lamp', 'home', 'floor-lamp', { kind: 'room', id: 'home.bed' }, 2.1, 3.6); }, also: 'Thursday' },
  ],
  deck: [{ say: ['deck'], make: (p) => { p.put('nook', 'home', 'armchair', deck, 8, 11, { look: look('teal') }); p.put('lamp', 'home', 'floor-lamp', deck, 9, 11.2); p.put('leaf', 'home', 'plant-spiky', deck, 7, 11.3); }, also: 'teal armchair' }],
  truce: [{ say: ['truce'], also: 'flump' }],
});
