import type { House, Id, PlacedItem, Room, Side } from '@/core/types';
import { items as itemDefs, openings as openingDefs, rooms as roomDefs } from '@/data/defs';
import { DIR, overlaps, type Box } from './boxes';
import { PLINTH, STOREY, type FloorPatch, type HouseLayout, type Stair, type WallOpening, type WallSegment } from './contracts';
import { look } from '@/data/palette';

export interface Rect { x: number; z: number; w: number; d: number }
const SIDES: Side[] = ['n', 'e', 's', 'w'];
const HUBS = ['hall', 'living', 'kitchen', 'dining'];

/** Footprint in house space after rotation. */
export function roomRect(room: Pick<Room, 'def' | 'x' | 'z' | 'rot'>): Rect {
  const def = roomDefs.get(room.def);
  const flip = room.rot % 2 === 1;
  return { x: room.x, z: room.z, w: flip ? def.d : def.w, d: flip ? def.w : def.d };
}
export const roomFloorY = (room: Pick<Room, 'level' | 'raised'>): number => room.level * STOREY + (room.raised ? PLINTH : 0);

/** Turn a point from a room's own space into house space (x, z only). */
export function roomToHouse(room: Room, x: number, z: number): { x: number; z: number; rot: number } {
  const { w, d } = roomDefs.get(room.def);
  const r = room.rot;
  // Anticlockwise quarter turns seen from above, then shifted so the footprint starts at (room.x, room.z).
  const [px, pz] = r === 0 ? [x, z] : r === 1 ? [z, w - x] : r === 2 ? [w - x, d - z] : [d - z, x];
  return { x: room.x + px, z: room.z + pz, rot: (r * Math.PI) / 2 };
}
export function houseToRoom(room: Room, x: number, z: number): { x: number; z: number } {
  const { w, d } = roomDefs.get(room.def);
  const px = x - room.x, pz = z - room.z, r = room.rot;
  return r === 0 ? { x: px, z: pz } : r === 1 ? { x: w - pz, z: px } : r === 2 ? { x: w - px, z: d - pz } : { x: pz, z: d - px };
}
/** Which house side a room's own side faces once the room is turned. */
export const turnSide = (side: Side, rot: number): Side => SIDES[(SIDES.indexOf(side) - rot + 8) % 4];

/** An item's footprint in house space. */
export function itemBox(house: House, item: PlacedItem): Box {
  const def = itemDefs.get(item.def), { w, d } = def.sizeFor?.(item.look.shape) ?? def.size;
  const room = item.at.kind === 'room' ? house.rooms[item.at.id] : undefined;
  if (!room) return { x: item.x, z: item.z, w, d, rot: item.rot };
  const p = roomToHouse(room, item.x, item.z);
  return { x: p.x, z: p.z, w, d, rot: item.rot + p.rot };
}
/** Clear ground a doorway needs on one side of the wall: +1 is the side the segment faces, -1 the room's own. */
export function doorwayBox(s: WallSegment, o: Pick<WallOpening, 't' | 'w'>, way: 1 | -1, depth = 0.6): Box {
  const [nx, nz] = DIR[s.side], along = s.side === 'n' || s.side === 's';
  const cx = s.x0 + (along ? o.t : 0) + nx * way * depth / 2, cz = s.z0 + (along ? 0 : o.t) + nz * way * depth / 2;
  const w = o.w - 0.1;
  return { x: cx, z: cz, w: along ? w : depth, d: along ? depth : w, rot: 0 };
}
export const stairBox = (s: Stair): Box => {
  const [dx, dz] = DIR[s.dir];
  return { x: s.x + dx * s.run / 2, z: s.z + dz * s.run / 2, w: dx ? s.run : s.width, d: dx ? s.width : s.run, rot: 0 };
};

const opposite: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };

