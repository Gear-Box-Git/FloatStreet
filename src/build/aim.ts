/** Turns "the finger is here" into "the thing would go there", with snapping. Pure, so it is tested without a screen. */
import type { House, Id, PlacedItem, Room, Side, Turn } from '@/core/types';
import { clamp } from '@/core/util';
import { items as itemDefs, openings as openingDefs, rooms as roomDefs } from '@/data/defs';
import { DIR, FACE_FROM, halfExtent, inBox, SIDE_LIST, type Point } from './boxes';
import { STOREY, WALL_H, WALL_T, type HouseLayout, type RoomSpot } from './contracts';
import { deriveLayout, houseToRoom, itemBox, roomFloorY, roomRect, turnSide } from './layout';
import { makeRoom } from './rooms';
import { doorsBlocked, isCurtain, itemProblem, nearestSpot, onWall, openingBlocked, openingProblem, openingsOn, roomProblem, sizeOf } from './rules';

/** A line of sight in house space. `at(y)` is where it passes height y. */
export interface Sight { at(y: number): Point; /** Direction the eye looks, along the ground. */ away: Point }
export function sightFrom(plane: (y: number) => Point | null): Sight | null {
  const low = plane(0), high = plane(STOREY);
  if (!low || !high) return null;
  return { at: (y) => ({ x: low.x + ((high.x - low.x) * y) / STOREY, z: low.z + ((high.z - low.z) * y) / STOREY }), away: { x: low.x - high.x, z: low.z - high.z } };
}

/* ---------- Rooms ---------- */
export interface RoomAim { spot: RoomSpot; reason: string | null }
const touches = (a: { x: number; z: number; w: number; d: number }, b: typeof a) =>
  (a.x === b.x + b.w || b.x === a.x + a.w) ? a.z < b.z + b.d && b.z < a.z + a.d : (a.z === b.z + b.d || b.z === a.z + a.d) && a.x < b.x + b.w && b.x < a.x + a.w;

/** A room takes the height of the rooms it joins. Set down on its own, it goes on the deck. */
export function heightFor(house: House, def: string, x: number, z: number, rot: Turn, id?: Id): boolean {
  const r = roomRect({ def, x, z, rot }), me = id ? house.rooms[id] : undefined;
  if (me && me.x === x && me.z === z && me.rot === rot && me.level === 0) return me.raised;
  const next = Object.values(house.rooms).filter((o) => o.id !== id && o.level === 0 && touches(r, roomRect(o)));
  return next.length ? (next.some((o) => o.raised === me?.raised) ? me!.raised : next[0].raised) : false;
}
export function aimRoom(house: House, def: string, rot: Turn, centre: Point, id?: Id): RoomAim {
  const flat = roomRect({ def, x: 0, z: 0, rot }), fx = centre.x - flat.w / 2, fz = centre.z - flat.d / 2, ex = Math.round(fx), ez = Math.round(fz);
  const at = (x: number, z: number, level: 0 | 1): RoomAim => {
    const r = { x, z, w: flat.w, d: flat.d };
    const under = level ? Object.values(house.rooms).find((o) => { const q = roomRect(o); return o.level === 0 && o.id !== id && q.x < r.x + r.w && r.x < q.x + q.w && q.z < r.z + r.d && r.z < q.z + q.d; }) : undefined;
    const spot: RoomSpot = { x, z, rot, level, raised: level ? !!under?.raised : heightFor(house, def, x, z, rot, id) };
    return { spot, reason: roomProblem(house, { ...spot, def, ...(id ? { id } : {}) }) };
  };
  const near: [number, number][] = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) near.push([ex + i, ez + j]);
  const far = ([x, z]: [number, number]) => Math.hypot(x - fx, z - fz);
  near.sort((a, b) => far(a) - far(b));
  const exact = at(ex, ez, 0), joins = (x: number, z: number) => Object.values(house.rooms).some((o) => o.id !== id && o.level === 0 && touches({ x, z, w: flat.w, d: flat.d }, roomRect(o)));
  if (!exact.reason) {
    if (joins(ex, ez)) return exact;
    // A hair's breadth from sharing a wall almost always means it should.
    for (const [x, z] of near) if (far([x, z]) < 0.9 && joins(x, z)) { const a = at(x, z, 0); if (!a.reason) return a; }
    return exact;
  }
  const over = Object.values(house.rooms).reduce((sum, o) => { const q = roomRect(o); return o.level || o.id === id ? sum : sum + Math.max(0, Math.min(ex + flat.w, q.x + q.w) - Math.max(ex, q.x)) * Math.max(0, Math.min(ez + flat.d, q.z + q.d) - Math.max(ez, q.z)); }, 0) / (flat.w * flat.d);
  // Held mostly over other rooms means upstairs; otherwise look for a gap beside the finger.
  for (const level of over > 0.6 ? [1, 0] as const : [0, 1] as const) for (const [x, z] of near) {
    if (far([x, z]) > 1.1) continue;
    const a = at(x, z, level);
    if (!a.reason) return a;
  }
  return over > 0.6 ? at(ex, ez, 1) : exact;
}

