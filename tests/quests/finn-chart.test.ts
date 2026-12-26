import { playQuest } from '../support/quests';
import { add, plain, wall, within } from './_hands';
import type { Play } from '../support/play';

const sea = (colour: string) => within(250, (p: Play) => { wall(p, 'home.bed', plain(colour)); add(p, 'picture-abstract', 'home.bed', 0, 3.4, { wall: 'w', y: 1.4 }); });
const table = (seats: number) => within(250, (p: Play) => { const t = add(p, 'side-table', 'deck', 6, 11, { look: plain('coral') }); add(p, 'table-lamp', 'deck', 0, 0, { on: t }); for (let i = 0; i < seats; i++) add(p, 'stool', 'deck', 5.2 + i * 0.8, 10.3); });
playQuest('finn-chart', {
  wall: [{ say: ['wall'], make: sea('navy'), also: ['That navy', 'stopped rowing'] }, { say: ['wall'], make: sea('mint'), also: ['That mint', 'a boot'] }],
  table: [{ say: ['table'], make: table(2), also: ['the other way up', 'with a crew'] }, { say: ['table'], make: table(4), also: 'jam on the north coast' }],
  believe: [{ say: ['believe'], also: 'Bay' }],
});