function runsAlong(room: Room, side: Side, others: Room[]) {
  const r = roomRect(room);
  const along = side === 'n' || side === 's' ? r.w : r.d;
  const out: { from: number; to: number; other: Room | null }[] = [];
  for (let i = 0; i < along; i++) {
    const cx = side === 'n' || side === 's' ? r.x + i + 0.5 : side === 'e' ? r.x + r.w + 0.5 : r.x - 0.5;
    const cz = side === 'e' || side === 'w' ? r.z + i + 0.5 : side === 's' ? r.z + r.d + 0.5 : r.z - 0.5;
    const other = others.find((o) => {
      if (o.id === room.id || o.level !== room.level || o.raised !== room.raised) return false;
      const q = roomRect(o);
      return cx > q.x && cx < q.x + q.w && cz > q.z && cz < q.z + q.d;
    }) ?? null;
    const last = out.at(-1);
    if (last && last.other?.id === other?.id) last.to = i + 1;
    else out.push({ from: i, to: i + 1, other });
  }
  return out;
}

/** Work out walls, joining doorways and floors from the rooms. Pure, and cheap enough to run on every edit. */
export function deriveLayout(house: House): HouseLayout {
  const all = Object.values(house.rooms).sort((a, b) => a.id.localeCompare(b.id));
  const walls: WallSegment[] = [];
  const floors: FloorPatch[] = [];
  for (const room of all) {
    const r = roomRect(room), y = roomFloorY(room);
    floors.push({ room: room.id, level: room.level, ...r, y });
    for (const side of SIDES) {
      for (const run of runsAlong(room, side, all)) {
        // A shared wall is made once, by the room that sees it to its east or south.
        if (run.other && (side === 'n' || side === 'w')) continue;
        const horizontal = side === 'n' || side === 's';
        const x0 = horizontal ? r.x + run.from : side === 'e' ? r.x + r.w : r.x;
        const z0 = horizontal ? (side === 's' ? r.z + r.d : r.z) : r.z + run.from;
        const length = run.to - run.from;
        const open = !!run.other && !!roomDefs.get(room.def).open && !!roomDefs.get(run.other.def).open;
        const seg: WallSegment = {
          id: `${room.id}.${side}.${run.from}`, level: room.level, y, x0, z0,
          x1: horizontal ? x0 + length : x0, z1: horizontal ? z0 : z0 + length, length,
          room: room.id, side, other: run.other?.id ?? null, kind: open ? 'open' : 'wall', openings: [],
        };
        walls.push(seg);
      }
    }
  }
  const free = deckCells(house, all);
  placeChosenOpenings(house, walls, free);
  const stairs = planStairs(all, walls);
  const things = thingsInTheWay(house, stairs);
  joinRooms(all, walls, things);
  addFrontDoors(all, walls, free, things);
  return { walls, floors, stairs };
}

/** Deck cells someone can stand on having come from the front edge, as "x,z". */
export function deckCells(house: House, all = Object.values(house.rooms)): Set<string> {
  const taken = new Set<string>(), seen = new Set<string>(), { w, d } = house.raft;
  for (const room of all) if (room.level === 0) { const r = roomRect(room); for (let x = 0; x < r.w; x++) for (let z = 0; z < r.d; z++) taken.add(`${r.x + x},${r.z + z}`); }
  const queue: [number, number][] = Array.from({ length: w }, (_, x) => [x, d - 1]);
  while (queue.length) {
    const [x, z] = queue.pop()!, key = `${x},${z}`;
    if (x < 0 || z < 0 || x >= w || z >= d || taken.has(key) || seen.has(key)) continue;
    seen.add(key); queue.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]);
  }
  return seen;
}
/** Would a door here open onto deck you can walk to? */
export function leadsOut(s: WallSegment, t: number, free: Set<string>): boolean {
  if (s.level !== 0 || s.other) return false;
  const [nx, nz] = DIR[s.side], along = s.side === 'n' || s.side === 's';
  return free.has(`${Math.floor(s.x0 + (along ? t : 0) + nx * 0.5)},${Math.floor(s.z0 + (along ? 0 : t) + nz * 0.5)}`);
}