/* ---------- Items ---------- */
export interface ItemAim { item: PlacedItem; reason: string | null }
export interface AimOptions { snap: boolean; level: 0 | 1; /** Still choosing which way it faces: turn its back to the wall. */ settleTurn: boolean; /** From `doorsBlocked`, worked out once per drag. */ doors?: number }
const tidy = (v: number, step: number) => Math.round(v / step) * step;

/** Where on a room's inside wall the eye is looking, the nearest wall first. Walls between rooms are cut low, so outer ones win. */
export function wallUnder(house: House, sight: Sight, level: 0 | 1, layout = deriveLayout(house)): { room: Room; side: Side; t: number; y: number } | null {
  let best: { room: Room; side: Side; t: number; y: number; score: number } | null = null;
  for (const room of Object.values(house.rooms)) {
    if (room.level !== level) continue;
    const r = roomRect(room), floor = roomFloorY(room), a = sight.at(0), b = sight.at(STOREY);
    for (const side of SIDE_LIST) {
      const [nx, nz] = DIR[side];
      if (sight.away.x * nx + sight.away.z * nz <= 0) continue;
      const line = side === 'n' ? r.z : side === 's' ? r.z + r.d : side === 'w' ? r.x : r.x + r.w;
      const [from, to] = nx ? [a.x, b.x] : [a.z, b.z];
      const y = ((line - from) / (to - from)) * STOREY, p = sight.at(y), up = y - floor;
      if (up < 0 || up > WALL_H || p.x < r.x - 0.01 || p.x > r.x + r.w + 0.01 || p.z < r.z - 0.01 || p.z > r.z + r.d + 0.01) continue;
      const outer = layout.walls.some((s) => s.room === room.id && s.side === side && !s.other && p.x >= s.x0 - 0.01 && p.x <= s.x1 + 0.01 && p.z >= s.z0 - 0.01 && p.z <= s.z1 + 0.01);
      const score = (outer ? 100 : up > 1.35 ? -100 : 0) + y;
      const local = houseToRoom(room, p.x, p.z), own = SIDE_LIST.find((s) => turnSide(s, room.rot) === side)!;
      if (!best || score > best.score) best = { room, side: own, t: own === 'n' || own === 's' ? local.x : local.z, y: up, score };
    }
  }
  return best;
}

