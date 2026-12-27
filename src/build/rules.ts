/** What may go where. Every check returns null when it is fine, or one plain sentence for the player. */
import type { GameState, House, Id, PlacedItem, Room, Side } from '@/core/types';
import { items as itemDefs, openings as openingDefs, rooms as roomDefs, type ItemDef } from '@/data/defs';
import { boxOf, DIR, FACE_FROM, inBox, OPPOSITE, overlaps, SIDE_LIST, within, type Box } from './boxes';
import { WALL_H, WALL_T, type HouseLayout, type RoomSpot } from './contracts';
import { deckCells, deriveLayout, doorwayBox, houseToRoom, itemBox, leadsOut, roomRect, roomToHouse, stairBox, turnSide, type Rect } from './layout';
import { accessBoxes, doorOf, gangwayBox, groundGroups, raisedDoors, roomName } from './wayUp';

/** Clear deck kept along the front, where people come ashore. Rooms may reach the other three edges. */
export const WALKWAY = 1;
export const ACCESS_PRICE = { steps: 0, ramp: 60, hoist: 140 } as const;
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const inWords = (n: number) => NUMBERS[n] ?? String(n);

export const isLent = (s: GameState, house: Id): boolean => s.facts[`lend.${house}`] === true;
export const mayEdit = (s: GameState, house: Id): boolean => !!s.houses[house] && ((s.player.house === house && s.houses[house].owner === 'player') || isLent(s, house));
/** Building at a neighbour's is on the house. */
/** A building with nobody living in it, lent to the player to mend. What goes in may come out again. */
export const isSite = (s: GameState, house: Id): boolean => isLent(s, house) && s.houses[house]?.owner === 'neighbour' && !Object.values(s.residents).some((r) => r.home === house);
export const costFor = (s: GameState, house: Id, price: number): number => (isLent(s, house) ? 0 : Math.round(price));
export const roomPrice = (def: string, furnished: boolean): number => Math.round(roomDefs.get(def).price * (furnished ? 1 : 0.6));
export const isUnlocked = (s: GameState, kind: string, def: { id: string; locked?: string }): boolean => !def.locked || !!s.unlocks[`${kind}:${def.id}`];

/* ---------- Rooms ---------- */
export type RoomPlace = Pick<Room, 'def'> & RoomSpot & { id?: Id };
const hits = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.z < b.z + b.d && b.z < a.z + a.d;
const area = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.z + a.d, b.z + b.d) - Math.max(a.z, b.z));

export function roomProblem(house: House, p: RoomPlace): string | null {
  const r = roomRect(p), others = Object.values(house.rooms).filter((o) => o.id !== p.id);
  if (![p.x, p.z].every(Number.isInteger)) return 'Rooms sit on the grid.';
  if (!p.id || !house.rooms[p.id]) {
    if (others.length >= house.raft.maxRooms) return `This raft holds ${inWords(house.raft.maxRooms)} rooms. Pack one away to make space.`;
  }
  if (r.x < 0 || r.z < 0 || r.x + r.w > house.raft.w || r.z + r.d > house.raft.d) return 'That would hang over the water.';
  if (p.level === 0 && overlaps(boxOf(r.x, r.z, r.w, r.d), gangwayBox(house))) return 'That would block the gangway.';
  if (r.z + r.d > house.raft.d - WALKWAY) return 'Leave a metre clear along the front, so people can come ashore.';
  const clash = others.find((o) => o.level === p.level && hits(r, roomRect(o)));
  if (clash) return `The ${roomName(house, clash.id)} is in the way.`;
  const after: House = { ...house, rooms: { ...house.rooms, [p.id ?? '?new']: { ...emptyRoom, ...(p.id ? house.rooms[p.id] : {}), ...p, id: p.id ?? '?new' } as Room } };
  for (const up of Object.values(after.rooms)) if (up.level === 1) {
    const mine = up.id === (p.id ?? '?new'), below = Object.values(after.rooms).filter((o) => o.level === 0 && area(roomRect(up), roomRect(o)) > 0);
    const cover = below.reduce((sum, o) => sum + area(roomRect(up), roomRect(o)), 0), q = roomRect(up);
    if (cover < q.w * q.d) return mine ? 'It needs rooms underneath to stand on.' : `The ${roomName(after, up.id)} upstairs is standing on it.`;
    if (below.some((o) => o.raised !== up.raised)) return mine ? 'The rooms underneath stand at different heights.' : `The ${roomName(after, up.id)} upstairs needs the rooms below it level.`;
  }
  if (p.level === 0) {
    // Its own steps or ramp travel with it, so only other ways up can be in the way.
    const doors = raisedDoors(house);
    const block = Object.values(house.access).find((a) => { const d = doorOf(a, doors); return !(d && d.room === p.id) && accessBoxes(house, a).some((b) => overlaps(b, boxOf(r.x, r.z, r.w, r.d), 0.05)); });
    if (block) return `The ${block.kind} ${block.kind === 'steps' ? 'are' : 'is'} in the way.`;
  }
  const layout = deriveLayout(after), free = deckCells(after);
  for (const group of groundGroups(after, layout)) {
    const out = layout.walls.some((s) => group.includes(s.room) && !s.other && s.openings.some((o) => o.kind === 'door' && leadsOut(s, o.t, free)));
    if (!out) return `That would shut the ${roomName(after, group[0])} in, with no way out to the deck.`;
  }
  const joined = new Set(layout.stairs.map((s) => s.to));
  const climb = [...joined];
  while (climb.length) { const id = climb.pop()!; for (const s of layout.walls) if (s.other && (s.room === id || s.other === id)) { const n = s.room === id ? s.other : s.room; if (!joined.has(n)) { joined.add(n); climb.push(n); } } }
  const stranded = Object.values(after.rooms).find((o) => o.level === 1 && !joined.has(o.id));
  if (stranded) return `There is no space for stairs up to the ${roomName(after, stranded.id)}.`;
  return null;
}
const emptyRoom = { openings: {} };

