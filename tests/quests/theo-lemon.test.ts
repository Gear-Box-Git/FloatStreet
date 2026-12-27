import { playQuest, deck } from '../support/quests';
import { look } from '@/data/palette';
import { items } from '@/data/defs';

const lemonDef = () => (items.has('tree-pot') ? 'tree-pot' : items.all().find((d) => d.category === 'plants' && d.mount === 'floor')!.id);

playQuest('theo-lemon', {
  window: [{ say: ['window'], make: (p) => { p.put('lemon', 'home', lemonDef(), { kind: 'room', id: 'home.living' }, 0.6, 2.6); p.house('home', (h) => { h.rooms['home.living'].wall = look('lemon'); }); }, also: 'lemon like it’s waiting' }],
  deck: [{ say: ['deck'], make: (p) => { p.put('lemon', 'home', lemonDef(), deck, 10.6, 10); p.put('friend', 'home', 'plant-spiky', deck, 11.4, 10.6); }, also: 'the group' }],
  oda: [{ say: ['oda'], also: 'voices' }],
});