export function aimItem(house: House, it: PlacedItem, sight: Sight, grab: Point, o: AimOptions): ItemAim {
  const def = itemDefs.get(it.def), { on: _on, wall: _wall, ...bare } = it;
  const judged = (item: PlacedItem): ItemAim => ({ item, reason: itemProblem(house, item, o.doors) });
  if (def.mount === 'surface') return aimSurface(house, bare, sight, grab, o, judged);
  if (def.mount === 'wall') {
    const layout = deriveLayout(house), hit = wallUnder(house, sight, o.level, layout);
    if (!hit) return { item: it, reason: 'It needs a wall to hang on.' };
    const { w, h } = sizeOf(it), size = roomDefs.get(hit.room.def), len = hit.side === 'n' || hit.side === 's' ? size.w : size.d;
    let t = clamp(hit.t, w / 2 + 0.03, Math.max(w / 2 + 0.03, len - w / 2 - 0.03)), y = clamp(hit.y - h / 2, 0.25, Math.max(0.25, WALL_H - h - 0.08));
    if (isCurtain(def)) {
      y = 0;
      const win = openingsOn(hit.room, hit.side, layout).filter((q) => q.kind === 'window').sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
      if (win && Math.abs(win.t - t) < 1) t = win.t;
    } else if (o.snap) { t = tidy(t, 0.1); const eye = 1.55 - h / 2; y = Math.abs(y - eye) < 0.22 ? eye : tidy(y, 0.05); }
    const place = (at: number): PlacedItem => ({ ...bare, at: { kind: 'room', id: hit.room.id }, ...onWall(hit.room, hit.side, at, y) });
    const first = judged(place(t));
    if (!first.reason || !o.snap) return first;
    for (let d = 0.1; d < 0.8; d += 0.1) for (const s of [-1, 1]) { const q = judged(place(t + d * s)); if (!q.reason) return q; }
    return first;
  }
  // On the floor. Each room is tried at its own height, so a raised floor is found where it is seen.
  const box = { ...sizeOf(it), rot: 0 };
  const room = Object.values(house.rooms).find((r) => { const q = roomRect(r), p = sight.at(roomFloorY(r)); return r.level === o.level && p.x + grab.x >= q.x && p.x + grab.x <= q.x + q.w && p.z + grab.z >= q.z && p.z + grab.z <= q.z + q.d; });
  const at: PlacedItem['at'] = room ? { kind: 'room', id: room.id } : { kind: 'deck' };
  const p = sight.at(room ? roomFloorY(room) : 0), g = { x: p.x + grab.x, z: p.z + grab.z }, l = room ? houseToRoom(room, g.x, g.z) : g;
  const size = room ? roomDefs.get(room.def) : { w: house.raft.w, d: house.raft.d }, edge = room ? WALL_T / 2 + 0.01 : 0.12;
  let rot = it.rot;
  const wasRoom = it.at.kind === 'room' ? house.rooms[it.at.id] : undefined;
  // Keep facing the same way in the world when it crosses into a room that is turned.
  if ((wasRoom?.rot ?? 0) !== (room?.rot ?? 0)) rot += (((wasRoom?.rot ?? 0) - (room?.rot ?? 0)) * Math.PI) / 2;
  const table = o.snap && def.category === 'seating' && def.size.w < 0.75 ? besideTable(house, it, at, l) : null;
  if (table) { const q = judged({ ...bare, at, y: 0, ...table }); if (!q.reason) return q; }
  if (room && o.snap && o.settleTurn && def.mount === 'floor') {
    const gaps: [Side, number][] = [['n', l.z], ['s', size.d - l.z], ['w', l.x], ['e', size.w - l.x]];
    const [side, gap] = gaps.sort((a, b) => a[1] - b[1])[0];
    if (gap < box.d / 2 + 0.6) rot = FACE_FROM[side];
  }
  const half = halfExtent({ ...box, rot }), lo = { x: edge + half.x, z: edge + half.z }, hi = { x: size.w - lo.x, z: size.d - lo.z };
  const fit = (v: number, a: number, b: number) => {
    if (b < a) return (a + b) / 2;
    if (o.snap) { if (v < a + 0.3) return a; if (v > b - 0.3) return b; v = tidy(v, 0.1); }
    return clamp(v, a, b);
  };
  const first = judged({ ...bare, at, x: fit(l.x, lo.x, hi.x), z: fit(l.z, lo.z, hi.z), y: 0, rot });
  if (!first.reason || !o.snap) return first;
  // Slide to the nearest gap so a finger does not have to be exact.
  const slid = nearestSpot(house, first.item, 0.45);
  return slid ? { item: slid, reason: null } : first;
}

