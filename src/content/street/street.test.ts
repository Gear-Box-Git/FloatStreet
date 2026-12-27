import '@/content';
import { describe, expect, it } from 'vitest';
import { gangwayEdges } from '@/build/access';
import { deriveLayout } from '@/build/layout';
import { doorsBlocked, itemProblem, roomProblem } from '@/build/rules';
import type { House, PlacedItem } from '@/core/types';
import { items, type Use } from '@/data/defs';
import { HouseNav, fromItem } from '@/sim/nav';
import { BERTHS } from '@/world/berths';
import { HOUSEHOLDS } from '.';

for (const b of Object.values(BERTHS)) gangwayEdges.set(b.id, b.edge);
/** Can somebody coming up the gangway use this? The same places to stand as the sim looks for. */
function usable(h: House, nav: HouseNav, it: PlacedItem, use: Use, wheels: boolean): boolean {
  const box = nav.boxes.get(it.id), land = nav.landing(wheels);
  if (!box || !land) return false;
  const p = fromItem(box, use.spot.x, use.spot.z), floor = box.y - it.y, sits = !wheels && (use.anim.startsWith('sit') || use.anim === 'sleep'), out = sits ? 0.45 : 0;
  const front = { x: p.x + Math.sin(box.rot + use.face) * out, z: p.z + Math.cos(box.rot + use.face) * out, y: floor };
  return !!nav.nearest(front, wheels, wheels ? 1.7 : 1.5, nav.areaOf(land, wheels), (x, z) => Math.abs(nav.heightAt(x, z, nav.levelOf(floor)) - floor) < 0.1 && nav.openLine({ x, z, y: floor }, { ...p, y: floor }));
}
const can = (h: House, nav: HouseNav, anim: string, wheels = false, ok: (it: PlacedItem) => boolean = () => true) =>
  Object.values(h.items).filter((it) => ok(it) && items.get(it.def).uses?.some((u) => u.anim === anim && usable(h, nav, it, u, wheels)));

describe.each(HOUSEHOLDS.map((h) => [h.house, h] as const))('%s', (id, home) => {
  const h = home.build(), nav = new HouseNav(h), layout = deriveLayout(h);
  it('follows the same building rules as the player', () => {
    expect(h).toMatchObject({ id, owner: 'neighbour' }); expect(Object.keys(h.rooms).length).toBeLessThanOrEqual(h.raft.maxRooms);
    expect(Object.values(h.rooms).map((r) => roomProblem(h, r)).filter(Boolean)).toEqual([]);
    expect(Object.values(h.items).map((i) => { const p = itemProblem(h, i, 0); return p && `${i.id} ${i.def}: ${p}`; }).filter(Boolean)).toEqual([]);
    expect(doorsBlocked(h)).toBe(0);
    const shown = new Set(layout.walls.flatMap((w) => w.openings.map((o) => o.id)));
    expect(Object.values(h.rooms).flatMap((r) => Object.keys(r.openings)).filter((o) => !shown.has(o)), 'windows and doors that do not fit').toEqual([]);
  });
  it('can be walked from the gangway to every room, and everything in it can be used', () => {
    expect(Object.keys(h.rooms).filter((r) => !nav.canReach(r, false).ok)).toEqual([]);
    const stuck = Object.values(h.items).filter((it) => it.at.kind !== 'roof').flatMap((it) => (items.get(it.def).uses ?? []).filter((u) => !usable(h, nav, it, u, false)).map((u) => `${it.id} ${it.def} ${u.id}`));
    expect(stuck).toEqual([]);
  });
  it('has a bed for everyone, and somewhere to cook, eat and wash', () => {
    const beds = can(h, nav, 'sleep'), small = beds.filter((b) => items.get(b.def).tags?.includes('child'));
    expect(beds.length - small.length).toBeGreaterThan(0); expect(small.length).toBe(home.people.some((p) => p.id === 'pip') ? 1 : 0);
    expect(can(h, nav, 'cook').length).toBeGreaterThan(0); expect(can(h, nav, 'eat').length + can(h, nav, 'sit').length).toBeGreaterThan(0);
    expect(can(h, nav, 'wash', false, (i) => items.get(i.def).category === 'bathroom').length).toBeGreaterThan(0);
  });
  it('lets a wheelchair in', () => {
    const ground = Object.values(h.rooms).filter((r) => r.level === 0);
    expect(ground.filter((r) => nav.canReach(r.id, true).ok).map((r) => r.id)).not.toEqual([]);
    if (id === 'finn-house') { expect(nav.canReach('finn-house.bunk', true).ok).toBe(true); expect(can(h, nav, 'sleep', true).map((i) => i.id)).toEqual(['finn-house.bunk.i0']); }
  });
  it('has people start on clear floor', () => { for (const p of home.people) expect(nav.clearance({ ...p, y: 0 }), p.id).toBeGreaterThan(0); });
});
