import { describe, expect, it } from 'vitest';
import type { Box } from '@/build/boxes';
import { newGame } from '@/app/newGame';
import type { GameState, House } from '@/core/types';
import { BERTHS, MAX_RAFT } from '@/world/berths';
import { isFriendly } from './plan';
import { berthPose, boxAt, free, route } from './route';
import { moment, planVoyage, sites, type Voyage } from './voyage';

const ids = Object.keys(BERTHS).filter((b) => !isFriendly(b) && !BERTHS[b].site), pairs = ids.flatMap((a) => ids.filter((b) => b !== a).map((b) => [a, b] as const));
const NEIGHBOUR = { w: 10, d: 11 };
/** The harbour with a neighbour of a given size at each of some berths. */
function harbour(at: string, raft: { w: number; d: number }, taken: string[], size = NEIGHBOUR): GameState {
  const s = newGame(), oda = s.houses['oda-house'];
  s.houses = { home: { ...s.houses.home, berth: at, raft: { ...raft, maxRooms: 6 } } };
  for (const b of taken) s.houses[`n-${b}`] = { ...structuredClone(oda), id: `n-${b}`, berth: b, raft: { ...size, maxRooms: 6 } } as House;
  return s;
}

describe('a way over the water', () => {
  it('is found between every two moorings for the largest raft, with a house at every other one, and never touches anything', () => {
    for (const [a, b] of pairs) {
      // Landing side is a pocket: the very largest raft gets past only while the reach or the boathouse mooring is empty.
      const open = [a, b].includes('landing-side') ? 'b5' : '', solid: Box[] = [...sites(), ...ids.filter((q) => q !== a && q !== b && q !== open).map((q) => boxAt(berthPose(q, NEIGHBOUR), NEIGHBOUR))], r = route(berthPose(a, MAX_RAFT), berthPose(b, MAX_RAFT), MAX_RAFT, solid);
      expect(r, `${a} to ${b}`).not.toBeNull();
      for (const p of r!.points) expect(free(p, MAX_RAFT, solid, 0.15), `${a} to ${b} near ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(true);
      expect(r!.points.at(-1)).toMatchObject({ x: expect.closeTo(berthPose(b, MAX_RAFT).x, 3), z: expect.closeTo(berthPose(b, MAX_RAFT).z, 3) });
    }
  }, 120_000);
});

/** Step through both halves and make sure nothing that floats meets anything else. */
function watch(s: GameState, v: Voyage, a: string, b: string): void {
  const still = [...sites(), ...Object.values(s.houses).filter((h) => h.id !== v.main.house && h.id !== v.other?.house).map((h) => boxAt(berthPose(h.berth, h.raft), h.raft))], tug = { w: 2.3, d: 5.5 };
  for (const stage of ['out', 'in'] as const) for (let u = 0; u <= 1; u += 0.025) {
    const m = moment(v, 'main', stage, u), o = v.other && moment(v, 'other', stage, u), where = `${a} to ${b}, ${stage} ${u.toFixed(2)}`;
    expect(free(m.at, v.main.raft, o ? [...still, boxAt(o.at, v.other!.raft)] : still, 0.05), `our house, ${where}`).toBe(true);
    if (o) expect(free(o.at, v.other!.raft, [...still, boxAt(m.at, v.main.raft)], 0.05), `their house, ${where}`).toBe(true);
    for (const t of [m.tug, o?.tug]) if (t) expect(free(t, tug, o ? [...still, boxAt(m.at, v.main.raft), boxAt(o.at, v.other!.raft)] : [...still, boxAt(m.at, v.main.raft)], -0.05), `a tug, ${where}`).toBe(true);
  }
}
describe('a tow', () => {
  it('keeps the house and its tug clear of everything, in a full harbour', () => {
    for (const [i, [a, b]] of pairs.entries()) for (const raft of i % 4 ? [MAX_RAFT] : [{ w: 13, d: 12 }, MAX_RAFT]) { const s = harbour(a, raft, ids.filter((q) => q !== a && q !== b)); watch(s, planVoyage(s, 'home', b), a, b); }
  }, 240_000);
  it('never lets two houses changing places meet', () => {
    let seen = 0, tugs = 0;
    for (const [i, [a, b]] of pairs.entries()) for (const raft of i % 4 ? [MAX_RAFT] : [{ w: 13, d: 12 }, MAX_RAFT]) { const s = harbour(a, raft, ids.filter((q) => q !== a)), v = planVoyage(s, 'home', b); expect(v.other?.house).toBe(`n-${b}`); if (v.lag.in < 1 || v.lag.out < 1) seen++; if (v.main.out.tug && v.main.in.tug) tugs++; watch(s, v, a, b); }
    // And mostly you get to see both of them move.
    expect(seen).toBeGreaterThan(pairs.length); expect(tugs).toBeGreaterThan(pairs.length * 1.2);
  }, 240_000);
  it('still copes when giants hem it in', () => {
    const s = harbour('b2', MAX_RAFT, ids.filter((q) => q !== 'b2'), MAX_RAFT), v = planVoyage(s, 'home', 'b5');
    watch(s, v, 'b2', 'b5');
  }, 60_000);
});