/** Tuck a small chair in at the nearest side of a table, facing it. */
function besideTable(house: House, it: PlacedItem, at: PlacedItem['at'], p: Point): { x: number; z: number; rot: number } | null {
  const mine = sizeOf(it);
  for (const t of Object.values(house.items)) {
    const def = itemDefs.find(t.def);
    if (!def || (def.category !== 'tables' && !def.tags?.includes('desk') && t.def !== 'games-table') || t.on || t.at.kind !== at.kind || (at.kind === 'room' && at.id !== (t.at as { id: Id }).id) || sizeOf(t).h < 0.6) continue;
    const s = sizeOf(t), c = Math.cos(t.rot), n = Math.sin(t.rot), dx = p.x - t.x, dz = p.z - t.z, u = dx * c - dz * n, v = dx * n + dz * c;
    const ends = Math.abs(u) - s.w / 2 > Math.abs(v) - s.d / 2, out = ends ? s.w / 2 : s.d / 2, away = Math.abs(ends ? u : v), sign = Math.sign(ends ? u : v) || 1;
    if (away > out + mine.d / 2 + 0.4 || away < out * 0.4 || Math.abs(ends ? v : u) > (ends ? s.d : s.w) / 2 + 0.1) continue;
    const far = (out + mine.d / 2 + 0.02) * sign, side = clamp(tidy(ends ? v : u, 0.1), -(ends ? s.d : s.w) / 2 + mine.w / 2, (ends ? s.d : s.w) / 2 - mine.w / 2);
    const [lu, lv] = ends ? [far, side] : [side, far];
    return { x: t.x + lu * c + lv * n, z: t.z - lu * n + lv * c, rot: t.rot + (ends ? (sign > 0 ? -Math.PI / 2 : Math.PI / 2) : sign > 0 ? Math.PI : 0) };
  }
  return null;
}

function aimSurface(house: House, it: PlacedItem, sight: Sight, grab: Point, o: AimOptions, judged: (i: PlacedItem) => ItemAim): ItemAim {
  let best: { base: PlacedItem; y: number; p: Point; far: number } | null = null;
  for (const base of Object.values(house.items)) {
    const top = itemDefs.find(base.def)?.top, room = base.at.kind === 'room' ? house.rooms[base.at.id] : undefined;
    if (top === undefined || base.id === it.id || base.at.kind === 'roof' || (room?.level ?? 0) !== o.level) continue;
    const y = (room ? roomFloorY(room) : 0) + base.y + top, s = sight.at(y), p = { x: s.x + grab.x, z: s.z + grab.z }, box = itemBox(house, base);
    const far = inBox(box, p) ? 0 : inBox(box, p, o.snap ? 0.35 : 0.08) ? 1 : 2;
    if (far < 2 && (!best || far < best.far || (far === best.far && y > best.y))) best = { base, y, p, far };
  }
  if (!best) {
    const p = sight.at(0);
    return { item: { ...it, at: { kind: 'deck' }, x: p.x + grab.x, z: p.z + grab.z, y: 0 }, reason: 'It needs a table or a shelf to stand on.' };
  }
  const { base, p } = best, room = base.at.kind === 'room' ? house.rooms[base.at.id] : undefined, l = room ? houseToRoom(room, p.x, p.z) : p;
  const s = sizeOf(base), m = sizeOf(it), c = Math.cos(base.rot), n = Math.sin(base.rot), dx = l.x - base.x, dz = l.z - base.z;
  const wide = Math.max(0, s.w / 2 - Math.min(m.w, m.d) / 2), deep = Math.max(0, s.d / 2 - Math.min(m.w, m.d) / 2);
  const put = (u: number, v: number): PlacedItem => { u = clamp(u, -wide, wide); v = clamp(v, -deep, deep); return { ...it, at: { ...base.at }, on: base.id, x: base.x + u * c + v * n, z: base.z - u * n + v * c, y: base.y + itemDefs.get(base.def).top! }; };
  let u = dx * c - dz * n, v = dx * n + dz * c;
  if (o.snap) { u = Math.abs(u) < 0.1 ? 0 : tidy(u, 0.05); v = Math.abs(v) < 0.08 ? 0 : tidy(v, 0.05); }
  const first = judged(put(u, v));
  if (!first.reason || !o.snap) return first;
  for (let r = 0.1; r < 0.7; r += 0.1) for (let k = 0; k < 8; k++) { const q = judged(put(u + Math.cos((k * Math.PI) / 4) * r, v + Math.sin((k * Math.PI) / 4) * r)); if (!q.reason) return q; }
  return first;
}

