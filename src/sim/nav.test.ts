import { describe, expect, it } from 'vitest';
import '../../tests/support/furnish';
import { newGame } from '@/app/newGame';
import type { Access, House } from '@/core/types';
import { look } from '@/data/palette';
import { addRoom, makeRoom } from '@/build/rooms';
import { accessPath, gangwayEdges, gangwayOf as drawnGap } from '@/build/access';
import { BERTHS } from '@/world/berths';
import { gangwayOf, jettyRoute, toHouse, toWorld } from './gangway';
import { HouseNav, navOf } from './nav';

const homes = () => newGame().houses;
const oda = (access: Access[] = []): House => ({ ...homes()['oda-house'], access: Object.fromEntries(access.map((a) => [a.id, a])) });
const steps: Access = homes()['oda-house'].access['oda.steps'];
const door = { x: steps.x, z: steps.z };
const ramp = (o: Partial<Access> = {}): Access => ({ id: 'r', kind: 'ramp', look: look('oak'), ...door, dir: 's', width: 1, legs: [{ length: 1.2, turn: 0 }, { length: 4.4, turn: -1 }], rail: true, ...o });
const kitchen = 'oda.kitchen';
/** Clear the deck so only the ramp is being judged. */
const bare = (h: House): House => ({ ...h, items: Object.fromEntries(Object.entries(h.items).filter(([, i]) => i.at.kind !== 'deck')) });

