/** Good places for a cat, each with its reason. Pure: reads the house and the hour, writes nothing. */
import type { Draw } from '@/content/cats/cats';
import { railGaps } from '@/build/access';
import { items as itemDefs } from '@/data/defs';
import type { House, Id } from '@/core/types';
import type { NavPoint } from '@/sim/contracts';
import { fromItem, type HouseNav } from '@/sim/nav';
import { colourWord, shortName } from '@/sim/words';
import { BERTHS, JETTY_Y, WALKWAYS } from '@/world/berths';

export interface Place {
  draw: Draw; house: Id | null;
  /** Where it ends up, and which way it faces. */
  at: NavPoint; face: number;
  /** Where it jumps up from. Missing when the place is on the floor. */
  from?: NavPoint;
  item?: Id;
  /** Good for a proper sleep, not just a look round. */
  sleepy: boolean;
  /** What it is doing there: sitting, then sleeping. */
  sits: string; naps: string;
}

/** Where the sun is, as the harbour draws it: from the front, + to the right, in radians, and how high. Null after dark. */
export function sunAt(minute: number): { az: number; el: number } | null {
  if (minute < 380 || minute > 1090) return null;
  const keys = [[380, -62, 17], [540, -47, 43], [720, -36, 57], [930, 30, 46], [1056, 52, 23], [1090, 56, 18]], i = Math.max(0, keys.findIndex((k) => k[0] >= minute) - 1), [a, b] = [keys[i], keys[i + 1]], t = (minute - a[0]) / (b[0] - a[0]), deg = Math.PI / 180;
  return { az: (a[1] + (b[1] - a[1]) * t) * deg, el: (a[2] + (b[2] - a[2]) * t) * deg };
}
/** Is this bit of deck lit, or in the shade of a room? */
export function sunny(nav: HouseNav, p: NavPoint, sun: { az: number; el: number }): boolean {
  const reach = 2.7 / Math.tan(sun.el);
  for (let d = 0.2; d < reach; d += 0.3) if (nav.roomAt(p.x + Math.sin(sun.az) * d, p.z + Math.cos(sun.az) * d)) return false;
  return true;
}

const HALF = Math.PI / 2;
/** Floor a cat may lie on: clear of doors, ways up, stairs and the gangway, and tucked in against something so there is room to pass. */
export function restful(nav: HouseNav, p: NavPoint, tuck = 0.45): boolean {
  const room = nav.clearance(p);
  if (room < 0.01 || room > tuck || nav.wayAt(p.x, p.z)) return false;
  if (Math.hypot(p.x - nav.gangway.x, p.z - nav.gangway.z) < 1.5) return false;
  if (nav.ways.some((w) => Math.hypot(p.x - w.foot.x, p.z - w.foot.z) < 1.2)) return false;
  if (nav.layout.stairs.some((s) => Math.hypot(p.x - s.x, p.z - s.z) < 1.1)) return false;
  const level = nav.levelOf(p.y);
  return !nav.layout.walls.some((w) => w.level === level && w.openings.some((o) => { if (o.kind !== 'door') return false; const t = o.t / w.length, x = w.x0 + (w.x1 - w.x0) * t, z = w.z0 + (w.z1 - w.z0) * t; return Math.hypot(p.x - x, p.z - z) < 0.95; }));
}
const stand = (nav: HouseNav, p: NavPoint, reach = 0.8, area = 0): NavPoint | null => nav.nearest(p, false, reach, area);

