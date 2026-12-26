import { expect, it } from 'vitest';
import { playQuest } from '../support/quests';
import type { Play } from '../support/play';
import { add, built, cmd, dress, in_, on, paint, room } from './_sites';
import { look } from '@/data/palette';
import { odd } from './_legal';

const H = 'boathouse', HALL = in_('boathouse.hall'), BAY = in_('boathouse.bay');
it('starts legal: every room and thing is somewhere the rules allow', () => expect(odd(H)).toEqual([]));

const red = (p: Play) => paint(p, H, { sidingLook: look('red', 'white', 'white') }), roof = (p: Play) => paint(p, H, { roof: 'roof-hip', roofLook: look('navy', 'white', 'brick') });
const teal = (p: Play) => { paint(p, H, { sidingLook: look('lagoon', 'white', 'white') }); paint(p, H, { roofLook: look('sun', 'white', 'brick') }); };
const part1 = (s: Parameters<typeof built>[0]) => { delete s.quests['boathouse-2']; delete s.quests['boathouse-3']; };
const over = (p: Play) => expect(p.game.actors.get(p.s.player.active)?.house).toBe(H);
playQuest('boathouse-1', {
  was: [
    { say: ['was'], make: (p) => { red(p); roof(p); }, also: ['That red', 'whole new shape', 'six rooms'], then: (p) => { over(p); expect(p.s.houses.home.raft.maxRooms).toBe(6); expect(p.s.facts).toMatchObject({ 'boathouse.look': 'was', 'boathouse.colour': 'red' }); } },
    { say: ['was'], make: (p) => { paint(p, H, { sidingLook: look('wine', 'cream', 'cream') }); paint(p, H, { roofLook: look('slate') }); }, also: ['wine-red', 'except where I missed'] },
  ],
  never: [
    { say: ['never'], make: (p) => { teal(p); paint(p, H, { porch: 'porch-lean' }); }, also: ['turquoise boathouse', 'porch'] },
    { say: ['never'], make: (p) => { teal(p); paint(p, H, { railing: 'rail-cable' }); }, also: 'doing the leaning' },
    { say: ['never'], make: (p) => { teal(p); room(p, H, 'study', 6, 1, { level: 1 }); }, also: 'grown a study' },
    { say: ['never'], make: (p) => { teal(p); cmd(p, 'opening.set', { house: H, room: 'boathouse.bay', id: 'w9', opening: { side: 'e', def: 'win-wide', t: 2, look: look('white') } }); }, also: 'turned round' },
  ],
  left: [{ say: ['left'], also: 'very yellow', then: (p) => expect(p.s.houses[H].exterior.sidingLook.c[0]).toBe('sun') }],
}, part1);

playQuest('boathouse-2', {
  school: [
    { say: ['school'], make: (p) => { add(p, H, 'workbench', BAY, 2, 0.5); add(p, H, 'floor-lamp', BAY, 3.5, 0.5); add(p, H, 'stool', BAY, 1.5, 1.6); add(p, H, 'stool', BAY, 2.5, 1.6); }, also: 'Finn’s coat', then: (p) => expect(p.s.facts['boathouse.use']).toBe('school') },
    { say: ['school'], make: (p) => { add(p, H, 'workbench', BAY, 2, 0.5); add(p, H, 'floor-lamp', BAY, 3.5, 0.5); add(p, H, 'bench', BAY, 1.2, 2); add(p, H, 'bench', BAY, 2.8, 2); }, also: '4 seats' },
  ],
  dance: [{ say: ['dance'], make: (p) => { cmd(p, 'item.move', { house: H, item: 'boathouse.tree', at: HALL, x: 0.65, y: 0, z: 0.65, rot: 0 }); add(p, H, 'rug-plain', HALL, 3, 2, { c: 'coral' }); add(p, H, 'floor-lamp', HALL, 0.4, 3.6); }, also: 'coral rug' }],
  shed: [
    { say: ['shed'], make: (p) => { for (const x of [0.6, 1.7, 2.8]) add(p, H, 'bookshelf', BAY, x, 0.25, { c: 'sun' }); add(p, H, 'toy-box', BAY, 2, 1.6, { c: 'sun' }); }, also: 'All of it yellow' },
    { say: ['shed'], make: (p) => { for (const [i, x] of [0.6, 1.7, 2.8].entries()) add(p, H, 'bookshelf', BAY, x, 0.25, { c: ['sun', 'coral', 'navy'][i] }); add(p, H, 'coat-hooks', BAY, 4, 2.2, { wall: 'e', y: 1.4, rot: -Math.PI / 2 }); }, also: 'NET' },
  ],
}, (s) => { built(s, H); delete s.quests['boathouse-3']; });

const hats = (a: string, b: string) => (p: Play) => { dress(p, 'finn', 'hat', 'hat-beanie', a); dress(p, 'mara', 'hat', 'hat-beanie', b); };
playQuest('boathouse-3', {
  deck: [{ say: ['deck'], make: (p) => { add(p, H, 'bench', on, 2, 6.5, { c: 'lagoon' }); add(p, H, 'bench', on, 5.5, 6.5); add(p, H, 'floor-lamp', on, 3.6, 6.5); }, also: ['All 4 seats', 'turquoise on purpose', 'space to moor'], then: (p) => expect(p.s.unlocks).toMatchObject({ 'berth:boathouse-side': true, 'roof:roof-barn': true }) }],
  crew: [
    { say: ['crew'], make: hats('red', 'red'), also: ['You match', 'everybody’s coats'], before: (s) => { s.facts['boathouse.use'] = 'dance'; } },
    { say: ['crew'], make: hats('red', 'sun'), also: ['the red hat', 'the yellow hat'] },
  ],
  door: [{ say: ['door'], also: ['gave it their ticket', 'canoe'], before: (s) => { s.facts['boathouse.use'] = 'shed'; } }],
}, (s) => { built(s, H, { 'boathouse.use': 'school' }); s.houses[H].exterior.sidingLook = look('lagoon', 'white', 'white'); });
