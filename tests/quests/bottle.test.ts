import { playQuest } from '../support/quests';
import { dress, hands, hang, helped, order, outside, stand, top, walls, was } from './hands-b';
import type { Play } from '../support/play';
import { look } from '@/data/palette';

const mine = (p: Play, def: string) => Object.values(p.s.houses.home.items).find((i) => i.def === def)!;

playQuest('bottle-1', {
  table: [{ say: ['table'], make: hands((p) => { const t = stand(p, 'desk', 'deck', 8, 11); top(p, 'cooking-pot', t, -0.4); top(p, 'book-mug', t, 0); top(p, 'table-lamp', t, 0.45); }), also: 'Exhibit B is your cooking pot' }],
  sleuth: [
    { say: ['sleuth'], make: hands((p) => { dress(p, 'pip', 'coat', 'coat-reefer', 'red'); dress(p, 'pip', 'hat', 'hat-beanie', 'ink'); }), also: 'in the red coat' },
    { say: ['sleuth'], make: hands((p) => { dress(p, 'pip', 'coat', 'coat-reefer', 'slate'); dress(p, 'pip', 'glasses', 'glasses-round', 'ink'); }), also: 'the grey coat' },
  ],
  guess: [{ say: ['guess'], also: 'nine endings' }],
}, helped(15));

playQuest('bottle-2', {
  flag: [{ say: ['flag'], make: hands((p) => outside(p, { flagLook: look('navy', 'lemon', 'white') })), also: ['your cooking pot go', 'navy with lemon', 'belts on'], before: was({ 'bottle.letter': 'table', 'bottle.exhibit': 'cooking pot' }) }],
  light: [{ say: ['light'], make: hands((p) => { stand(p, 'floor-lamp', 'deck', 8, 11.4, ['violet', 'walnut', 'walnut']); stand(p, 'stool', 'deck', 9, 11.4); }), also: ['sleep in the coat', 'our violet one'], before: was({ 'bottle.letter': 'sleuth' }) }],
  bottle: [{ say: ['bottle'], also: ['our dogs', 'any jetty'], before: was({ 'bottle.letter': 'guess' }) }],
});

playQuest('bottle-3', {
  room: [
    { say: ['room'], make: hands((p) => { order(p, 'item.look', { house: 'home', item: mine(p, 'bed-double').id, look: look('sky', 'lilac', 'oak') }); hang(p, 'wall-shelf', 'home.bed'); walls(p, 'home.bed', 'lilac'); }), also: ['We saw a flag', 'the lilac room', 'asleep at the hinge'], before: was({ 'bottle.reply': 'flag' }) },
    { say: ['room'], make: hands((p) => { stand(p, 'stool', 'home.living', 3.6, 2.6); hang(p, 'wall-shelf', 'home.living'); walls(p, 'home.living', 'mint'); }), also: ['the mint room', 'Even the string'] },
  ],
  taller: [
    { say: ['taller'], make: hands((p) => { dress(p, 'pip', 'legs', 'legs-trousers', 'navy'); dress(p, 'pip', 'coat', 'coat-blazer', 'plum'); }), also: ['with a torch', 'past the plum coat'], before: was({ 'bottle.reply': 'light' }) },
    { say: ['taller'], make: hands((p) => { dress(p, 'pip', 'legs', 'legs-jeans', 'navy'); dress(p, 'pip', 'top', 'top-shirt', 'teal'); }), also: 'looked at the teal' },
  ],
  jetty: [{ say: ['jetty'], also: ['Show me', 'I was running'], before: was({ 'bottle.reply': 'bottle' }) }],
}, was({ 'bottle.reply': 'flag' }));
