import { playQuest, tint, wear } from '../support/quests';
import type { Play } from '../support/play';
import { items } from '@/data/defs';

const shelf = (c: string) => (p: Play) => p.put('museum', 'home', 'bookshelf', { kind: 'room', id: 'home.living' }, 4.3, 2.6, { look: tint(items.get('bookshelf').look, c) });

playQuest('pip-museum', {
  shelf: [{ say: ['shelf'], make: shelf('coral'), also: 'coral' }],
  wear: [{ say: ['wear'], make: (p) => wear(p, 'pip', 'hat', 'red'), also: 'in the hat' }, { say: ['wear'], make: (p) => wear(p, 'pip', 'scarf', 'red'), also: 'saluted' }],
  swap: [{ say: ['swap'], also: 'jar' }],
});
