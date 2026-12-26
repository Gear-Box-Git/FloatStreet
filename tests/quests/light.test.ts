import { expect, it } from 'vitest';
import { playQuest } from '../support/quests';
import type { Play } from '../support/play';
import { add, built, cmd, dress, in_, paint, room, seasoned } from './_sites';
import { odd } from './_legal';
import { look } from '@/data/palette';

const H = 'harbour-light', BASE = in_('harbour-light.base');
it('starts legal: every room and thing is somewhere the rules allow', () => expect(odd(H)).toEqual([]));
const glass = (p: Play, id: string, side: 'n' | 'e' | 'w', t: number) => cmd(p, 'opening.set', { house: H, room: BASE.id, id, opening: { side, def: 'win-sash', t, look: look('white') } });

playQuest('light-1', {
  up: [
    { say: ['up'], make: (p) => room(p, H, 'study', 2, 1, { level: 1 }), also: ['A study, up there', 'early night'], then: (p) => { expect(p.s.facts['light.room']).toBe('up'); expect(p.game.actors.get(p.s.player.active)?.house).toBe(H); } },
    { say: ['up'], make: (p) => room(p, H, 'bathroom', 2, 1, { level: 1 }), also: 'lovely view of the ferry' },
  ],
  low: [
    { say: ['low'], make: (p) => { glass(p, 'a', 'w', 2); glass(p, 'b', 'e', 2); }, also: 'every side that matters' },
    { say: ['low'], make: (p) => { glass(p, 'a', 'w', 1); glass(p, 'b', 'w', 3); }, also: '3 windows' },
  ],
  borrow: [{ say: ['borrow'], also: 'waited for it to pass', then: (p) => expect(p.s.houses[H].items['light.borrowed']).toBeTruthy() }],
}, (s) => { seasoned(s); delete s.quests['light-2']; delete s.quests['light-3']; });

const lamps = (n: number) => (p: Play) => { for (let i = 0; i < n; i++) add(p, H, 'floor-lamp', BASE, 0.5 + i * 0.7, 0.5, { c: 'sun' }); };
playQuest('light-2', {
  proper: [
    { say: ['proper'], make: [(p) => paint(p, H, { sidingLook: look('white', 'red', 'red') }), lamps(2)], also: ['pop in', 'kind sort of yellow', 'eight rooms'], then: (p) => expect(p.s.houses.home.raft.maxRooms).toBe(8) },
    { say: ['proper'], make: [(p) => paint(p, H, { sidingLook: look('red', 'white', 'white') }), lamps(4)], also: 'four lamps' },
  ],
  own: [{ say: ['own'], make: [(p) => paint(p, H, { sidingLook: look('violet', 'white', 'white') }), lamps(2)], also: 'steer for the violet one', then: (p) => expect(p.s.facts).toMatchObject({ 'light.look': 'own', 'light.colour': 'violet' }) }],
  vote: [{ say: ['vote'], also: 'fridge', then: (p) => expect(p.s.houses[H].exterior.sidingLook.c[0]).toBe('white') }],
}, (s) => { built(s, H, { 'light.room': 'borrow' }); delete s.quests['light-3']; });

playQuest('light-3', {
  room: [{ say: ['room'], make: (p) => { add(p, H, 'bed-double', BASE, 1.1, 1.3, { c: 'coral' }); add(p, H, 'armchair', BASE, 2.8, 1); add(p, H, 'picture-abstract', BASE, 0, 3.2, { wall: 'w', y: 1.5, rot: Math.PI / 2 }); }, also: ['coral bed', 'I said I’d hold', 'deep water'], then: (p) => expect(p.s.unlocks['berth:light-side']).toBe(true) }],
  rota: [
    { say: ['rota'], make: (p) => { dress(p, 'finn', 'coat', 'coat-reefer', 'orange'); dress(p, 'juno', 'coat', 'coat-reefer', 'orange'); }, also: 'Same orange coat' },
    { say: ['rota'], make: (p) => { dress(p, 'finn', 'hat', 'hat-beanie', 'sun'); dress(p, 'juno', 'hat', 'hat-beanie', 'sun'); }, also: 'Same yellow hat' },
  ],
  finn: [{ say: ['finn'], also: 'slept till noon', then: (p) => expect(p.s.facts['light.keeper']).toBe('finn') }],
}, (s) => built(s, H, { 'light.room': 'low', 'light.look': 'own', 'light.colour': 'violet' }));
