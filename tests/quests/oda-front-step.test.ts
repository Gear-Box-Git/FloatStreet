import { playQuest } from '../support/quests';
import type { Play } from '../support/play';
import { look } from '@/data/palette';
import type { Access } from '@/core/types';

const up = (o: Partial<Access>): Access => ({ id: 'up', kind: 'ramp', look: look('coral'), x: 5.8, z: 7, dir: 's', width: 1, ...o });
const access = (o: Partial<Access>) => (p: Play) => p.house('oda-house', (h) => { h.access = { up: up(o) }; delete h.items['oda-house.d1']; });
const lower = (c?: string) => (p: Play) => p.house('oda-house', (h) => { h.access = {}; for (const r of Object.values(h.rooms)) { r.raised = false; if (c) r.wall.c = [c, c, c]; else r.wall.c = ['white', 'white', 'white']; } });

playQuest('oda-front-step', {
  ramp: [
    { say: ['ramp'], make: access({ legs: [{ length: 1.2, turn: 0 }, { length: 4.4, turn: -1 }], rail: true }), also: 'corner' },
    { say: ['ramp'], make: access({ look: look('oak'), legs: [{ length: 1.7, turn: 0 }, { length: 4.4, turn: -1 }] }), also: 'gentle' },
    { say: ['ramp'], make: (p) => { p.house('oda-house', (h) => { h.raft.d = 15; }); access({ look: look('oak'), legs: [{ length: 5.4, turn: 0 }] })(p); }, also: 'no nonsense' },
  ],
  hoist: [{ say: ['hoist'], make: access({ kind: 'hoist', width: 1.3 }), also: 'launched' }, { say: ['hoist'], make: access({ kind: 'hoist', width: 1, look: look('oak') }), also: 'husbands' }],
  move: [{ say: ['move'], make: lower('coral'), also: 'coral walls' }, { say: ['move'], make: lower(), also: 'owls' }],
});