/** Would the house still work without this room? */
export function removeProblem(house: House, id: Id): string | null {
  if (Object.keys(house.rooms).length === 1) return 'A home needs at least one room.';
  const r = roomRect(house.rooms[id]);
  const up = house.rooms[id].level === 0 && Object.values(house.rooms).find((o) => o.level === 1 && hits(r, roomRect(o)));
  return up ? `The ${roomName(house, up.id)} upstairs is standing on it.` : null;
}

/* ---------- Items ---------- */
export const sizeOf = (it: Pick<PlacedItem, 'def' | 'look'>) => { const def = itemDefs.get(it.def); return def.sizeFor?.(it.look.shape) ?? def.size; };
const itemName = (it: PlacedItem) => (itemDefs.find(it.def)?.name ?? 'thing').toLowerCase();
export const sameHome = (a: PlacedItem['at'], b: PlacedItem['at']): boolean => a.kind === b.kind && (a.kind !== 'room' || a.id === (b as { id: Id }).id);
export const isCurtain = (def: ItemDef): boolean => def.id.startsWith('curtain') || !!def.tags?.includes('curtains');
/** Small chairs may be tucked partly under a table. */
const tucks = (a: ItemDef, b: ItemDef) => a.category === 'seating' && a.size.w < 0.75 && (b.category === 'tables' || !!b.tags?.includes('desk'));
export const isTerrace = (house: House): boolean => /terrace|deck|flat/.test(house.exterior.roof);

/** Everything that stands on or hangs from an item, however many layers up. */
export function restingOn(house: House, id: Id): PlacedItem[] {
  const out: PlacedItem[] = [], queue = [id];
  while (queue.length) { const next = queue.pop()!; for (const it of Object.values(house.items)) if (it.on === next && it.id !== id && !out.includes(it)) { out.push(it); queue.push(it.id); } }
  return out;
}
/** Wall and floor inside a room, up to the face of its walls. */
export const roomInside = (room: Room): Rect => { const r = roomRect(room), t = WALL_T / 2; return { x: r.x + t, z: r.z + t, w: r.w - t * 2, d: r.d - t * 2 }; };

