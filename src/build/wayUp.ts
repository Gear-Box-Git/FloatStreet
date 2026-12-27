/** Can a wheelchair get up to the door? Finds the doors that need a way up and says in plain words what is wrong. */
import type { Access, House, Id } from '@/core/types';
import { items as itemDefs, rooms as roomDefs } from '@/data/defs';
import { accessLegs, gangwayOf, type AccessLeg } from './access';
import { boxOf, DIR, overlaps, within, type Box } from './boxes';
import { PLINTH, type HouseLayout, type WallOpening, type WallSegment } from './contracts';
import { deckCells, deriveLayout, itemBox, leadsOut, roomRect } from './layout';

export const GENTLE = 10;          // metres along for each metre up
export const CLEAR_WIDTH = 0.9;
const HOIST_REACH = 0.3;
export interface RaisedDoor { room: Id; x: number; z: number; w: number; wall: WallSegment; opening: WallOpening }
export interface AccessReport { ok: boolean; text: string; /** Rise over run: 0.1 is 1 in 10. */ slope?: number }

const name = (def: string, fallback = 'thing') => (itemDefs.find(def)?.name ?? fallback).toLowerCase();
export const roomName = (house: House, id: Id) => roomDefs.get(house.rooms[id].def).name.toLowerCase();
const metres = (m: number) => `${Number(m.toFixed(1))} m`;

/** Front doors that stand on the plinth. */
export function raisedDoors(house: House, layout = deriveLayout(house)): RaisedDoor[] {
  const free = deckCells(house);
  return layout.walls.flatMap((s) => !house.rooms[s.room].raised ? [] : s.openings.filter((o) => o.kind === 'door' && leadsOut(s, o.t, free)).map((o) => {
    const along = s.side === 'n' || s.side === 's';
    return { room: s.room, x: s.x0 + (along ? o.t : 0), z: s.z0 + (along ? 0 : o.t), w: o.w, wall: s, opening: o };
  }));
}
/** The door this way up serves: the nearest one in the same wall line. */
export function doorOf(a: Access, doors: RaisedDoor[]): RaisedDoor | null {
  const [dx] = DIR[a.dir];
  let best: RaisedDoor | null = null, near = a.kind === 'hoist' ? 2.6 : 0.8;
  for (const d of doors) {
    if (d.wall.side !== a.dir || Math.abs(dx ? a.x - d.x : a.z - d.z) > 0.2) continue;
    const off = Math.abs(dx ? a.z - d.z : a.x - d.x);
    if (off < near) { near = off; best = d; }
  }
  return best;
}
/** Footprint of one stretch of a way up. */
export function legBox(l: AccessLeg): Box {
  const along = Math.abs(l.b.x - l.a.x) + Math.abs(l.b.z - l.a.z), sideways = DIR[l.dir][0] !== 0;
  return { x: (l.a.x + l.b.x) / 2, z: (l.a.z + l.b.z) / 2, w: sideways ? along : l.a.w, d: sideways ? l.a.w : along, rot: 0 };
}
export const accessBoxes = (house: House, a: Access): Box[] => accessLegs(house, a).map(legBox);
export const slopeLength = (a: Access): number => (a.legs ?? []).reduce((sum, l) => sum + l.length, 0);
/** The deck in front of the gangway, which has to stay clear for people coming aboard. */
export function gangwayBox(house: House): Box {
  const { side, from, to } = gangwayOf(house), deep = 0.9, along = side === 'n' || side === 's', far = side === 's' ? house.raft.d - deep / 2 : side === 'e' ? house.raft.w - deep / 2 : deep / 2;
  return along ? { x: (from + to) / 2, z: far, w: to - from, d: deep, rot: 0 } : { x: far, z: (from + to) / 2, w: deep, d: to - from, rot: 0 };
}

