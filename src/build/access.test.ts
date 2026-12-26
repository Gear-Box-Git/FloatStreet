import { describe, expect, it } from 'vitest';
import { newGame } from '@/app/newGame';
import { look } from '@/data/palette';
import type { Access } from '@/core/types';
import { accessLegs, accessPath, accessSlope, gangwayOf, railGaps } from './access';
import { PLINTH } from './contracts';

const house = newGame().houses['oda-house'];
const ramp = (legs: Access['legs'], dir: Access['dir'] = 's'): Access => ({ id: 'r', kind: 'ramp', look: look('oak'), x: 6, z: 7, dir, width: 1, legs });

describe('ways up', () => {
  it('drops evenly from the door to the deck', () => {
    const p = accessPath(house, ramp([{ length: 6, turn: 0 }]));
    expect(p).toEqual([{ x: 6, z: 7, y: PLINTH, w: 1 }, { x: 6, z: 13, y: 0, w: 1 }]);
  });
  it('turns on a flat square landing, and only the slopes lose height', () => {
    const r = ramp([{ length: 2, turn: 0 }, { length: 4, turn: 1 }]), p = accessPath(house, r);
    // Facing the front, anticlockwise from above is towards the right-hand side of the raft.
    expect(p.map((q) => [q.x, q.z])).toEqual([[6, 7], [6, 9], [6, 9.5], [6.5, 9.5], [10.5, 9.5]]);
    expect(p[1].y).toBeCloseTo(PLINTH * (4 / 6)); expect(p[2].y).toBe(p[1].y); expect(p[3].y).toBe(p[1].y); expect(p[4].y).toBe(0);
    const slopes = accessLegs(house, r).filter((l) => l.kind === 'slope').map((l) => (l.a.y - l.b.y) / Math.hypot(l.a.x - l.b.x, l.a.z - l.b.z));
    for (const s of slopes) expect(s).toBeCloseTo(accessSlope(r));
  });
  it('carries straight on when a leg has no turn, and folds back after two', () => {
    expect(accessPath(house, ramp([{ length: 2, turn: 0 }, { length: 2, turn: 0 }])).at(-1)).toMatchObject({ x: 6, z: 11, y: 0 });
    const back = accessPath(house, ramp([{ length: 1, turn: 0 }, { length: 1, turn: -1 }, { length: 1, turn: -1 }]));
    expect(back.at(-1)!.x).toBeCloseTo(6 - 0.5 - 1 - 0.5); expect(back.at(-1)!.z).toBeCloseTo(7 + 1 + 0.5 - 0.5 - 1);
  });
  it('works in every direction', () => {
    for (const [dir, x, z] of [['n', 6, 4], ['e', 9, 7], ['s', 6, 10], ['w', 3, 7]] as const) expect(accessPath(house, ramp([{ length: 3, turn: 0 }], dir)).at(-1)).toMatchObject({ x, z, y: 0 });
  });
  it('steps down, and a hoist goes straight down its middle', () => {
    const s = accessPath(house, { ...ramp([]), kind: 'steps' }), h = accessPath(house, { ...ramp([]), kind: 'hoist' });
    expect(s.map((p) => p.y)).toEqual([PLINTH, 0]);
    expect(h.map((p) => p.y)).toEqual([PLINTH, PLINTH, 0, 0]); expect(h[1].z).toBe(h[2].z);
  });
  it('leaves the railing open at the gangway and where a ramp meets the edge', () => {
    expect(railGaps(house)).toContainEqual(gangwayOf(house));
    const h = { ...house, access: { r: ramp([{ length: 4, turn: 0 }]) } };
    expect(railGaps(h).some((g) => g.side === 's' && g.from < 6 && g.to > 6 && g.to < 7)).toBe(true);
  });
});