interface Doorway { level: 0 | 1; box: Box; deck: boolean }
export function doorways(house: House, layout: HouseLayout): Doorway[] {
  return layout.walls.flatMap((s) => s.openings.filter((o) => o.kind === 'door').flatMap((o): Doorway[] => [
    { level: s.level, box: doorwayBox(s, o, -1), deck: false },
    // The outside of a raised door belongs to its steps or ramp.
    ...(s.other ? [{ level: s.level, box: doorwayBox(s, o, 1), deck: false }] : house.rooms[s.room].raised ? [] : [{ level: s.level, box: doorwayBox(s, o, 1), deck: true }]),
  ]));
}
const blockedBy = (house: House, layout: HouseLayout): number => {
  const floor = Object.values(house.items).filter((it) => !it.on && itemDefs.find(it.def)?.mount === 'floor' && it.at.kind !== 'roof').map((it) => ({ deck: it.at.kind === 'deck', level: it.at.kind === 'room' ? house.rooms[it.at.id]?.level : 0, box: itemBox(house, it) }));
  return doorways(house, layout).filter((w) => floor.some((f) => f.deck === w.deck && f.level === w.level && overlaps(f.box, w.box))).length;
};

/** Height range a wall-hung piece covers. */
const band = (it: PlacedItem): [number, number] => [it.y, it.y + sizeOf(it).h];
const cross = (a: [number, number], b: [number, number], slack = 0.02) => a[0] < b[1] - slack && b[0] < a[1] - slack;

/** Openings seen from inside one room on one of its own walls, with `t` along that wall. */
export function openingsOn(room: Room, side: Side, layout: HouseLayout): { t: number; w: number; sill: number; h: number; kind: 'window' | 'door' }[] {
  const out = turnSide(side, room.rot);
  return layout.walls.filter((s) => (s.room === room.id && s.side === out) || (s.other === room.id && OPPOSITE[s.side] === out)).flatMap((s) => s.openings.map((o) => {
    const along = s.side === 'n' || s.side === 's', p = houseToRoom(room, s.x0 + (along ? o.t : 0), s.z0 + (along ? 0 : o.t));
    return { t: side === 'n' || side === 's' ? p.x : p.z, w: o.w, sill: o.sill, h: o.h, kind: o.kind };
  }));
}
function solidAt(room: Room, side: Side, from: number, to: number, layout: HouseLayout): boolean {
  const out = turnSide(side, room.rot);
  return !layout.walls.some((s) => {
    if (s.kind !== 'open' || !((s.room === room.id && s.side === out) || (s.other === room.id && OPPOSITE[s.side] === out))) return false;
    const a = houseToRoom(room, s.x0, s.z0), b = houseToRoom(room, s.x1, s.z1), along = side === 'n' || side === 's';
    const [lo, hi] = [along ? a.x : a.z, along ? b.x : b.z].sort((p, q) => p - q);
    return cross([from, to], [lo, hi]);
  });
}

/**
 * Is this item all right where it says it is? `house` may or may not already hold it.
 * `doorsBefore` saves working out the untouched house again while dragging.
 */