export function placesIn(house: House, nav: HouseNav, minute: number, rand: () => number): Place[] {
  const out: Place[] = [], land = nav.landing(false), area = land ? nav.areaOf(land) : 0, sun = sunAt(minute), { w, d } = house.raft;
  if (!area) return out;
  const reach = (p: NavPoint, far = 0.8) => stand(nav, p, far, area), floorAt = (p: NavPoint) => { const q = reach(p, 0.6); return q && restful(nav, q) ? q : null; };
  const on = Object.values(house.items).filter((i) => i.on);
  for (const b of nav.boxes.values()) {
    const def = itemDefs.find(b.def), it = house.items[b.id];
    if (!def || !it || it.on || def.mount !== 'floor') continue;
    const floor = b.y - it.y, name = shortName(b.def), the = `the ${def.category === 'seating' || def.category === 'beds' ? `${colourWord(it.look.c[0])} ` : ''}${name}`, front = (x: number) => reach({ ...fromItem(b, x, b.d / 2 + 0.4), y: floor });
    const up = (draw: Draw, x: number, z: number, y: number, face: number, sleepy: boolean, sits: string, naps = sits) => {
      const from = front(x), at = { ...fromItem(b, x, z), y: floor + y };
      if (from && Math.hypot(from.x - at.x, from.z - at.z) < 1.5) out.push({ draw, house: house.id, at, from, face: b.rot + face, item: b.id, sleepy, sits, naps });
    };
    if (b.def === 'cot' || def.category === 'bathroom') continue; // the bath is a trap, and a cot is taken
    if (def.category === 'beds') { for (const s of [-1, 1]) up('bed', s * b.w * 0.27, b.d / 2 - 0.42, 0.515, s * 0.7, true, `Sitting at the end of ${the}`, `Asleep at the end of ${the}`); continue; }
    if (def.category === 'seating') {
      const seen = new Set<string>();
      for (const u of def.uses ?? []) { const k = `${u.spot.x}`; if (!u.spot.y || seen.has(k)) continue; seen.add(k); up('soft', u.spot.x, u.spot.z + 0.02, u.spot.y + 0.005, u.face + (rand() - 0.5) * 0.8, !!def.tags?.includes('soft'), `Sitting on ${the}`, `Asleep on ${the}`); }
      continue;
    }
    if (b.def === 'toy-box' && (it.look.shape.toys ?? 0.6) < 0.2) { up('box', 0, 0, 0.065, 0, true, 'In the box, because it is a box', 'Asleep in the box'); continue; }
    if (def.top && def.top < 1 && def.category !== 'outdoor') {
      const hob = b.def === 'cooker';
      for (const x of b.w > 1 ? [-b.w * 0.3, b.w * 0.3] : [0]) {
        const at = fromItem(b, x, 0);
        if (b.w < 0.42 || on.some((i) => { const q = nav.boxes.get(i.id); return i.on === b.id && q && Math.hypot(q.x - at.x, q.z - at.z) < 0.24 + Math.max(q.w, q.d) / 2; })) continue;
        if (!hob) up('top', x, 0, def.top, (rand() - 0.5) * 1.2, false, `Sitting on ${the}, where cats don’t go`, `Resting on ${the}`);
      }
      if (hob) for (const s of [-1, 1]) { const p = floorAt({ ...fromItem(b, s * 0.62, b.d / 2 + 0.24), y: floor }); if (p) out.push({ draw: 'warm', house: house.id, at: p, face: b.rot + s * 0.6, item: b.id, sleepy: true, sits: 'Sitting where the cooker is warm', naps: 'Asleep where the cooker is warm' }); }
      continue;
    }
    if (def.category === 'plants') for (const s of [-1, 1]) { const p = floorAt({ ...fromItem(b, s * (b.w / 2 + 0.27), 0.02), y: floor }); if (p) out.push({ draw: 'plant', house: house.id, at: p, face: b.rot + s * 0.3, item: b.id, sleepy: false, sits: `Sitting beside ${the}`, naps: `Dozing beside ${the}` }); }
  }
  // Sun on the deck, and sun through windows.
  if (sun) {
    for (let i = 0; i < 24; i++) {
      const p = { x: 0.4 + rand() * (w - 0.8), y: 0, z: 0.4 + rand() * (d - 0.8) };
      if (!nav.roomAt(p.x, p.z) && restful(nav, p, 0.4) && nav.areaOf(p) === area && sunny(nav, p, sun)) out.push({ draw: 'sun', house: house.id, at: { ...p, y: nav.heightAt(p.x, p.z) }, face: sun.az + (rand() - 0.5) * 1.6, sleepy: true, sits: 'Sitting in the sun', naps: 'Asleep in a patch of sun' });
    }
    for (const q of nav.layout.walls) {
      if (q.other || !q.room) continue;
      const n = q.side === 'n' ? [0, -1] : q.side === 's' ? [0, 1] : q.side === 'e' ? [1, 0] : [-1, 0], facing = n[0] * Math.sin(sun.az) + n[1] * Math.cos(sun.az);
      if (facing < 0.25) continue;
      for (const o of q.openings) if (o.kind !== 'door') {
        const t = o.t / q.length, far = Math.min(1.7, Math.max(0.55, 1.5 / Math.tan(sun.el))), p = reach({ x: q.x0 + (q.x1 - q.x0) * t - Math.sin(sun.az) * far, y: q.y, z: q.z0 + (q.z1 - q.z0) * t - Math.cos(sun.az) * far }, 0.5);
        if (p && restful(nav, p, 0.7) && nav.roomAt(p.x, p.z, nav.levelOf(p.y)) === q.room) out.push({ draw: 'sun', house: house.id, at: p, face: sun.az + rand() - 0.5, sleepy: true, sits: 'Sitting in the sun from the window', naps: 'Asleep in the sun from the window' });
      }
    }
  }
  // The edge, where the fish are.
  for (let i = 0; i < 10; i++) {
    const s = Math.floor(rand() * 3), p = s === 0 ? { x: 0.6 + rand() * (w - 1.2), y: 0, z: d - 0.28 } : { x: s === 1 ? 0.28 : w - 0.28, y: 0, z: 0.6 + rand() * (d - 1.2) };
    if (!nav.roomAt(p.x, p.z) && restful(nav, p) && nav.areaOf(p) === area) out.push({ draw: 'edge', house: house.id, at: p, face: s === 0 ? 0 : s === 1 ? -HALF : HALF, sleepy: false, sits: 'Watching the water', naps: 'Dozing by the water' });
  }
  // A flat top rail, for cats with a head for heights.
  if (house.exterior.railing === 'rail-cable') {
    const gaps = railGaps(house);
    for (let i = 0; i < 6; i++) {
      const s = (['s', 'e', 'w'] as const)[Math.floor(rand() * 3)], len = s === 's' ? w : d, t = 0.8 + rand() * (len - 1.6);
      if (gaps.some((g) => g.side === s && t > g.from - 0.5 && t < g.to + 0.5)) continue;
      const line = s === 'e' ? w - 0.06 : 0.06, at = s === 's' ? { x: t, z: d - 0.06 } : { x: line, z: t }, inn = s === 's' ? { x: t, z: d - 0.62 } : { x: s === 'e' ? w - 0.62 : 0.62, z: t }, from = stand(nav, { ...inn, y: 0 }, 0.3, area);
      if (from && !nav.roomAt(from.x, from.z)) out.push({ draw: 'rail', house: house.id, at: { ...at, y: 1.036 }, from, face: s === 's' ? 0 : s === 'e' ? HALF : -HALF, sleepy: false, sits: 'Sitting on the rail', naps: 'Dozing on the rail' });
    }
  }
  // A wall worth looking at.
  for (let i = 0; i < 4; i++) {
    const q = nav.layout.walls[Math.floor(rand() * nav.layout.walls.length)];
    if (!q || q.kind === 'open' || q.level) continue;
    const t = 0.25 + rand() * 0.5, x = q.x0 + (q.x1 - q.x0) * t, z = q.z0 + (q.z1 - q.z0) * t, n = q.side === 'n' ? [0, 1] : q.side === 's' ? [0, -1] : q.side === 'e' ? [-1, 0] : [1, 0], p = reach({ x: x + n[0] * 0.34, y: q.y, z: z + n[1] * 0.34 }, 0.3);
    if (p && restful(nav, p, 0.3)) out.push({ draw: 'wall', house: house.id, at: p, face: Math.atan2(-n[0], -n[1]), sleepy: false, sits: 'Staring at a bit of wall', naps: 'Staring at a bit of wall' });
  }
  return out;
}