/** `fixed` is how much it would matter to shift it: a stool is easy, a plumbed-in sink is not, stairs never move. */
type InTheWay = { level: 0 | 1; box: Box; fixed: number }[];
function thingsInTheWay(house: House, stairs: Stair[]): InTheWay {
  const out: InTheWay = stairs.flatMap((s) => [{ level: 0 as const, box: stairBox(s), fixed: 9 }, { level: 1 as const, box: stairBox(s), fixed: 9 }]);
  for (const it of Object.values(house.items)) {
    if (it.at.kind !== 'room' || it.on || !['floor', 'wall'].includes(itemDefs.find(it.def)?.mount ?? '') || !house.rooms[it.at.id]) continue;
    out.push({ level: house.rooms[it.at.id].level, box: it.wall ? { ...itemBox(house, it), d: 0.3 } : itemBox(house, it), fixed: ['kitchen', 'bathroom'].includes(itemDefs.get(it.def).category) ? 4 : 1 });
  }
  return out;
}
/** Where along a shared wall a joining doorway fits best: the middle, unless furniture or stairs stand there. */
function clearDoorway(s: WallSegment, w: number, things: InTheWay): { t: number; blocked: number } {
  const lo = w / 2 + 0.1, hi = s.length - w / 2 - 0.1, mid = s.length / 2;
  const near = things.filter((q) => q.level === s.level);
  let best = { t: mid, blocked: Infinity };
  for (const t of [mid, ...Array.from({ length: Math.max(0, Math.floor((hi - lo) / 0.1 + 1e-6) + 1) }, (_, i) => lo + i * 0.1).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))]) {
    const sides = [doorwayBox(s, { t, w }, 1), doorwayBox(s, { t, w }, -1)];
    const blocked = near.reduce((sum, q) => sum + (sides.some((b) => overlaps(b, q.box)) ? q.fixed : 0), 0);
    if (blocked < best.blocked) best = { t, blocked };
    if (!blocked) break;
  }
  return best;
}

export const STAIR = { run: 2.6, width: 0.85, clear: 0.6 };
/** One flight for every separate group of upstairs rooms. It depends only on rooms and doors, so moving a chair never moves the stairs. */
function planStairs(all: Room[], walls: WallSegment[]): Stair[] {
  const byId = new Map(all.map((r) => [r.id, r])), done = new Set<Id>(), stairs: Stair[] = [];
  const touching = (id: Id) => walls.filter((s) => s.other && (s.room === id || s.other === id)).map((s) => (s.room === id ? s.other! : s.room));
  for (const start of all) {
    if (start.level !== 1 || done.has(start.id)) continue;
    const group: Id[] = [], queue = [start.id];
    done.add(start.id);
    while (queue.length) { const id = queue.pop()!; group.push(id); for (const n of touching(id)) if (!done.has(n)) { done.add(n); queue.push(n); } }
    let best: { score: number; stair: Stair } | null = null;
    for (const to of group.sort()) for (const from of all) {
      if (from.level !== 0 || from.raised !== byId.get(to)!.raised) continue;
      for (const c of flights(from, byId.get(to)!, walls)) if (!best || c.score > best.score) best = c;
    }
    if (best) stairs.push(best.stair);
  }
  return stairs;
}
const usualFloor = (room: Room): Box[] => roomDefs.get(room.def).furniture.flatMap((f) => {
  const def = itemDefs.find(f.def);
  if (def?.mount !== 'floor' || f.on !== undefined) return [];
  const p = roomToHouse(room, f.x, f.z), { w, d } = def.sizeFor?.({ ...def.look.shape, ...f.look?.shape }) ?? def.size;
  return [{ x: p.x, z: p.z, w, d, rot: (f.rot ?? 0) + p.rot }];
});
const STAIR_LIKES: Partial<Record<string, number>> = { hall: 5, living: 2, dining: 1, bedroom: -2, nursery: -3, bathroom: -6 };
function flights(from: Room, to: Room, walls: WallSegment[]): { score: number; stair: Stair }[] {
  const a = roomRect(from), b = roomRect(to), pad = 0.08, out: { score: number; stair: Stair }[] = [];
  const x0 = Math.max(a.x, b.x) + pad, x1 = Math.min(a.x + a.w, b.x + b.w) - pad, z0 = Math.max(a.z, b.z) + pad, z1 = Math.min(a.z + a.d, b.z + b.d) - pad;
  const { run, width, clear } = STAIR;
  const doors = walls.filter((s) => [from.id, to.id].some((id) => s.room === id || s.other === id)).flatMap((s) => s.openings.filter((o) => o.kind === 'door').flatMap((o) => [doorwayBox(s, o, 1), doorwayBox(s, o, -1)]));
  const liking = (STAIR_LIKES[roomDefs.get(from.def).kind] ?? 0) + (STAIR_LIKES[roomDefs.get(to.def).kind] ?? 0) / 2;
  for (const dir of SIDES) {
    const [dx, dz] = DIR[dir], sideways = dx !== 0;
    const [l0, l1, c0, c1] = sideways ? [x0, x1, z0, z1] : [z0, z1, x0, x1], up = dx + dz > 0;
    // Someone needs a step of clear floor below the bottom stair, and another beyond the top one.
    const [lowA, lowB] = sideways ? [a.x, a.x + a.w] : [a.z, a.z + a.d], [topA, topB] = sideways ? [b.x, b.x + b.w] : [b.z, b.z + b.d];
    const foot = up ? Math.max(l0, lowA + pad + clear) : Math.min(l1, lowB - pad - clear), head = foot + (up ? run : -run);
    if (up ? head > Math.min(l1, topB - pad - clear) + 1e-6 : head < Math.max(l0, topA + pad + clear) - 1e-6) continue;
    if (c1 - c0 < width) continue;
    for (const [side, line] of [['near', c0 + width / 2], ['far', c1 - width / 2]] as const) {
      const wall: Side = sideways ? (side === 'near' ? 'n' : 's') : side === 'near' ? 'w' : 'e';
      const against = Math.abs(side === 'near' ? c0 - pad - (sideways ? a.z : a.x) : c1 + pad - (sideways ? a.z + a.d : a.x + a.w)) < 0.01;
      const stair: Stair = { id: `stair.${from.id}.${to.id}`, from: from.id, to: to.id, x: sideways ? foot : line, z: sideways ? line : foot, y: roomFloorY(from), dir, width, run, rise: STOREY };
      const box = stairBox(stair);
      if (doors.some((q) => overlaps(q, box))) continue;
      const windows = walls.filter((s) => s.room === from.id && s.side === wall && s.openings.some((o) => o.kind === 'window')).length;
      // Judged by how each kind of room is furnished to start with, never by where things stand now, so the stairs keep still.
      const usual = [from, to].flatMap((r) => usualFloor(r)).filter((q) => overlaps(q, box)).length;
      // The back and left walls stay up when a house is opened, so stairs there never hide the room.
      out.push({ stair, score: liking + (against ? 4 : 0) + (wall === 'n' ? 2 : wall === 'w' ? 1.5 : 0) - windows - usual * 2.5 });
    }
  }
  return out;
}

