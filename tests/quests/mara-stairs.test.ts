import { playQuest, owns } from '../support/quests';
import { act, outside, upstairs, within } from './_hands';
import { makeRoom, addRoom } from '@/build/rooms';

playQuest('mara-stairs', {
  up: [
    // The starter house, on a raft grown for six: a study stands on the living room, stairs and all.
    { say: ['up'], make: within(250, (p) => act(p, 'room.add', { house: 'home', def: 'study', furnished: false, id: 'up', x: 1, z: 5, rot: 0, level: 1, raised: false })), also: ['sandy walls', 'new study', 'on a ladder'] },
    { say: ['up'], make: within(250, (p) => upstairs(p, 'bedroom', 'up')), also: 'one eye' },
    { say: ['up'], make: within(250, (p) => upstairs(p, 'bathroom', 'up')), also: 'which side of the harbour' },
    // Already upstairs, and facing the wrong way: the room that is there can be moved.
    { say: ['up'], before: (s) => addRoom(s.houses.home, makeRoom('study', { x: 1, z: 5, level: 1 }, false, 'attic')), make: (p) => act(p, 'room.move', { house: 'home', room: 'attic', x: 2, z: 5, rot: 0, level: 1, raised: false }), also: 'gutter' },
  ],
  roof: [
    { say: ['roof'], before: owns('roof:roof-barn'), make: within(250, (p) => outside(p, { roof: 'roof-barn' })), also: 'how it likes it' },
    { say: ['roof'], make: within(250, (p) => outside(p, { roof: 'roof-hip' })), also: 'calm horse' },
  ],
  ellis: [
    // Whoever is listening may be Ellis himself. With a third person at home, somebody has to go and ask him.
    { say: ['self'], also: ['before I get on', 'You turned a page'] },
    { say: ['ellis'], before: (s) => { Object.assign(s.residents.juno, { home: 'home', spot: { house: 'home', x: 8, z: 10.5, y: 0, heading: 0 } }); s.player.active = 'juno'; }, also: ['I was reading', 'He turned a page'] },
  ],
}, (s) => { s.houses.home.raft = { w: 14, d: 12, maxRooms: 6 }; });
