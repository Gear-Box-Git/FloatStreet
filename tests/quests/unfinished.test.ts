import { playQuest } from '../support/quests';
import { dress, hands, hang, helped, order, outside, stand, walls, was } from './hands-b';
import { look } from '@/data/palette';

playQuest('unfinished-1', {
  bench: [
    { say: ['bench'], make: hands((p) => { stand(p, 'workbench', 'deck', 8, 11); stand(p, 'floor-lamp', 'deck', 9.4, 11); stand(p, 'toy-box', 'deck', 6.8, 11); }), also: 'In weather' },
    { say: ['bench'], make: hands((p) => { stand(p, 'desk', 'home.bed', 2, 3.4); stand(p, 'floor-lamp', 'home.bed', 3.4, 3.4); hang(p, 'wall-shelf', 'home.bed'); }), also: 'in the bedroom' },
  ],
  hang: [
    { say: ['hang'], make: hands((p) => { hang(p, 'coat-hooks', 'home.living'); hang(p, 'wall-shelf', 'home.living'); walls(p, 'home.living', 'plum'); }), also: 'plum makes the chisels' },
    { say: ['hang'], make: hands((p) => { for (const d of ['coat-hooks', 'wall-shelf', 'picture-abstract']) hang(p, d, 'home.living'); walls(p, 'home.living', 'navy'); }), also: 'on the navy' },
  ],
  shut: [{ say: ['shut'], also: 'one minute past midnight' }],
}, helped(9));

playQuest('unfinished-2', {
  hull: [{ say: ['hull'], make: hands((p) => outside(p, { hullLook: look('coral', 'white', 'soot'), railingLook: look('cream', 'oak', 'pebble') })), also: ['sharpened a spoon', 'always going to be coral'], before: was({ 'unfinished.crate': 'bench' }), then: (p) => { if (p.s.facts['unfinished.colour'] !== 'coral') throw new Error('the colour is remembered'); } }],
  dress: [
    { say: ['dress'], make: hands((p) => { dress(p, 'mara', 'coat', 'coat-reefer', 'navy'); dress(p, 'mara', 'hat', 'hat-beanie', 'navy'); }), also: ['to a chisel', 'It all matches'], before: was({ 'unfinished.crate': 'hang' }) },
    { say: ['dress'], make: hands((p) => { dress(p, 'mara', 'coat', 'coat-reefer', 'brick'); dress(p, 'mara', 'hat', 'hat-beanie', 'olive'); }), also: 'that olive hat' },
  ],
  ring: [{ say: ['ring'], also: ['to the shops', 'about the chimney'], before: was({ 'unfinished.crate': 'shut' }) }],
});

playQuest('unfinished-3', {
  room: [
    // A bigger raft, and a workshop to sleep in.
    { say: ['room'], make: hands((p) => { order(p, 'room.add', { house: 'home', def: 'workshop', furnished: false, id: 'his', x: 1, z: 1, rot: 0, level: 1, raised: false }); walls(p, 'his', 'teal'); stand(p, 'bed-double', 'his', 1, 1.4); stand(p, 'workbench', 'his', 3, 3.4); }, 600), also: ['the teal room', 'bench’s out by a hair', 'the right tin', 'There was only me'],
      before: (s) => { s.houses.home.raft = { w: 14, d: 12, maxRooms: 6 }; was({ 'unfinished.boat': 'hull', 'unfinished.colour': 'coral', 'unfinished.crate': 'bench' })(s); } },
    // The starter raft is full, so the living room does two jobs.
    { say: ['room'], make: hands((p) => { const sofa = Object.values(p.s.houses.home.items).find((i) => i.def === 'sofa-three')!; order(p, 'item.look', { house: 'home', item: sofa.id, look: look('navy', 'cream', 'bark') }); order(p, 'item.store', { house: 'home', item: Object.values(p.s.houses.home.items).find((i) => i.def === 'tv-stand')!.id }); stand(p, 'desk', 'home.living', 2.2, 3.4); walls(p, 'home.living', 'sage'); }), also: ['took his shoes off', 'with the desk'], before: was({ 'unfinished.crate': 'hang' }) },
  ],
  shelf: [
    { say: ['shelf'], make: hands((p) => { stand(p, 'bookshelf', 'home.living', 4.6, 2.6, ['coral']); stand(p, 'floor-lamp', 'home.living', 4.2, 3.4); stand(p, 'stool', 'home.living', 3.8, 2.6); }), also: ['same coral', 'about a boiler', 'as if they’ve done something'], before: was({ 'unfinished.boat': 'dress', 'unfinished.colour': 'coral', 'unfinished.crate': 'hang' }) },
    { say: ['shelf'], make: hands((p) => { stand(p, 'side-table', 'deck', 8, 11, ['plum']); stand(p, 'floor-lamp', 'deck', 9, 11); stand(p, 'bench', 'deck', 8, 10); }), also: 'plum table' },
  ],
  launch: [{ say: ['launch'], also: ['I know its name', 'big slow circle', 'off the ferry'], before: was({ 'unfinished.boat': 'ring', 'unfinished.crate': 'shut' }) }],
}, was({ 'unfinished.crate': 'bench', 'unfinished.boat': 'hull', 'unfinished.colour': 'sage' }));