describe('getting about', () => {
  it('reaches every room of the starter house on foot', () => {
    const h = homes().home, n = navOf(h);
    for (const id of Object.keys(h.rooms)) expect(n.canReach(id, false), id).toEqual({ ok: true });
  });
  it('gives smooth, legal, sensible paths', () => {
    const h = homes().home, n = navOf(h), from = { x: 6.8, z: 10.2, y: 0 };
    for (const to of [{ x: 3.4, z: 4.2, y: 0 }, { x: 6.4, z: 3, y: 0 }, { x: 3.8, z: 7.6, y: 0 }, { x: 12, z: 4, y: 0 }]) {
      const p = n.path(from, to, false)!;
      expect(p).toBeTruthy();
      expect(Math.hypot(p[0].x - from.x, p[0].z - from.z)).toBeLessThan(0.75);
      let len = 0;
      for (let i = 1; i < p.length; i++) {
        const seg = Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z), k = Math.ceil(seg / 0.05); len += seg;
        for (let j = 0; j <= k; j++) expect(n.clearance({ x: p[i - 1].x + (p[i].x - p[i - 1].x) * j / k, z: p[i - 1].z + (p[i].z - p[i - 1].z) * j / k, y: 0 })).toBeGreaterThan(-0.06);
        // No hairpins: every bend after rounding is gentle.
        if (i > 1) { const a = Math.atan2(p[i - 1].x - p[i - 2].x, p[i - 1].z - p[i - 2].z), b = Math.atan2(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); expect(Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)))).toBeLessThan(1.6); }
      }
      expect(len).toBeLessThan(Math.hypot(to.x - from.x, to.z - from.z) * 2.6);
    }
  });
  it('knows three steps stop a wheelchair but not Mara', () => {
    const n = navOf(homes()['oda-house']);
    expect(n.canReach(kitchen, false).ok).toBe(true);
    const r = n.canReach(kitchen, true);
    expect(r.ok).toBe(false); expect(r.why).toMatch(/three steps/i);
  });
  it('lets a chair up a gentle ramp with a turn, and climbs evenly', () => {
    for (const turn of [-1, 1] as const) {
      const h = bare(oda([ramp({ legs: [{ length: 1.2, turn: 0 }, { length: 4.4, turn }] })]));
      const n = new HouseNav(h);
      if (turn === 1) { expect(n.canReach(kitchen, true).why).toMatch(/edge of the raft/); continue; }
      expect(n.canReach(kitchen, true)).toEqual({ ok: true });
      expect(n.canReach('oda.bed', true).ok).toBe(true);
      const p = n.path(n.landing(true)!, { x: 7.5, z: 4.5, y: 0.54 }, true)!;
      expect(p[0].y).toBe(0); expect(p.at(-1)!.y).toBeCloseTo(0.54);
      for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z), dy = p[i].y - p[i - 1].y; expect(dy).toBeGreaterThan(-0.001); expect(dy / d).toBeLessThan(0.13); }
    }
  });
  it('explains what is wrong with a way up, in plain words', () => {
    const why = (h: House) => new HouseNav(h).canReach(kitchen, true).why ?? 'fine';
    expect(why(bare(oda([ramp({ legs: [{ length: 2.7, turn: 0 }] })])))).toMatch(/too steep.*2\.7 m longer/);
    expect(why(bare(oda([ramp({ width: 0.8 })])))).toMatch(/80 cm wide/);
    expect(why(bare(oda([ramp({ x: 8.6 })])))).toMatch(/doesn’t meet/);
    expect(why(oda([]))).toMatch(/no way up/);
    const h = bare(oda([ramp()]));
    h.items = { ...h.items, x: { id: 'x', def: 'planter-box', look: look('oak'), at: { kind: 'deck' }, x: 3.2, z: 8.7, y: 0, rot: 0 } };
    expect(why(h)).toMatch(/planter box is standing in the way of the ramp/i);
  });
  it('rides a hoist straight up', () => {
    const h = bare(oda([{ id: 'h', kind: 'hoist', look: look('sun'), ...door, dir: 's', width: 1.1 }])), n = new HouseNav(h);
    expect(n.canReach(kitchen, true)).toEqual({ ok: true });
    const p = n.path(n.landing(true)!, { x: 7.5, z: 4.5, y: 0.54 }, true)!;
    const ride = p.findIndex((q, i) => i > 0 && Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z) < 1e-6);
    expect(p[ride].y - p[ride - 1].y).toBeCloseTo(0.54);
    const back = n.path({ x: 7.5, z: 4.5, y: 0.54 }, n.landing(true)!, true)!;
    expect(back.some((q, i) => i > 0 && back[i - 1].y - q.y > 0.5 && Math.hypot(q.x - back[i - 1].x, q.z - back[i - 1].z) < 1e-6)).toBe(true);
  });
  it('walks on the ramp as it is drawn', () => {
    const r = ramp(), h = bare(oda([r])), n = new HouseNav(h), line = accessPath(h, r);
    // Height and distance across from the drawn middle line.
    const on = (x: number, z: number) => line.slice(1).map((b, i) => {
      const a = line[i], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      return { off: Math.hypot(x - a.x - dx * t, z - a.z - dz * t), y: a.y + (b.y - a.y) * t };
    }).sort((a, b) => a.off - b.off)[0];
    for (const p of line.slice(1, -1)) expect(n.heightAt(p.x, p.z)).toBeCloseTo(p.y, 1);
    const slope = n.path(n.landing(true)!, { x: 7.5, z: 4.5, y: 0.54 }, true)!.filter((p) => p.y > 0.02 && p.y < 0.53);
    expect(slope.length).toBeGreaterThan(3);
    for (const p of slope) { const q = on(p.x, p.z); expect(q.off).toBeLessThan(0.3); expect(Math.abs(q.y - p.y)).toBeLessThan(0.05); }
  });
  it('reaches rooms brought down to the deck', () => {
    const h = bare(homes()['oda-house']);
    const low = { ...h, access: {}, rooms: Object.fromEntries(Object.entries(h.rooms).map(([id, r]) => [id, { ...r, raised: false }])) };
    const n = new HouseNav(low);
    for (const id of Object.keys(low.rooms)) expect(n.canReach(id, true), id).toEqual({ ok: true });
    expect(new HouseNav({ ...low, access: h.access }).canReach(kitchen, true).why).toMatch(/old steps are still/);
    const one = new HouseNav({ ...low, rooms: { ...low.rooms, 'oda.bed': h.rooms['oda.bed'] } });
    expect(one.canReach(kitchen, true).ok).toBe(true); expect(one.canReach('oda.bed', true).ok).toBe(false);
  });
  it('climbs stairs between floors, if there are any', () => {
    const h = structuredClone(homes().home); addRoom(h, makeRoom('study', { x: 1, z: 5, level: 1 }, false, 'up'));
    for (const [id, i] of Object.entries(h.items)) if (i.at.kind === 'room' && i.at.id === 'home.living') delete h.items[id];
    const n = new HouseNav(h);
    if (n.layout.stairs.length) expect(n.canReach('up', false).ok).toBe(true); else expect(n.canReach('up', false).why).toMatch(/no stairs/);
    expect(n.canReach('up', true).why).toMatch(/upstairs/);
  });
  it('keeps its grid when only colours change, and is quick', () => {
    const h = homes().home, a = navOf(h), id = Object.keys(h.items)[0];
    expect(navOf({ ...h, items: { ...h.items, [id]: { ...h.items[id], look: { ...h.items[id].look, c: ['red', 'red', 'red'] } } } })).toBe(a);
    const t = performance.now(); for (let i = 0; i < 10; i++) new HouseNav(h).canReach('home.bath', true);
    expect((performance.now() - t) / 10).toBeLessThan(60);
  });
});
describe('the jetty', () => {
  it('steps aboard through the gap drawn in the railing, at every berth', () => {
    for (const [id, b] of Object.entries(BERTHS)) {
      gangwayEdges.set(id, b.edge);
      const h = { ...homes().home, berth: id }, p = gangwayOf(h), gap = drawnGap(h), along = gap.side === 's' ? p.x : p.z;
      expect(gap.side, id).toBe(b.edge); expect(along - 0.34, id).toBeGreaterThan(gap.from); expect(along + 0.34, id).toBeLessThan(gap.to);
    }
    gangwayEdges.clear();
  });
  it('turns points between deck and harbour and back', () => {
    const h = homes()['oda-house'], w = toWorld(h, { x: 2, z: 3, y: 0 }, 0.4), b = toHouse(h, w, w.heading);
    expect(b.x).toBeCloseTo(2); expect(b.z).toBeCloseTo(3); expect(b.heading).toBeCloseTo(0.4);
  });
  it('walks from one gangway to the other along the planks', () => {
    const { home, 'oda-house': o } = homes(), r = jettyRoute(toWorld(home, gangwayOf(home)), toWorld(o, gangwayOf(o)));
    expect(r.length).toBeGreaterThan(2);
    for (const p of r.slice(1, -1)) { expect(p.x).toBeGreaterThan(0); expect(p.x).toBeLessThan(2.6); }
  });
});