/* ---------- Windows and doors ---------- */
export interface OpeningAim { room: Id; side: Side; t: number; reason: string | null }
export function aimOpening(house: House, def: string, id: Id, sight: Sight, level: 0 | 1, snap: boolean, layout?: HouseLayout): OpeningAim | null {
  const hit = wallUnder(house, sight, level, layout);
  return hit && fitOpening(house, def, id, hit.room.id, hit.side, hit.t, snap);
}
export function fitOpening(house: House, def: string, id: Id, room: Id, side: Side, t: number, snap: boolean): OpeningAim {
  const { w } = openingDefs.get(def), r = roomDefs.get(house.rooms[room].def), len = side === 'n' || side === 's' ? r.w : r.d, edge = w / 2 + 0.11;
  const judge = (at: number): OpeningAim => {
    const rooms = Object.fromEntries(Object.entries(house.rooms).map(([k, v]) => { const { [id]: _gone, ...rest } = v.openings; return [k, { ...v, openings: rest }]; }));
    const look = openingDefs.get(def).look, clear: House = { ...house, rooms };
    const after: House = { ...house, rooms: { ...rooms, [room]: { ...rooms[room], openings: { ...rooms[room].openings, [id]: { side, def, t: at, look } } } } };
    return { room, side, t: at, reason: openingProblem(clear, after, room, id) ?? openingBlocked(clear, after, room, id) };
  };
  const want = clamp(snap ? (Math.abs(t - len / 2) < 0.25 ? len / 2 : tidy(t, 0.1)) : t, edge, Math.max(edge, len - edge)), first = judge(want);
  if (!first.reason || !snap) return first;
  for (let d = 0.1; d < 0.9; d += 0.1) for (const s of [-1, 1]) { const at = want + d * s; if (at >= edge && at <= len - edge) { const q = judge(at); if (!q.reason) return q; } }
  return first;
}

/* ---------- Put it somewhere for me ---------- */
export function findRoomSpot(house: House, def: string, furnished = true): RoomSpot | null {
  const doors = doorsBlocked(house);
  for (const level of [0, 1] as const) {
    let best: { spot: RoomSpot; score: number } | undefined;
    for (const rot of [0, 1, 3, 2] as Turn[]) {
      const f = roomRect({ def, x: 0, z: 0, rot });
      for (let x = 0; x + f.w <= house.raft.w; x++) for (let z = 0; z + f.d <= house.raft.d; z++) {
        const r = { x, z, w: f.w, d: f.d }, floor = Object.values(house.rooms).filter((o) => o.level === level).map(roomRect);
        const raised = level ? !!Object.values(house.rooms).find((o) => o.level === 0)?.raised : heightFor(house, def, x, z, rot);
        // Snug against the others, towards the back, windows still facing out.
        const shared = floor.reduce((sum, q) => sum + (touches(r, q) ? Math.max(Math.min(r.x + r.w, q.x + q.w) - Math.max(r.x, q.x), Math.min(r.z + r.d, q.z + q.d) - Math.max(r.z, q.z)) : 0), 0);
        const score = shared * 2 - z * 0.6 - rot * 0.8 - Math.abs(x + f.w / 2 - house.raft.w / 2) * 0.1;
        if (best && score <= best.score) continue;
        const spot: RoomSpot = { x, z, rot, level, raised };
        if (roomProblem(house, { ...spot, def })) continue;
        // Leave the kitchen counter alone if there is somewhere else to join on.
        const made = makeRoom(def, spot, furnished, '?'), joined: House = { ...house, rooms: { ...house.rooms, '?': made.room }, items: { ...house.items, ...Object.fromEntries(made.items.map((i) => [i.id, i])) } }, real = score - 6 * Math.max(0, doorsBlocked(joined) - doors);
        if (!best || real > best.score) best = { spot, score: real };
      }
    }
    if (best) return (best as { spot: RoomSpot }).spot;
  }
  return null;
}