export function itemProblem(house: House, it: PlacedItem, doorsBefore?: number): string | null {
  const def = itemDefs.find(it.def);
  if (!def) return 'That is not made yet.';
  const room = it.at.kind === 'room' ? house.rooms[it.at.id] : null;
  if (it.at.kind === 'room' && !room) return 'There is no such room.';
  if (![it.x, it.y, it.z, it.rot].every(Number.isFinite)) return 'It cannot go there.';
  const carried = new Set([it.id, ...restingOn(house, it.id).map((q) => q.id)]);
  const others = Object.values(house.items).filter((o) => !carried.has(o.id) && sameHome(o.at, it.at) && itemDefs.has(o.def));
  const after: House = { ...house, items: { ...house.items, [it.id]: it } }, box = itemBox(after, it);

  if (def.mount === 'surface' || it.on) {
    const base = it.on ? house.items[it.on] : undefined, top = base && itemDefs.find(base.def)?.top;
    if (!base || top === undefined || carried.has(base.id) || !sameHome(base.at, it.at)) return 'It needs a table or a shelf to stand on.';
    const under = itemBox(house, base);
    if (!inBox(under, box, 0.02)) return 'It would fall off the edge.';
    const clash = others.find((o) => o.on === base.id && overlaps(box, itemBox(house, o), 0.02));
    return clash ? `The ${itemName(clash)} is in the way.` : null;
  }
  if (def.mount === 'wall') {
    if (!room || !it.wall) return 'It needs a wall to hang on.';
    const { w: rw, d: rd } = roomDefs.get(room.def), along = it.wall === 'n' || it.wall === 's', len = along ? rw : rd, t = along ? it.x : it.z, { w, h } = sizeOf(it);
    const line = it.wall === 'n' ? it.z : it.wall === 's' ? rd - it.z : it.wall === 'w' ? it.x : rw - it.x;
    if (Math.abs(line) > 0.15) return 'It needs a wall to hang on.';
    if (t - w / 2 < -0.03 || t + w / 2 > len + 0.03 || it.y < -0.01 || it.y + h > WALL_H + 0.05) return 'It does not fit on that wall.';
    const layout = deriveLayout(house), span: [number, number] = [t - w / 2, t + w / 2];
    if (!solidAt(room, it.wall, ...span, layout)) return 'There is no wall there.';
    const curtain = isCurtain(def);
    const gap = openingsOn(room, it.wall, layout).find((o) => !(curtain && o.kind === 'window') && cross(span, [o.t - o.w / 2, o.t + o.w / 2]) && cross(band(it), [o.sill, o.sill + o.h]));
    if (gap) return gap.kind === 'door' ? 'There is a doorway there.' : 'There is a window there.';
    const clash = others.find((o) => o.wall === it.wall && !o.on && isCurtain(itemDefs.get(o.def)) === curtain && cross(span, [(along ? o.x : o.z) - sizeOf(o).w / 2, (along ? o.x : o.z) + sizeOf(o).w / 2]) && cross(band(it), band(o)));
    return clash ? `The ${itemName(clash)} is in the way.` : null;
  }
  // Standing on a floor, a deck or a terrace. The last hair of slack is for rounding, so turning a room never puts its furniture in the wrong.
  if (room) { if (!within(box, roomInside(room), 0.060001)) return 'It would poke through the wall.'; }
  else if (!within(box, { x: 0, z: 0, w: house.raft.w, d: house.raft.d }, 0.02)) return 'That would hang over the water.';
  const ground = Object.values(house.rooms).filter((r) => r.level === 0);
  if (it.at.kind === 'roof') {
    if (!isTerrace(house)) return 'Only a flat roof can hold that.';
    const q = Object.values(house.rooms).find((r) => within(box, roomRect(r), 0.02));
    if (!q) return 'It needs roof underneath.';
  }
  if (def.mount === 'ceiling') {
    if (!room) return 'It needs a ceiling to hang from.';
    const clash = others.find((o) => itemDefs.get(o.def).mount === 'ceiling' && overlaps(box, itemBox(house, o)));
    return clash ? `The ${itemName(clash)} is in the way.` : null;
  }
  if (it.at.kind === 'deck') {
    const r = ground.find((q) => { const s = roomRect(q); return overlaps(box, boxOf(s.x, s.z, s.w, s.d), 0); });
    if (r) return `The ${roomName(house, r.id)} is in the way.`;
    const a = Object.values(house.access).find((q) => accessBoxes(house, q).some((b) => overlaps(b, box)));
    if (def.mount !== 'rug' && overlaps(box, gangwayBox(house))) return 'That would block the gangway.';
    if (a && def.mount !== 'rug') return `The ${a.kind} ${a.kind === 'steps' ? 'are' : 'is'} in the way.`;
  }
  const rug = def.mount === 'rug';
  const clash = others.find((o) => {
    const q = itemDefs.get(o.def);
    if (o.on || (q.mount === 'rug') !== rug || (q.mount !== 'floor' && q.mount !== 'rug')) return false;
    return overlaps(box, itemBox(house, o), tucks(def, q) || tucks(q, def) ? 0.25 : 0.04);
  });
  if (clash) return `The ${itemName(clash)} is in the way.`;
  if (rug || it.at.kind === 'roof') return null;
  const layout = deriveLayout(after);
  if (room && layout.stairs.some((s) => (s.from === room.id || (house.rooms[s.to] && room.level === 1)) && overlaps(box, stairBox(s)))) return 'The stairs are there.';
  if (blockedBy(after, layout) > (doorsBefore ?? doorsBlocked(house))) return 'That would block a doorway.';
  return null;
}
export const doorsBlocked = (house: House): number => blockedBy(house, deriveLayout(house));

