import { expect, it } from 'vitest';
import { playQuest } from '../support/quests';
import type { Play } from '../support/play';
import { add, built, cmd, in_, on, paint, room, seasoned } from './_sites';
import { odd } from './_legal';
import { look } from '@/data/palette';

const H = 'book-barge', FORE = in_('book-barge.fore'), AFT = in_('book-barge.aft'), T = Math.PI / 2;
it('starts legal: every room and thing is somewhere the rules allow', () => expect(odd(H)).toEqual([]));

const shelf = (cs: string[]) => (p: Play) => cs.forEach((c, i) => add(p, H, 'bookshelf', AFT, 0.7 + i * 1.1, 0.25, { c }));
playQuest('book-barge-1', {
  shelves: [
    { say: ['shelves'], make: shelf(['navy', 'navy', 'navy']), also: ['that navy shelving', 'Two thousand and six'], then: (p) => { expect(p.game.actors.get(p.s.player.active)?.house).toBe(H); expect(p.s.facts['barge.books']).toBe('shelves'); } },
    { say: ['shelves'], make: shelf(['navy', 'sun', 'coral']), also: 'jumble sale' },
  ],
  dry: [{ say: ['dry'], make: (p) => { cmd(p, 'room.style', { house: H, room: FORE.id, part: 'floor', look: look('oak') }); cmd(p, 'room.style', { house: H, room: FORE.id, part: 'wall', look: look('peach'), style: 'paint' }); add(p, H, 'floor-lamp', FORE, 0.5, 0.5); }, also: 'peach walls' }],
  art: [{ say: ['art'], also: 'open at Peru' }],
}, (s) => { seasoned(s); delete s.quests['book-barge-2']; delete s.quests['book-barge-3']; });

const corner = (p: Play) => { add(p, H, 'armchair', FORE, 1.6, 0.7); add(p, H, 'floor-lamp', FORE, 0.6, 0.5); };
playQuest('book-barge-2', {
  read: [
    { say: ['read'], make: corner, also: ['on Tuesday', 'twelve rooms'], then: (p) => expect(p.s.houses.home.raft.maxRooms).toBe(12) },
    { say: ['read'], make: (p) => { corner(p); add(p, H, 'stool', FORE, 2.6, 0.5); }, also: 'Neither of us said so' },
  ],
  told: [
    { say: ['told'], make: (p) => { add(p, H, 'rug-check', AFT, 2, 1.8); for (const [x, z] of [[0.6, 0.5], [1.5, 0.5], [2.4, 0.5], [3.3, 0.5]]) add(p, H, 'stool', AFT, x, z); }, also: 'All 4 seats' },
    { say: ['told'], make: (p) => { add(p, H, 'rug-check', on, 9.6, 2.4); add(p, H, 'bench', on, 9.6, 0.6); add(p, H, 'bench', on, 11.4, 2, { rot: -T }); }, also: 'cut its engine' },
  ],
  pip: [{ say: ['pip'], make: [(p) => room(p, H, 'study', 1, 1, { level: 1, id: 'loft' }), (p) => { add(p, H, 'rug-check', in_('loft'), 1.75, 2.6, { c: 'violet' }); add(p, H, 'bookshelf', in_('loft'), 0.7, 0.25); }], also: ['violet rug', 'facing me'], then: (p) => expect(p.s.facts['barge.use']).toBe('pip') }],
}, (s) => { seasoned(s); built(s, H, { 'barge.books': 'shelves' }); delete s.quests['book-barge-3']; });

playQuest('book-barge-3', {
  front: [{ say: ['front'], make: (p) => { paint(p, H, { sidingLook: look('coral', 'white', 'white') }); paint(p, H, { hullLook: look('navy', 'white', 'soot') }); paint(p, H, { flagLook: look('sun', 'red', 'white') }); }, also: ['it was coral', 'Could I renew it?', 'quiet corner'], then: (p) => expect(p.s.unlocks['berth:barge-side']).toBe(true) }],
  drop: [
    { say: ['drop'], make: (p) => { add(p, H, 'side-table', on, 9.2, 2); add(p, H, 'tree-pot', on, 10.2, 2); }, also: 'behind the leaves', before: (s) => { s.facts['barge.use'] = 'told'; } },
    { say: ['drop'], make: (p) => { add(p, H, 'side-table', on, 9.2, 2); add(p, H, 'bookshelf', on, 10.2, 2); }, also: 'mind your back' },
  ],
  pardon: [{ say: ['pardon'], also: ['One of them was a tray', 'other people do it'], before: (s) => { s.facts['barge.use'] = 'pip'; } }],
}, (s) => { seasoned(s); built(s, H, { 'barge.use': 'read' }); });