/** What on the raft this way up runs into, or null. */
export function accessObstacle(house: House, a: Access): string | null {
  const legs = accessLegs(house, a), end = legs.at(-1)!, boxes = legs.map(legBox), raft = { x: 0, z: 0, w: house.raft.w, d: house.raft.d };
  if (boxes.some((b) => !within(b, raft, 0.02))) return 'It runs off the raft. Shorten it, or turn a corner.';
  for (const r of Object.values(house.rooms)) if (r.level === 0) {
    const q = roomRect(r);
    if (boxes.some((b) => overlaps(b, boxOf(q.x, q.z, q.w, q.d), 0.05))) return `It runs into the ${roomName(house, r.id)}.`;
  }
  if (boxes.some((b, i) => boxes.some((c, j) => j > i + 1 && overlaps(b, c, 0.05)))) return 'It runs back into itself.';
  if (boxes.some((b) => overlaps(b, gangwayBox(house)))) return 'It blocks the gangway.';
  for (const o of Object.values(house.access)) if (o.id !== a.id && accessBoxes(house, o).some((c) => boxes.some((b) => overlaps(b, c)))) return `The ${o.kind} ${o.kind === 'steps' ? 'are' : 'is'} in the way.`;
  const [dx, dz] = DIR[end.dir], w = Math.max(CLEAR_WIDTH, 0.9), clear = 0.9;
  const landing: Box = { x: end.b.x + dx * clear / 2, z: end.b.z + dz * clear / 2, w: dx ? clear : w, d: dx ? w : clear, rot: 0 };
  const wheels = a.kind !== 'steps';
  for (const it of Object.values(house.items)) {
    if (it.at.kind !== 'deck' || it.on || itemDefs.find(it.def)?.mount === 'rug' || !itemDefs.has(it.def)) continue;
    const q = itemBox(house, it);
    if (boxes.some((b) => overlaps(b, q)) || (wheels && overlaps(landing, q))) return `The ${name(it.def)} is in the way. Press and hold it, then drag it aside.`;
  }
  if (wheels && (!within(landing, raft, 0.02) || Object.values(house.rooms).some((r) => { const q = roomRect(r); return r.level === 0 && overlaps(landing, boxOf(q.x, q.z, q.w, q.d), 0.05); }))) return 'There is no room to turn at the bottom. Shorten it, or turn a corner.';
  return null;
}

/** One way up, judged for a wheelchair. */
export function judgeAccess(house: House, a: Access, doors = raisedDoors(house)): AccessReport {
  if (a.kind === 'steps') return { ok: false, text: 'Three steps. No good for wheels.' };
  const door = doorOf(a, doors);
  if (!door) return { ok: false, text: `The ${a.kind} does not meet a door.` };
  const off = Math.abs(DIR[a.dir][0] ? a.z - door.z : a.x - door.x);
  if (a.kind === 'hoist') {
    if (a.width < CLEAR_WIDTH - 0.001) return { ok: false, text: `Too narrow: ${metres(a.width)}. A wheelchair needs ${metres(CLEAR_WIDTH)}.` };
    if (off > HOIST_REACH) return { ok: false, text: `The hoist is ${metres(off)} from the door. Slide it across.` };
    const bad = accessObstacle(house, a);
    return bad ? { ok: false, text: bad } : { ok: true, text: 'The hoist stops right at the door.' };
  }
  const along = slopeLength(a) / PLINTH, ratio = Number(along.toFixed(1)), slope = 1 / along;
  if (off > 0.15) return { ok: false, slope, text: 'The top does not meet the door.' };
  const bad = accessObstacle(house, a);
  if (bad) return { ok: false, slope, text: bad };
  if (along < GENTLE - 0.02) return { ok: false, slope, text: `Too steep: 1 in ${ratio === GENTLE ? 9.9 : ratio}. It needs 1 in ${GENTLE}, so make it ${metres(Math.max(0.1, Math.ceil((GENTLE * PLINTH - slopeLength(a)) * 10 - 1e-6) / 10))} longer.` };
  if (a.width < CLEAR_WIDTH - 0.001) return { ok: false, slope, text: `Too narrow: ${metres(a.width)}. A wheelchair needs ${metres(CLEAR_WIDTH)}.` };
  return { ok: true, slope, text: `1 in ${ratio}. An easy roll to the door.` };
}

/** Rooms you can walk between without going outside. */
export function groundGroups(house: House, layout: HouseLayout): Id[][] {
  const left = new Set(Object.values(house.rooms).filter((r) => r.level === 0).map((r) => r.id)), out: Id[][] = [];
  while (left.size) {
    const group: Id[] = [], queue = [left.values().next().value!];
    left.delete(queue[0]);
    while (queue.length) {
      const id = queue.pop()!; group.push(id);
      for (const s of layout.walls) {
        if (!s.other || (s.room !== id && s.other !== id) || !(s.kind === 'open' || s.openings.some((o) => o.kind === 'door'))) continue;
        const n = s.room === id ? s.other : s.room;
        if (left.delete(n)) queue.push(n);
      }
    }
    out.push(group);
  }
  return out;
}

/** The whole house: every raised part needs one way up that works. */
export function houseReport(house: House, layout = deriveLayout(house)): AccessReport {
  const doors = raisedDoors(house, layout);
  let best: AccessReport | null = null;
  for (const group of groundGroups(house, layout)) {
    if (!house.rooms[group[0]].raised) continue;
    const ways = Object.values(house.access).filter((a) => { const d = doorOf(a, doors); return d ? group.includes(d.room) : false; });
    const reports = ways.sort((a, b) => Number(a.kind === 'steps') - Number(b.kind === 'steps')).map((a) => judgeAccess(house, a, doors));
    const good = reports.find((r) => r.ok);
    if (!good) return reports[0] ?? { ok: false, text: `The ${roomName(house, group[0])} door has no way up.` };
    if (!best || (good.slope ?? 0) > (best.slope ?? 0)) best = good;
  }
  return best ?? { ok: true, text: 'Every door is level with the deck.' };
}
