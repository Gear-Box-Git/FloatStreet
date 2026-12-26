/** Which part of a house a gathering suits, and what there is to say for it. */
import type { House, Id } from '@/core/types';
import { items } from '@/data/defs';
import type { NavPoint } from '@/sim/contracts';
import { navOf, type HouseNav } from '@/sim/nav';

export interface Venue {
  nav: HouseNav;
  /** The most open floor that everybody can get to, and good places to stand on it. */
  floor: { room: Id | null; name: string; x: number; z: number; y: number; spots: NavPoint[] };
  /** Room with a table and chairs that everybody can get to, or null for eating out on deck. */
  table: Id | null;
  chairs: number; soft: number; lamps: number; trimmings: number;
  /** A table stands ready, but somebody could not have reached it. */
  shut: boolean;
}
const STEP = 0.85;
const known = new WeakMap<HouseNav, Map<string, Venue>>();

/** `wheels`: is anybody coming who uses a wheelchair? */
export function venueOf(house: House, wheels: boolean): Venue {
  const nav = navOf(house), key = String(wheels), had = known.get(nav)?.get(key);
  if (had) return had;
  const v = measure(house, nav, wheels);
  known.set(nav, (known.get(nav) ?? new Map<string, Venue>()).set(key, v));
  return v;
}
function measure(house: House, nav: HouseNav, wheels: boolean): Venue {
  const walk = nav.landing(false), roll = nav.landing(true), area = walk ? nav.areaOf(walk, false) : 0, rolling = roll ? nav.areaOf(roll, true) : 0;
  const all = (room: Id) => !!area && nav.roomReachable(room, area, false) && (!wheels || nav.roomReachable(room, rolling, true)), on = (p: NavPoint) => nav.areaOf(p, false) === area && (!wheels || nav.areaOf(p, true) === rolling);
  const space = (f: { x: number; z: number; w: number; d: number; y: number }, deck: boolean): NavPoint[] => {
    const out: NavPoint[] = [];
    for (let x = f.x + 0.5; x < f.x + f.w - 0.3; x += STEP) for (let z = f.z + 0.5; z < f.z + f.d - 0.3; z += STEP) {
      const p = { x, z, y: f.y };
      if (deck && (nav.roomAt(x, z) || nav.wayAt(x, z) || Math.hypot(x - nav.gangway.x, z - nav.gangway.z) < 1.7)) continue;
      if (nav.clearance(p, false) > 0.12 && on(p)) out.push(p);
    }
    return out;
  };
  // Free floor is only a dance floor if it hangs together, so count what is near its own middle.
  const best = (spots: NavPoint[]) => {
    let top = { x: 0, z: 0, near: [] as NavPoint[] };
    for (const c of spots) { const near = spots.filter((p) => Math.hypot(p.x - c.x, p.z - c.z) < 2.6); if (near.length > top.near.length) top = { x: near.reduce((n, p) => n + p.x, 0) / near.length, z: near.reduce((n, p) => n + p.z, 0) / near.length, near }; }
    return top;
  };
  let floor: Venue['floor'] = { room: null, name: 'deck', x: nav.gangway.x, z: nav.gangway.z, y: 0, spots: [] };
  const deck = best(space({ x: 0, z: 0, w: house.raft.w, d: house.raft.d, y: 0 }, true));
  if (deck.near.length) floor = { room: null, name: 'deck', x: deck.x, z: deck.z, y: 0, spots: deck.near };
  for (const f of nav.layout.floors) {
    if (!all(f.room) || /bath|toilet/.test(house.rooms[f.room].def)) continue;
    const r = best(space(f, false));
    if (r.near.length > floor.spots.length) floor = { room: f.room, name: house.rooms[f.room].def.replaceAll('-', ' '), x: r.x, z: r.z, y: f.y, spots: r.near };
  }
  const things = Object.values(house.items), tables = things.filter((i) => items.find(i.def)?.category === 'tables').map((i) => nav.boxes.get(i.id)).filter((b) => b !== undefined);
  const at = (b: { x: number; z: number }) => tables.some((t) => Math.hypot(t.x - b.x, t.z - b.z) < 1.4), seats = new Map<Id | null, number>();
  let soft = 0, shut = false;
  for (const it of things) {
    const def = items.find(it.def), box = nav.boxes.get(it.id);
    if (!box || def?.category !== 'seating') continue;
    const room = it.at.kind === 'room' ? it.at.id : null, n = def.uses?.filter((u) => u.anim === 'sit-relax' || u.anim === 'eat' || (u.anim === 'sit' && !def.uses?.some((x) => x.anim === 'eat'))).length ?? 0;
    if (room && !all(room)) { if (nav.roomReachable(room, area, false) && at(box)) shut = true; continue; }
    if (def.uses?.some((u) => u.anim === 'eat' || u.anim === 'sit') && at(box)) seats.set(room, (seats.get(room) ?? 0) + n); else soft += n;
  }
  const table = [...seats].sort((a, b) => b[1] - a[1])[0];
  return { nav, floor, table: table ? table[0] : null, chairs: table?.[1] ?? 0, soft, lamps: things.filter((i) => items.find(i.def)?.category === 'lights').length, trimmings: things.filter((i) => ['rugs', 'plants', 'walls', 'clutter'].includes(items.find(i.def)?.category ?? '')).length, shut: shut && !table };
}