function placeChosenOpenings(house: House, walls: WallSegment[], free: Set<string>): void {
  for (const room of Object.values(house.rooms)) {
    for (const [id, o] of Object.entries(room.openings)) {
      const def = openingDefs.get(o.def);
      const { w, d } = roomDefs.get(room.def);
      const local = o.side === 'n' ? [o.t, 0] : o.side === 's' ? [o.t, d] : o.side === 'w' ? [0, o.t] : [w, o.t];
      const p = roomToHouse(room, local[0], local[1]);
      const side = turnSide(o.side, room.rot);
      const seg = walls.find((s) => {
        if (s.kind !== 'wall') return false;
        const mine = s.room === room.id && s.side === side;
        const theirs = s.other === room.id && opposite[s.side] === side;
        if (!mine && !theirs) return false;
        const t = p.x - s.x0 + (p.z - s.z0);
        return t - def.w / 2 >= 0.1 && t + def.w / 2 <= s.length - 0.1;
      });
      // Windows between two rooms are hidden rather than deleted, so they return when the room moves.
      if (!seg || (def.kind === 'window' && seg.other)) continue;
      const opening: WallOpening = { id, kind: def.kind, def: o.def, look: o.look, t: p.x - seg.x0 + (p.z - seg.z0), w: def.w, h: def.h, sill: def.sill, auto: false, room: room.id };
      // The same goes for front doors that would open onto water or thin air.
      if (def.kind === 'door' && !seg.other && !leadsOut(seg, opening.t, free)) continue;
      if (!seg.openings.some((q) => Math.abs(q.t - opening.t) < (q.w + opening.w) / 2 + 0.05)) seg.openings.push(opening);
    }
  }
}

