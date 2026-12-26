import { playQuest } from '../support/quests';
import { look } from '@/data/palette';
import { add, dye, find, paint, room, top } from './hands-a';

const O = 'oda-house';
playQuest('oda-owls', {
  window: [
    { say: ['window'], make: (p) => { const t = add(p, O, 'tv-stand', room('oda.kitchen'), 2.5, 1.2); top(p, O, 'flower-pot', t); }, also: ['did it again, properly', 'in the wild'] },
    { say: ['window'], make: (p) => { const t = add(p, O, 'wall-shelf', room('oda.bed'), 3.35, 0, { wall: 'n', y: 1.4 }); top(p, O, 'flower-pot', t, 0.2, { y: 1.52 }); }, also: 'staff' },
  ],
  dark: [
    { say: ['dark'], make: (p) => { paint(p, O, 'oda.bed', 'wall', look('navy', 'violet', 'white', 'dots')); dye(p, O, find(p, O, 'table-lamp', 'oda.bed').id, look('lemon')); }, also: ['so navy', 'to count it'] },
    { say: ['dark'], make: (p) => { paint(p, O, 'oda.kitchen', 'wall', look('bottle')); add(p, O, 'pendant-lamp', room('oda.kitchen'), 2.4, 2.5); }, also: ['so dark green', 'told me'] },
  ],
  give: [{ say: ['give'], also: ['the dictionary', 'squint'] }],
});