/** Turn a little, if need be, so that no tail or leg ends up in a wall. `flat` means stretched out on its side. */
export function fit(nav: HouseNav, at: NavPoint, face: number, flat: 1 | -1 | 0 = 0): number {
  const room = (h: number) => { const s = Math.sin(h), c = Math.cos(h), spots: [number, number][] = [[0, 0.24], [0, -0.42], ...(flat ? [[flat * 0.26, 0.12], [flat * 0.26, -0.16]] as [number, number][] : [])]; return Math.min(...spots.map(([x, z]) => nav.clearance({ x: at.x + c * x + s * z, y: at.y, z: at.z - s * x + c * z }))); };
  let best = face, score = -Infinity;
  for (let i = 0; i < 16; i++) { const by = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8), n = Math.min(-0.17, room(face + by)) * 12 - Math.abs(by) * 0.35; if (n > score) { score = n; best = face + by; } }
  return best;
}
/** Is this place still there after somebody has moved the furniture? */
export function stillThere(p: Place, nav: HouseNav): boolean {
  if (p.draw === 'rail') return nav.house.exterior.railing === 'rail-cable' && !!p.from && nav.clearance(p.from) >= -0.02 && p.at.x < nav.house.raft.w && p.at.z < nav.house.raft.d && !railGaps(nav.house).some((g) => { const t = g.side === 's' || g.side === 'n' ? p.at.x : p.at.z, near = g.side === 's' ? p.at.z > nav.house.raft.d - 0.2 : g.side === 'e' ? p.at.x > nav.house.raft.w - 0.2 : g.side === 'w' ? p.at.x < 0.2 : p.at.z < 0.2; return near && t > g.from && t < g.to; });
  if (!p.from) return nav.clearance(p.at) > -0.08 && Math.abs(nav.heightAt(p.at.x, p.at.z, nav.levelOf(p.at.y)) - p.at.y) < 0.1;
  const it = p.item ? nav.house.items[p.item] : undefined, b = p.item ? nav.boxes.get(p.item) : undefined;
  if (!it || !b) return false;
  const px = p.at.x - b.x, pz = p.at.z - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot), y = p.at.y - (b.y - it.y);
  return Math.abs(px * c - pz * s) < b.w / 2 && Math.abs(px * s + pz * c) < b.d / 2 && y > 0.02 && y < 1.05;
}

