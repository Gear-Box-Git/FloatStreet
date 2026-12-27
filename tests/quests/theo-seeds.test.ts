import { expect } from 'vitest';
import { playQuest } from '../support/quests';
import { add, paint, plain, within } from './_hands';
import type { Play } from '../support/play';

const chest = (p: Play, def: string) => Object.keys(p.s.storage).find((k) => p.s.storage[k].def === def)!;
/** Theo's own pots, stood about on tables. */
const pots = (...bases: [base: string, room: string, z: number, xs: number[]][]) => within(250, (p: Play) => {
  let left = 6;
  for (const [base, room, z, xs] of bases) for (const x of xs) { left--; add(p, 'flower-pot', room, x, z, { on: base, stored: chest(p, 'flower-pot') }); }
  expect(left).toBe(0);
});
const TWO: Parameters<typeof pots> = [['home.kitchen.i5', 'home.kitchen', 0.3, [-0.5, 0, 0.5]], ['home.kitchen.i5', 'home.kitchen', -0.3, [0]], ['home.living.i3', 'home.living', 0, [-0.42, 0.42]]];
const row = (seat: string) => within(250, (p: Play) => { for (let i = 0; i < 3; i++) add(p, 'planter-box', 'deck', 4.5 + i * 1.6, 11.6, { stored: chest(p, 'planter-box') }); paint(p, add(p, seat, 'deck', 6, 10.6), plain('coral')); });
playQuest('theo-seeds', {
  indoors: [
    { say: ['indoors'], make: pots(...TWO), also: 'write to each other' },
    { say: ['indoors'], make: within(250, (p) => { pots(...TWO)(p); add(p, 'plant-spiky', 'home.bed', 3.2, 3.2); }), also: 'every room' },
  ],
  deck: [{ say: ['deck'], make: row('bench'), also: 'A whole bench' }, { say: ['deck'], make: row('stool'), also: 'coral stool' }],
  each: [{ say: ['each'], also: ['start now', 'receipt'] }],
});
