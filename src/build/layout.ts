import type { House, Id, Room, Side } from '@/core/types';
import { openings as openingDefs, rooms as roomDefs } from '@/data/defs';
import { PLINTH, STOREY, type FloorPatch, type HouseLayout, type WallOpening, type WallSegment } from './contracts';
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
  placeChosenOpenings(house, walls);
  joinRooms(all, walls);
  addFrontDoors(all, walls);
  return { walls, floors, stairs: [] };
}

function placeChosenOpenings(house: House, walls: WallSegment[]): void {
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
      if (!seg.openings.some((q) => Math.abs(q.t - opening.t) < (q.w + opening.w) / 2 + 0.05)) seg.openings.push(opening);
    }
  }
}

/** Join every touching group with as few doorways as possible, working outwards from the hub room. */
function joinRooms(all: Room[], walls: WallSegment[]): void {
  const group = new Map<Id, Id>(all.map((r) => [r.id, r.id]));
  const root = (id: Id): Id => { let r = id; while (group.get(r) !== r) r = group.get(r)!; return r; };
  const link = (a: Id, b: Id) => group.set(root(a), root(b));
  for (const s of walls) if (s.other && (s.kind === 'open' || s.openings.some((o) => o.kind === 'door'))) link(s.room, s.other);
  const kind = new Map(all.map((r) => [r.id, roomDefs.get(r.def).kind]));
  const isHub = (id: Id) => HUBS.includes(kind.get(id)!);
  const score = (s: WallSegment) =>
    (isHub(s.room) || isHub(s.other!) ? 10 : 0) + Math.min(s.length, 3)
    - (kind.get(s.room) === 'bathroom' && !isHub(s.other!) ? 2 : 0) - (kind.get(s.other!) === 'bathroom' && !isHub(s.room) ? 2 : 0);
  const shared = walls.filter((s) => s.other && s.kind === 'wall' && s.length >= 1).sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
  for (const s of shared) {
    if (root(s.room) === root(s.other!)) continue;
    link(s.room, s.other!);
    s.openings.push({ id: `${s.id}.join`, kind: 'door', def: 'arch', look: look('white'), t: s.length / 2, w: Math.min(1, s.length - 0.2), h: 2.1, sill: 0, auto: true, room: s.room });
  }
}

/** Every separate ground-floor group needs a way in from the deck. */
function addFrontDoors(all: Room[], walls: WallSegment[]): void {
  const adjacency = new Map<Id, Set<Id>>(all.map((r) => [r.id, new Set()]));
  for (const s of walls) if (s.other && (s.kind === 'open' || s.openings.some((o) => o.kind === 'door'))) { adjacency.get(s.room)!.add(s.other); adjacency.get(s.other)!.add(s.room); }
  const seen = new Set<Id>();
  for (const start of all) {
    if (seen.has(start.id) || start.level !== 0) continue;
    const ids: Id[] = [], queue = [start.id];
    seen.add(start.id);
    while (queue.length) { const id = queue.pop()!; ids.push(id); for (const n of adjacency.get(id)!) if (!seen.has(n)) { seen.add(n); queue.push(n); } }
    const outside = walls.filter((s) => !s.other && ids.includes(s.room));
    if (outside.some((s) => s.openings.some((o) => o.kind === 'door'))) continue;
    const rank = (s: WallSegment) => (s.side === 's' ? 4 : s.side === 'e' || s.side === 'w' ? 2 : 0) + (HUBS.includes(roomDefs.get(all.find((r) => r.id === s.room)!.def).kind) ? 3 : 0);
    for (const s of outside.filter((q) => q.length >= 1.2).sort((a, b) => rank(b) - rank(a) || a.id.localeCompare(b.id))) {
      const t = [s.length / 2, 0.8, s.length - 0.8].find((c) => c > 0.55 && c < s.length - 0.55 && !s.openings.some((o) => Math.abs(o.t - c) < (o.w + 0.95) / 2 + 0.05));
      if (t === undefined) continue;
      s.openings.push({ id: `${s.id}.front`, kind: 'door', def: 'door-panel', look: look('orange', 'white', 'sun'), t, w: 0.95, h: 2.1, sill: 0, auto: true, room: s.room });
      break;
    }
  }
}