/* ---------- Out on the jetties ---------- */
/** Lamp posts and the ends of gangways need leaving clear. */
const onJetty = (x: number, z: number): boolean => !Object.values(BERTHS).some((b) => Math.hypot(b.jetty.x - x, b.jetty.z - z) < 1.5);
const BENCHES = [[-37, -52.6], [9.5, -52.6], [-8, -52.6], [-19, -52.6]];
/** Lamp posts and mooring bollards, set out as world/harbour.ts puts them. */
const POSTS: [number, number][] = (() => {
  const [main, west, q] = WALKWAYS, line = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n), out: [number, number][] = [];
  for (const z of line(14.2, q.z1, 6)) out.push([main.x1 - 0.12, z]); for (const z of line(west.z1 - 0.6, q.z1, 3)) out.push([west.x0 + 0.12, z]);
  for (const x of line(q.x0 + 1, q.x1 - 1, 6)) out.push([x, q.z1 - 0.7], [x, q.z0 + 0.7]);
  for (let x = q.x0 + 3.3; x < q.x1; x += 5) out.push([x, q.z1 - 0.35], [x, q.z0 + 0.35]);
  return out;
})();
/** Spots within a walk of a point. */
export function placesOut(near: { x: number; z: number }, minute: number, rand: () => number, far = 24): Place[] {
  const out: Place[] = [], close = (x: number, z: number) => Math.hypot(x - near.x, z - near.z) < far, sun = !!sunAt(minute);
  for (let i = 0; i < 10; i++) for (const w of WALKWAYS) {
    const quay = w.id === 'quay', left = rand() < 0.5, x = quay ? w.x0 + 1 + rand() * (w.x1 - w.x0 - 2) : left ? w.x0 + 0.33 : w.x1 - 0.42, z = quay ? (left ? w.z0 + 0.35 : w.z1 - 0.35) : w.z0 + 1 + rand() * (w.z1 - w.z0 - 2);
    if (!close(x, z) || !onJetty(x, z) || POSTS.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.55)) continue;
    // Along the quay's front edge the finger jetties join it: people come that way.
    if (quay && !left && WALKWAYS.some((q) => q !== w && x > q.x0 - 0.4 && x < q.x1 + 0.4)) continue;
    const face = quay ? (left ? Math.PI : 0) : left ? -HALF : HALF;
    out.push({ draw: 'jetty', house: null, at: { x, y: JETTY_Y, z }, face: rand() < 0.35 ? face + Math.PI : face, sleepy: sun, sits: rand() < 0.5 ? 'Watching the water go by' : 'Sitting on the jetty', naps: 'Asleep on warm boards' });
  }
  for (const [x, z] of BENCHES) for (const s of [-0.4, 0.4]) if (close(x, z)) out.push({ draw: 'bench', house: null, at: { x: x + s, y: JETTY_Y + 0.46, z: z - 0.03 }, from: { x: x + s, y: JETTY_Y, z: z - 0.62 }, face: Math.PI + (rand() - 0.5) * 0.6, sleepy: true, sits: 'Sitting on the bench', naps: 'Asleep on the bench' });
  return out;
}