/** Join every touching group with as few doorways as possible, working outwards from the hub room. */
function joinRooms(all: Room[], walls: WallSegment[], things: InTheWay): void {
  const group = new Map<Id, Id>(all.map((r) => [r.id, r.id]));
  const root = (id: Id): Id => { let r = id; while (group.get(r) !== r) r = group.get(r)!; return r; };
  const link = (a: Id, b: Id) => group.set(root(a), root(b));
  for (const s of walls) if (s.other && (s.kind === 'open' || s.openings.some((o) => o.kind === 'door'))) link(s.room, s.other);
  const kind = new Map(all.map((r) => [r.id, roomDefs.get(r.def).kind]));
  const isHub = (id: Id) => HUBS.includes(kind.get(id)!);
  const score = (s: WallSegment) =>
    (isHub(s.room) || isHub(s.other!) ? 10 : 0) + Math.min(s.length, 3)
    - (kind.get(s.room) === 'bathroom' && !isHub(s.other!) ? 2 : 0) - (kind.get(s.other!) === 'bathroom' && !isHub(s.room) ? 2 : 0);
  const shared = walls.filter((s) => s.other && s.kind === 'wall' && s.length >= 1)
    .map((s) => { const w = Math.min(1, s.length - 0.2), spot = clearDoorway(s, w, things); return { s, w, t: spot.t, score: score(s) - spot.blocked * 20 }; })
    .sort((a, b) => b.score - a.score || a.s.id.localeCompare(b.s.id));
  for (const { s, w, t } of shared) {
    if (root(s.room) === root(s.other!)) continue;
    link(s.room, s.other!);
    s.openings.push({ id: `${s.id}.join`, kind: 'door', def: 'arch', look: look('white'), t, w, h: 2.1, sill: 0, auto: true, room: s.room });
  }
}

/** Every separate ground-floor group needs a way in from the deck. */
function addFrontDoors(all: Room[], walls: WallSegment[], free: Set<string>, things: InTheWay): void {
  const adjacency = new Map<Id, Set<Id>>(all.map((r) => [r.id, new Set()]));
  for (const s of walls) if (s.other && (s.kind === 'open' || s.openings.some((o) => o.kind === 'door'))) { adjacency.get(s.room)!.add(s.other); adjacency.get(s.other)!.add(s.room); }
  const seen = new Set<Id>();
  for (const start of all) {
    if (seen.has(start.id) || start.level !== 0) continue;
    const ids: Id[] = [], queue = [start.id];
    seen.add(start.id);
    while (queue.length) { const id = queue.pop()!; ids.push(id); for (const n of adjacency.get(id)!) if (!seen.has(n)) { seen.add(n); queue.push(n); } }
    const outside = walls.filter((s) => !s.other && ids.includes(s.room));
    if (outside.some((s) => s.openings.some((o) => o.kind === 'door' && leadsOut(s, o.t, free)))) continue;
    const rank = (s: WallSegment) => (s.side === 's' ? 4 : s.side === 'e' || s.side === 'w' ? 2 : 0) + (HUBS.includes(roomDefs.get(all.find((r) => r.id === s.room)!.def).kind) ? 3 : 0);
    let best: { s: WallSegment; t: number; score: number } | null = null;
    for (const s of outside.filter((q) => q.length >= 1.2).sort((a, b) => rank(b) - rank(a) || a.id.localeCompare(b.id))) {
      const spots = [s.length / 2, 0.8, s.length - 0.8, ...Array.from({ length: Math.ceil(s.length / 0.2) }, (_, i) => 0.6 + i * 0.2)];
      for (const t of spots) {
        if (!leadsOut(s, t, free) || t <= 0.55 || t >= s.length - 0.55 || s.openings.some((o) => Math.abs(o.t - t) < (o.w + 0.95) / 2 + 0.05)) continue;
        // Better a side door than one behind the sofa.
        const inside = doorwayBox(s, { t, w: 0.95 }, -1), score = rank(s) - 20 * things.filter((q) => q.level === s.level && overlaps(q.box, inside)).length;
        if (!best || score > best.score) best = { s, t, score };
      }
    }
    if (best) best.s.openings.push({ id: `${best.s.id}.front`, kind: 'door', def: 'door-panel', look: look('orange', 'white', 'sun'), t: best.t, w: 0.95, h: 2.1, sill: 0, auto: true, room: best.s.room });
  }
}
