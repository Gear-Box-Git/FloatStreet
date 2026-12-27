import { playQuest, deck } from '../support/quests';
import { add, find, room, store, top, wears } from './hands-a';

playQuest('wren-sorry', {
  seats: [
    { say: ['seats'], make: (p) => { const t = add(p, 'home', 'side-table', deck, 7.5, 11); add(p, 'home', 'stool', deck, 6.7, 11, { rot: Math.PI / 2 }); add(p, 'home', 'stool', deck, 8.3, 11, { rot: -Math.PI / 2 }); top(p, 'home', 'flower-pot', t); }, also: ['to the flower pot', 'a breeze'] },
    { say: ['seats'], make: (p) => { store(p, find(p, 'home', 'armchair').id, find(p, 'home', 'tv-stand').id); const t = add(p, 'home', 'side-table', room('home.living'), 2, 3.2); add(p, 'home', 'dining-chair', room('home.living'), 1.2, 3.2, { rot: Math.PI / 2 }); add(p, 'home', 'dining-chair', room('home.living'), 2.8, 3.2, { rot: -Math.PI / 2 }); top(p, 'home', 'table-lamp', t); }, also: ['to the table lamp', 'got wet'] },
  ],
  dress: [
    { say: ['dress'], make: (p) => { wears(p, 'wren', 'dress', 'dress-slip', 'pebble'); wears(p, 'wren', 'coat', 'coat-blazer', 'slate'); }, also: ['up in grey', 'second button'] },
    { say: ['dress'], make: (p) => { wears(p, 'wren', 'top', 'top-jumper', 'sage'); wears(p, 'wren', 'legs', 'legs-trousers', 'slate'); }, also: ['up in green', 'expecting Wren'] },
  ],
  now: [{ say: ['now'], also: ['chattier', 'hat off'] }],
});