/** First good place for a piece: along a wall facing in, on a table, or by a window, starting with the room asked for. */
export function findItemSpot(house: House, it: PlacedItem, first: Id | null, level: 0 | 1): PlacedItem | null {
  const def = itemDefs.get(it.def), doors = doorsBlocked(house);
  // With no room asked for, go by what each kind of room usually holds: a wardrobe belongs with a bed.
  const suits = (r: Room) => { const list = roomDefs.get(r.def).furniture; return list.some((f) => f.def === def.id) ? 2 : list.some((f) => itemDefs.find(f.def)?.category === def.category) ? 1 : 0; };
  const rooms = Object.values(house.rooms).filter((r) => r.level === level).sort((a, b) => Number(b.id === first) - Number(a.id === first) || suits(b) - suits(a) || a.id.localeCompare(b.id));
  const fine = (q: PlacedItem) => !itemProblem(house, q, doors);
  if (def.mount === 'surface') {
    const place = (at: PlacedItem['at']) => {
      for (const base of Object.values(house.items)) {
        const top = itemDefs.find(base.def)?.top;
        if (top === undefined || base.at.kind !== at.kind || (at.kind === 'room' && (base.at as { id: Id }).id !== at.id)) continue;
        const s = sizeOf(base), c = Math.cos(base.rot), n = Math.sin(base.rot);
        for (const f of [0, 0.3, -0.3, 0.55, -0.55, 0.75, -0.75]) { const u = (f * s.w) / 2, q = { ...it, at: { ...base.at }, on: base.id, x: base.x + u * c, z: base.z - u * n, y: base.y + top, rot: base.rot }; if (fine(q)) return q; }
      }
      return null;
    };
    for (const at of [...rooms.map((r) => ({ kind: 'room' as const, id: r.id })), { kind: 'deck' as const }]) { const q = place(at); if (q) return q; }
    return null;
  }
  if (def.mount === 'wall') {
    const layout = deriveLayout(house), { h, w } = sizeOf(it);
    for (const room of rooms) for (const side of [...SIDE_LIST].sort((a, b) => 'nwes'.indexOf(turnSide(a, room.rot)) - 'nwes'.indexOf(turnSide(b, room.rot)))) {
      const size = roomDefs.get(room.def), len = side === 'n' || side === 's' ? size.w : size.d;
      const spots = isCurtain(def) ? openingsOn(room, side, layout).filter((q) => q.kind === 'window').map((q) => q.t) : Array.from({ length: Math.max(0, Math.floor((len - w) / 0.2) + 1) }, (_, i) => w / 2 + 0.03 + i * 0.2);
      for (const t of spots) { const q: PlacedItem = { ...it, at: { kind: 'room', id: room.id }, ...onWall(room, side, t, isCurtain(def) ? 0 : clamp(1.55 - h / 2, 0.25, WALL_H - h - 0.08)) }; if (fine(q)) return q; }
    }
    return null;
  }
  const onDeck: PlacedItem = { ...it, at: { kind: 'deck' }, x: house.raft.w / 2, z: house.raft.d - 1.6, y: 0, rot: 0 };
  const deck = () => nearestSpot(house, onDeck);
  if (def.category === 'outdoor' && !first) { const q = deck(); if (q) return q; }
  const size = sizeOf(it), pad = WALL_T / 2 + 0.01;
  for (const room of rooms) {
    const r = roomDefs.get(room.def), at = { kind: 'room' as const, id: room.id };
    if (def.mount !== 'floor' || (def.category === 'tables' && size.h > 0.6 && size.d > 0.7)) { const q = nearestSpot(house, { ...it, at, x: r.w / 2, z: r.d / 2, y: 0, rot: 0 }); if (q) return q; continue; }
    for (const side of [...SIDE_LIST].sort((a, b) => 'nwes'.indexOf(turnSide(a, room.rot)) - 'nwes'.indexOf(turnSide(b, room.rot)))) {
      const along = side === 'n' || side === 's', len = along ? r.w : r.d, deep = pad + size.d / 2;
      for (let t = pad + size.w / 2; t <= len - pad - size.w / 2 + 0.01; t += 0.15) {
        const [x, z] = side === 'n' ? [t, deep] : side === 's' ? [t, r.d - deep] : side === 'w' ? [deep, t] : [r.w - deep, t];
        const q: PlacedItem = { ...it, at, x, z, y: 0, rot: FACE_FROM[side] };
        if (fine(q)) return q;
      }
    }
    const q = nearestSpot(house, { ...it, at, x: r.w / 2, z: r.d / 2, y: 0, rot: 0 });
    if (q) return q;
  }
  return deck();
}