/** Nearest free place in the same room (or on the deck), keeping its turn. */
export function nearestSpot(house: House, it: PlacedItem, reach = 12, from = { x: it.x, z: it.z }): PlacedItem | null {
  const before = doorsBlocked(house), step = 0.25;
  const size = it.at.kind === 'room' ? roomDefs.get(house.rooms[it.at.id].def) : { w: house.raft.w, d: house.raft.d };
  const spots: { x: number; z: number; far: number }[] = [];
  for (let x = 0.05; x <= size.w; x += step) for (let z = 0.05; z <= size.d; z += step) { const far = Math.hypot(x - from.x, z - from.z); if (far <= reach) spots.push({ x, z, far }); }
  spots.sort((a, b) => a.far - b.far);
  if (!itemProblem(house, it, before)) return it;
  for (const s of spots) { const next = { ...it, x: s.x, z: s.z }; if (!itemProblem(house, next, before)) return next; }
  return null;
}

/** Hang something on a room's own wall at `t` metres along and `y` up. */
export function onWall(room: Room, side: Side, t: number, y: number): Pick<PlacedItem, 'x' | 'z' | 'y' | 'rot' | 'wall'> {
  const { w, d } = roomDefs.get(room.def);
  const [x, z] = side === 'n' ? [t, 0] : side === 's' ? [t, d] : side === 'w' ? [0, t] : [w, t];
  return { x, z, y, rot: FACE_FROM[side], wall: side };
}
/** The room's own sides, back and left of the house first, because those walls stay up in the open view. */
export const wallsByView = (room: Room): Side[] => [...SIDE_LIST].sort((a, b) => 'nwes'.indexOf(turnSide(a, room.rot)) - 'nwes'.indexOf(turnSide(b, room.rot)));

/* ---------- Windows and doors ---------- */
export function openingProblem(house: House, after: House, room: Id, id: Id): string | null {
  const o = after.rooms[room].openings[id], def = openingDefs.find(o.def);
  if (!def) return 'That is not made yet.';
  const r = roomDefs.get(after.rooms[room].def), len = o.side === 'n' || o.side === 's' ? r.w : r.d;
  if (o.t - def.w / 2 < 0.1 || o.t + def.w / 2 > len - 0.1) return 'It does not fit on that wall.';
  const shown = (h: House) => new Set(deriveLayout(h).walls.flatMap((s) => s.openings.filter((q) => !q.auto).map((q) => q.id)));
  const now = shown(after), lost = [...shown(house)].find((q) => q !== id && !now.has(q));
  if (lost) return 'There is something there already.';
  if (now.has(id)) return null;
  const me = after.rooms[room], out = turnSide(o.side, me.rot), p = roomToHouse(me, o.side === 'w' ? 0 : o.side === 'e' ? r.w : o.t, o.side === 'n' ? 0 : o.side === 's' ? r.d : o.t);
  const seg = deriveLayout(after).walls.find((s) => ((s.room === room && s.side === out) || (s.other === room && OPPOSITE[s.side] === out)) && p.x >= s.x0 - 1e-6 && p.x <= s.x1 + 1e-6 && p.z >= s.z0 - 1e-6 && p.z <= s.z1 + 1e-6);
  if (seg?.kind === 'open') return 'There is no wall there.';
  if (seg?.other && def.kind === 'window') return 'There is a room on the other side.';
  if (seg?.openings.some((q) => Math.abs(q.t - (DIR[seg.side][0] ? p.z - seg.z0 : p.x - seg.x0)) < (q.w + def.w) / 2 + 0.05)) return 'There is something there already.';
  if (seg && !seg.other && def.kind === 'door') return me.level === 1 ? 'That is a long step down.' : 'That door would open onto the water.';
  return 'It does not fit on that wall.';
}
/** Is anything standing or hanging where the new window or door would be? */
export function openingBlocked(house: House, after: House, room: Id, id: Id): string | null {
  const o = after.rooms[room].openings[id], hung = Object.values(after.items).find((it) => it.at.kind === 'room' && it.at.id === room && it.wall === o.side && itemDefs.has(it.def) && !isCurtain(itemDefs.get(it.def)) && itemProblem(after, it) && !itemProblem(house, it));
  if (hung) return `The ${itemName(hung)} is hanging there.`;
  return openingDefs.get(o.def).kind === 'door' && doorsBlocked(after) > doorsBlocked(house) ? 'Something is standing in front of it.' : null;
}
