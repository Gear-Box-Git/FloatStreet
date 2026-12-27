import { expect, it } from 'vitest';
import { playQuest } from '../support/quests';
import type { Play } from '../support/play';
import { add, built, cmd, dress, in_, on, seasoned } from './_sites';
import { odd } from './_legal';
import { look } from '@/data/palette';
import type { Access } from '@/core/types';

const H = 'landing', WAIT = in_('landing.wait');
it('starts legal: every room and thing is somewhere the rules allow', () => expect(odd(H)).toEqual([]));
const up = (o: Partial<Access>) => (p: Play) => cmd(p, 'access.set', { house: H, access: { id: 'up', kind: 'ramp', look: look('coral'), x: 3, z: 5, dir: 's', width: 1, ...o } });
const legs = (n: number) => [{ length: 1.2, turn: 0 as const }, { length: n, turn: 1 as const }];

playQuest('landing-1', {
  up: [
    { say: ['up', 'ramp'], make: up({ legs: legs(4.3) }), also: ['on the coral already', 'thought it was a service'], then: (p) => { expect(p.game.actors.get(p.s.player.active)?.house).toBe(H); expect(p.s.facts['landing.way']).toBe('ramp'); } },
    { say: ['up', 'ramp'], make: up({ look: look('oak'), legs: legs(5) }), also: 'It thought about it' },
    { say: ['up', 'hoist'], make: up({ kind: 'hoist' }), also: 'address the queue' },
  ],
  down: [{ say: ['down'], make: (p) => cmd(p, 'room.raise', { house: H, room: WAIT.id, raised: false }), also: 'for some time' }],
  plank: [{ say: ['plank'], also: 'PIANO', then: (p) => { expect(p.s.houses[H].access['landing.plank']).toBeTruthy(); expect(p.sim.canReach(p.s.houses[H], WAIT.id, { wheels: true }).ok).toBe(true); } }],
}, (s) => { seasoned(s); delete s.quests['landing-2']; delete s.quests['landing-3']; });

/** As part one left it, with a ramp. */
const ramped = (s: Parameters<typeof built>[0]) => { built(s, H, { 'landing.way': 'ramp' }); s.houses[H].access = { up: { id: 'up', kind: 'ramp', look: look('coral'), x: 3, z: 5, dir: 's', width: 1, legs: legs(4.3) } }; };
const snug = (view: (p: Play) => void) => (p: Play) => { for (const x of [0.4, 0.9]) add(p, H, 'dining-chair', WAIT, x, 0.4); add(p, H, 'bench', WAIT, 0.4, 2.2, { rot: Math.PI / 2 }); add(p, H, 'floor-lamp', WAIT, 3.6, 3.6); view(p); };
playQuest('landing-2', {
  in: [
    { say: ['in'], make: snug((p) => add(p, H, 'picture-abstract', WAIT, 4, 1.4, { wall: 'e', y: 1.4, rot: -Math.PI / 2 })), also: ['theory', 'like a bus', 'ten rooms'], then: (p) => expect(p.s.houses.home.raft.maxRooms).toBe(10) },
    { say: ['in'], make: snug((p) => add(p, H, 'plant-spiky', WAIT, 3.4, 0.6)), also: 'Platform One' },
  ],
  out: [{ say: ['out'], make: (p) => { add(p, H, 'bench', on, 7, 2); add(p, H, 'bench', on, 9.6, 2, { rot: Math.PI / 2 }); add(p, H, 'planter-box', on, 7, 0.6); }, also: 'all 4 seats' }],
  buns: [{ say: ['buns'], also: 'on purpose', then: (p) => expect(p.s.facts['landing.wait']).toBe('buns') }],
}, (s) => { seasoned(s); ramped(s); delete s.quests['landing-3']; });

playQuest('landing-3', {
  dress: [
    { say: ['dress'], make: (p) => { dress(p, 'oda', 'coat', 'coat-reefer', 'red'); dress(p, 'oda', 'hat', 'hat-sunhat', 'sun'); }, also: ['red coat', 'only on Thursdays', 'very good spoon'], then: (p) => expect(p.s.unlocks['berth:landing-side']).toBe(true) },
    { say: ['dress'], make: (p) => { dress(p, 'oda', 'top', 'top-jumper', 'navy'); dress(p, 'oda', 'scarf', 'scarf-knit', 'sun'); }, also: 'the front of something' },
  ],
  light: [{ say: ['light'], make: (p) => { for (const x of [6, 7, 8]) add(p, H, 'floor-lamp', on, x, 1); add(p, H, 'stool', on, 9, 3); }, also: 'The three lights' }],
  ask: [{ say: ['ask'], also: 'oh, that’s me' }],
}, (s) => { seasoned(s); ramped(s); s.facts['landing.wait'] = 'buns'; });
