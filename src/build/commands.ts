import { current, isDraft } from 'immer';
import { defineCommand, reject, Rejection } from '@/core/store';
import type { Access, GameState, House, Id, Look, PlacedItem, Room } from '@/core/types';
import { newId } from '@/core/util';
import { findItemSpot } from './aim';
import { cloneLook, decks, floorStyles, items as itemDefs, openings as openingDefs, porches, railings, roofs, rooms as roomDefs, sidings, wallStyles } from '@/data/defs';
import { look as makeLook } from '@/data/palette';
import { boxOf, overlaps } from './boxes';
import type { BuildOutcome, RoomSpot } from './contracts';
import { deriveLayout, houseToRoom, itemBox, roomRect, roomToHouse, stairBox, turnSide } from './layout';
import { moveAlong } from './people';
import { makeRoom } from './rooms';
import { ACCESS_PRICE, costFor, doorsBlocked, doorways, isLent, isSite, isTerrace, isUnlocked, itemProblem, mayEdit, nearestSpot, openingProblem, removeProblem, restingOn, roomPrice, roomProblem, isCurtain } from './rules';
import { accessBoxes, accessObstacle, doorOf, groundGroups, raisedDoors, roomName } from './wayUp';

const NOT_YOURS = 'This is not your house to change.';
const POOR = 'You need a few more shells.';
/** Rules read whole houses many times over, which is slow through a draft. */
const plain = <T>(v: T): T => (isDraft(v) ? current(v as object) : v) as T;
const finite = (...n: number[]) => n.every(Number.isFinite);
const goodLook = (l: Look | undefined): boolean => !!l && l.c?.length === 3 && l.c.every((c) => typeof c === 'string') && Object.values(l.shape ?? {}).every((v) => Number.isFinite(v) && v >= 0 && v <= 1);
const itemName = (it: PlacedItem) => (itemDefs.find(it.def)?.name ?? 'thing').toLowerCase();

function pay(s: GameState, house: Id, price: number): Rejection | null {
  const cost = costFor(s, house, price);
  if (s.shells < cost) return reject(POOR);
  s.shells -= cost;
  return null;
}
const outcome = (): BuildOutcome => ({ notes: [], stored: [], moved: [], removed: [] });

/** Put an item and everything on it into the storage chest. */
function pack(s: GameState, h: House, id: Id): Id[] {
  const all = [plain(h.items[id]), ...restingOn(plain(h), id)];
  for (const it of all) {
    s.storage[s.storage[it.id] ? newId('kept') : it.id] = { def: it.def, look: cloneLook(it.look) };
    delete h.items[it.id];
  }
  return all.map((it) => it.id);
}
/** Move an item, carrying whatever stands on it. */
function shift(h: House, id: Id, to: Pick<PlacedItem, 'at' | 'x' | 'y' | 'z' | 'rot'>): void {
  const it = h.items[id], from = plain(it), turn = to.rot - from.rot, c = Math.cos(turn), n = Math.sin(turn);
  for (const child of restingOn(plain(h), id)) {
    const dx = child.x - from.x, dz = child.z - from.z;
    Object.assign(h.items[child.id], { at: { ...to.at }, x: to.x + dx * c + dz * n, z: to.z - dx * n + dz * c, y: child.y + to.y - from.y, rot: child.rot + turn });
  }
  Object.assign(it, { at: { ...to.at }, x: to.x, y: to.y, z: to.z, rot: to.rot });
}

/**
 * After rooms change: carry their people and their ways up along, step aside whatever now stands
 * in a room, on the stairs or in a doorway, and pack away anything with nowhere left to go.
 * Refuses rather than pack away something that belongs to a neighbour.
 */
function settle(s: GameState, h: House, before: House, touched: Id[]): BuildOutcome | Rejection {
  const out = outcome(), lent = isLent(s, h.id);
  const carry = (was: Room, x: number, z: number) => { const now = plain(h.rooms[was.id]); const l = houseToRoom(was, x, z); return roomToHouse(now, l.x, l.z); };

  const now = plain(h);
  for (const p of Object.values(s.residents)) if (p.spot.house === h.id) moveAlong(before, now, p.spot);

  const oldDoors = raisedDoors(before);
  for (const a of Object.values(before.access)) {
    const door = doorOf(a, oldDoors), was = door && before.rooms[door.room];
    if (door && was && touched.includes(was.id) && h.rooms[was.id]) {
      const q = carry(was, a.x, a.z), turn = h.rooms[was.id].rot - was.rot;
      Object.assign(h.access[a.id], { x: q.x, z: q.z, dir: turnSide(a.dir, (turn + 4) % 4) });
    }
    const house = plain(h), mine = house.access[a.id];
    const fits = doorOf(mine, raisedDoors(house));
    const wasFine = !hardObstacle(before, a);
    if (door && (!fits || (wasFine && hardObstacle(house, mine)))) {
      delete h.access[a.id];
      if (!lent) s.shells += ACCESS_PRICE[a.kind];
      out.removed.push(a.id);
      const still = fits ?? raisedDoors(house).find((d) => d.room === door.room);
      out.notes.push(still ? `The ${a.kind} no longer ${a.kind === 'steps' ? 'fit' : 'fits'}, so the ${roomName(house, still.room)} door needs a new way up.` : `The ${a.kind} led nowhere, so ${a.kind === 'steps' ? 'they were' : 'it was'} cleared away.`);
    }
  }

  const house = () => plain(h);
  const aside = (id: Id, why: string): Rejection | null => {
    const it = house().items[id];
    if (!it) return null;
    const spot = it.wall ? null : nearestSpot(house(), it);
    if (spot) { shift(h, id, spot); out.moved.push(id); out.notes.push(`The ${itemName(it)} moved aside.`); return null; }
    if (lent) return reject(`The ${itemName(it)} is in the way, and there is nowhere else to put it.`);
    out.stored.push(...pack(s, h, id)); out.notes.push(`The ${itemName(it)} went into storage. ${why}`);
    return null;
  };
  for (const it of Object.values(house().items)) {
    if (it.on || !itemDefs.has(it.def)) continue;
    if (it.at.kind === 'deck') {
      const box = itemBox(house(), it);
      const covered = Object.values(house().rooms).some((r) => { const q = roomRect(r); return r.level === 0 && overlaps(box, boxOf(q.x, q.z, q.w, q.d), 0); });
      const rug = itemDefs.get(it.def).mount === 'rug';
      const trodden = !rug && Object.values(house().access).some((a) => accessBoxes(house(), a).some((b) => overlaps(b, box)) && !(before.access[a.id] && accessBoxes(before, before.access[a.id]).some((b) => overlaps(b, box))));
      if (covered || trodden) { const no = aside(it.id, 'The deck is full.'); if (no) return no; }
    } else if (it.at.kind === 'roof' && itemProblem(house(), it) && !itemProblem(before, it)) {
      const down = nearestSpot(house(), { ...it, at: { kind: 'deck' }, y: 0 });
      if (down) { shift(h, it.id, down); out.moved.push(it.id); out.notes.push(`The ${itemName(it)} came down to the deck.`); }
      else { const no = aside(it.id, 'The deck is full.'); if (no) return no; }
    }
  }
  const layout = deriveLayout(house()), standing = (it: PlacedItem) => !it.on && !it.wall && itemDefs.find(it.def)?.mount === 'floor';
  for (const stair of layout.stairs) for (const it of Object.values(house().items)) {
    if (it.at.kind !== 'room' || (it.at.id !== stair.from && house().rooms[it.at.id].level !== 1) || !standing(it) || !overlaps(itemBox(house(), it), stairBox(stair))) continue;
    const no = aside(it.id, 'The stairs needed the space.');
    if (no) return no;
  }
  // Doorways choose a clear stretch of wall when there is one. When there is not, the furniture gives way if it can.
  if (doorsBlocked(house()) > 0) for (const way of doorways(house(), layout)) for (const it of Object.values(house().items)) {
    if (!standing(it) || it.at.kind === 'roof' || (it.at.kind === 'deck') !== way.deck || (it.at.kind === 'room' && house().rooms[it.at.id].level !== way.level) || !overlaps(itemBox(house(), it), way.box)) continue;
    const spot = nearestSpot({ ...house(), items: { ...house().items, [it.id]: { ...it, at: { kind: 'roof' } } } }, it);
    if (spot && spot !== it) { shift(h, it.id, spot); out.moved.push(it.id); out.notes.push(`The ${itemName(it)} moved out of the doorway.`); }
  }
  // A wall may have gained a doorway, or gone. What hung there finds another place. A neighbour's picture is left alone.
  if (!lent) for (const { id } of Object.values(house().items).filter((it) => it.wall && it.at.kind === 'room' && itemDefs.has(it.def))) {
    const it = house().items[id];
    if (!it || it.at.kind !== 'room' || !itemProblem(house(), it) || (before.items[id] && itemProblem(before, before.items[id]))) continue;
    const to = findItemSpot(house(), it, it.at.id, house().rooms[it.at.id].level);
    if (to?.wall && to.at.kind === 'room' && to.at.id === it.at.id) { shift(h, id, to); h.items[id].wall = to.wall; out.moved.push(id); out.notes.push(`The ${itemName(it)} ${/s$/.test(itemName(it)) ? 'hang' : 'hangs'} somewhere else now.`); }
    else { out.stored.push(...pack(s, h, id)); out.notes.push(`The ${itemName(it)} went into storage. There was no wall left for ${/s$/.test(itemName(it)) ? 'them' : 'it'}.`); }
  }
  return out;
}
/** Off the raft or through a room. Things standing on the deck do not count, because they can move. */
function hardObstacle(house: House, a: Access): boolean { return accessObstacle({ ...house, items: {}, access: {} }, a) !== null; }

/* ---------- Rooms ---------- */
defineCommand('room.add', { undo: true }, (s, a) => {
  const def = roomDefs.find(a.def);
  if (!mayEdit(s, a.house)) return reject(NOT_YOURS);
  if (!def) return reject('That room is not made yet.');
  if (!isUnlocked(s, 'room', def)) return reject(def.locked!);
  const h = s.houses[a.house], before = plain(h);
  if (a.id && before.rooms[a.id]) return reject('That room is already here.');
  const bad = roomProblem(before, { def: a.def, x: a.x, z: a.z, rot: a.rot, level: a.level, raised: a.raised });
  if (bad) return reject(bad);
  const no = pay(s, a.house, roomPrice(a.def, a.furnished));
  if (no) return no;
  const made = makeRoom(a.def, a, a.furnished, a.id ?? newId('room'));
  h.rooms[made.room.id] = made.room;
  for (const it of made.items) h.items[it.id] = it;
  const out = settle(s, h, before, []);
  return out instanceof Rejection ? out : { id: made.room.id, ...out };
});

function moveRoom(s: GameState, house: Id, id: Id, spot: RoomSpot): unknown {
  if (!mayEdit(s, house)) return reject(NOT_YOURS);
  const h = s.houses[house], before = plain(h), room = before.rooms[id];
  if (!room) return reject('That room is not here.');
  const to = { x: spot.x, z: spot.z, rot: spot.rot, level: spot.level, raised: spot.raised };
  const bad = roomProblem(before, { ...to, def: room.def, id });
  if (bad) return reject(bad);
  Object.assign(h.rooms[id], to);
  return settle(s, h, before, [id]);
}
defineCommand('room.move', { undo: true }, (s, a) => moveRoom(s, a.house, a.room, a));

defineCommand('room.raise', { undo: true }, (s, a) => {
  if (!mayEdit(s, a.house)) return reject(NOT_YOURS);
  const h = s.houses[a.house], before = plain(h);
  if (!before.rooms[a.room]) return reject('That room is not here.');
  const layout = deriveLayout(before);
  const group = new Set(groundGroups(before, layout).find((g) => g.includes(a.room)) ?? [a.room]);
  // Upstairs and downstairs share a height, so follow what stands on what until nothing new turns up.
  for (let grew = true; grew;) {
    grew = false;
    for (const p of Object.values(before.rooms)) for (const q of Object.values(before.rooms)) {
      if (group.has(p.id) || !group.has(q.id) || p.level === q.level) continue;
      const m = roomRect(p), n = roomRect(q);
      if (overlaps(boxOf(m.x, m.z, m.w, m.d), boxOf(n.x, n.z, n.w, n.d))) { group.add(p.id); grew = true; }
    }
  }
  for (const id of group) h.rooms[id].raised = a.raised;
  const after = plain(h);
  for (const id of group) { const bad = roomProblem({ ...after, access: {} }, after.rooms[id]); if (bad) return reject(bad); }
  const out = settle(s, h, before, [...group]);
  if (out instanceof Rejection || !a.raised) return out;
  // A door that has just gone up gets plain steps, so nobody is left outside.
  const house = plain(h), doors = raisedDoors(house);
  const have = Object.values(house.access).some((w) => { const d = doorOf(w, doors); return d && group.has(d.room); }), door = doors.find((d) => group.has(d.room));
  if (door && !have) {
    const steps: Access = { id: newId('steps'), kind: 'steps', look: makeLook('oak', 'oak', 'oak'), x: door.x, z: door.z, dir: door.wall.side, width: Math.max(1.2, door.w + 0.3) };
    if (!hardObstacle(house, steps)) {
      h.access[steps.id] = steps;
      const more = settle(s, h, house, []);
      if (more instanceof Rejection) return more;
      for (const k of ['notes', 'stored', 'moved', 'removed'] as const) out[k].push(...more[k]);
    }
  }
  return out;
});

defineCommand('room.remove', { undo: true }, (s, a) => {
  if (!mayEdit(s, a.house)) return reject(NOT_YOURS);
  const h = s.houses[a.house], before = plain(h), room = before.rooms[a.room];
  if (!room) return reject('That room is not here.');
  if (isLent(s, a.house) && !isSite(s, a.house)) return reject(`That room belongs at ${before.name}. Move it if you like, but it stays.`);
  const bad = removeProblem(before, a.room);
  if (bad) return reject(bad);
  const stored: Id[] = [];
  for (const it of Object.values(before.items)) if (it.at.kind === 'room' && it.at.id === a.room && h.items[it.id]) {
    if (a.keep && !isSite(s, a.house)) { stored.push(...pack(s, h, it.id)); } else delete h.items[it.id];
  }
  delete h.rooms[a.room];
  const after = plain(h);
  for (const r of Object.values(after.rooms)) { const why = roomProblem(after, r); if (why && !roomProblem(before, before.rooms[r.id])) return reject(why); }
  const out = settle(s, h, before, [a.room]);
  if (out instanceof Rejection) return out;
  // Half back on the bare room only: furniture kept in storage must never turn into profit.
  if (!isLent(s, a.house)) s.shells += Math.round(roomPrice(room.def, false) / 2);
  out.stored.push(...stored);
  return out;
});

defineCommand('room.style', { undo: true }, (s, a) => {
  if (!mayEdit(s, a.house)) return reject(NOT_YOURS);
  const room = s.houses[a.house].rooms[a.room];
  if (!room) return reject('That room is not here.');
  if (a.look) { if (!goodLook(a.look)) return reject('That colour did not work.'); room[a.part] = cloneLook(a.look); }
  const key = a.part === 'wall' ? 'wallStyle' : 'floorStyle';
  if (a.style && a.style !== room[key]) {
    const def = (a.part === 'wall' ? wallStyles : floorStyles).find(a.style);
    if (def && !isUnlocked(s, key, def)) return reject(def.locked!);
    const no = pay(s, a.house, def?.price ?? 0);
    if (no) return no;
    room[key] = a.style;
  }
});

defineCommand('opening.set', { undo: true }, (s, a) => {
  if (!mayEdit(s, a.house)) return reject(NOT_YOURS);
  const h = s.houses[a.house], before = plain(h), room = h.rooms[a.room];
  if (!room) return reject('That room is not here.');
  const was = before.rooms[a.room].openings[a.id];
  if (a.opening) {
    const def = openingDefs.find(a.opening.def);
    if (!def) return reject('That is not made yet.');
    if (!goodLook(a.opening.look) || !finite(a.opening.t)) return reject('It does not fit on that wall.');
    if (was?.def !== a.opening.def) {
      if (!isUnlocked(s, 'opening', def)) return reject(def.locked!);
      const no = pay(s, a.house, def.price);
      if (no) return no;
    }
    room.openings[a.id] = { def: a.opening.def, t: a.opening.t, side: a.opening.side, look: cloneLook(a.opening.look) };
    if (!was || was.def !== a.opening.def || was.t !== a.opening.t || was.side !== a.opening.side) {
      const bad = openingProblem(before, plain(h), a.room, a.id);
      if (bad) return reject(bad);
      const block = Object.values(plain(h).items).find((it) => it.at.kind === 'room' && it.at.id === a.room && it.wall === a.opening!.side && itemDefs.has(it.def) && !isCurtain(itemDefs.get(it.def)) && itemProblem(plain(h), it) && !itemProblem(before, it));
      if (block) return reject(`The ${itemName(block)} is hanging there.`);
      if (def.kind === 'door' && doorsBlocked(plain(h)) > doorsBlocked(before)) return reject('Something is standing in front of it.');
    }
  } else {
    if (!was) return reject('There is nothing there to take out.');
    delete room.openings[a.id];
  }
  return settle(s, h, before, []);
});

/* ---------- Items ---------- */
defineCommand('item.add', { undo: true }, (s, a) => {
  if (!mayEdit(s, a.house)) return reject(NOT_YOURS);
  const h = s.houses[a.house], it = a.item, def = itemDefs.find(it.def);
  if (!def || !goodLook(it.look)) return reject('That is not made yet.');
  if (h.items[it.id]) return reject('That is already here.');
  if (a.stored) {
    if (isSite(s, a.house)) return reject('Keep that for home. There is plenty here to use.');
    if (s.storage[a.stored]?.def !== it.def) return reject('That is not in storage any more.');
    delete s.storage[a.stored];
  } else {
    if (!isUnlocked(s, 'item', def)) return reject(def.locked!);
    const no = pay(s, a.house, def.price);
    if (no) return no;
  }
  const bad = itemProblem(plain(h), it);
  if (bad) return reject(bad);
  h.items[it.id] = { ...it, at: { ...it.at }, look: cloneLook(it.look) };
  return { id: it.id };
});

defineCommand('item.move', { undo: true }, (s, a) => {
  if (!mayEdit(s, a.house)) return reject(NOT_YOURS);
  const h = s.houses[a.house], before = plain(h), it = before.items[a.item];
  if (!it) return reject('That is not here any more.');
  const { on: _on, wall: _wall, ...rest } = it;
  const next: PlacedItem = { ...rest, at: a.at, x: a.x, y: a.y, z: a.z, rot: a.rot, ...(a.on ? { on: a.on } : {}), ...(a.wall ? { wall: a.wall } : {}) };
  const bad = itemProblem(before, next);
  if (bad) return reject(bad);
  shift(h, a.item, next);
  const live = h.items[a.item];
  if (a.on) live.on = a.on; else delete live.on;
  if (a.wall) live.wall = a.wall; else delete live.wall;
});

defineCommand('item.look', { undo: true }, (s, a) => {
  if (!mayEdit(s, a.house)) return reject(NOT_YOURS);
  const h = s.houses[a.house], before = plain(h), it = before.items[a.item];
  if (!it) return reject('That is not here any more.');
  if (!goodLook(a.look)) return reject('That colour did not work.');
  const next = { ...it, look: cloneLook(a.look) };
  h.items[a.item].look = next.look;
  if (JSON.stringify(it.look.shape) === JSON.stringify(a.look.shape)) return;
  // A wider sofa shuffles off the wall if it can, and otherwise stays the size it was.
  if (!itemProblem(before, next) || itemProblem(before, it)) return;
  const spot = next.on || next.wall ? null : nearestSpot(before, next, 0.8);
  if (!spot) return reject('There is no space for it to grow.');
  shift(h, a.item, spot);
});

/** Pieces at a site cost nothing, so they go back on the pile and never into the player's own chest. */
function scrap(h: House, id: Id): void { for (const it of [...restingOn(plain(h), id), { id }]) delete h.items[it.id]; }
defineCommand('item.store', { undo: true }, (s, a) => {
  if (!mayEdit(s, a.house)) return reject(NOT_YOURS);
  const h = s.houses[a.house], it = h.items[a.item];
  if (!it) return reject('That is not here any more.');
  if (isSite(s, a.house)) { scrap(h, a.item); return; }
  if (isLent(s, a.house)) return reject(`The ${itemName(it)} belongs here. Move it if you like.`);
  return { stored: pack(s, h, a.item) };
});
defineCommand('item.remove', { undo: true }, (s, a) => {
  if (!mayEdit(s, a.house)) return reject(NOT_YOURS);
  const h = s.houses[a.house], it = h.items[a.item];
  if (!it) return reject('That is not here any more.');
  if (isSite(s, a.house)) { scrap(h, a.item); return; }
  if (isLent(s, a.house)) return reject(`The ${itemName(it)} belongs here. Move it if you like.`);
  // What stood on it is not being thrown out, so it goes to storage.
  for (const child of restingOn(plain(h), a.item)) if (h.items[child.id]) pack(s, h, child.id);
  delete h.items[a.item];
});

/* ---------- Outside ---------- */
const STYLES = { roof: roofs, porch: porches, siding: sidings, railing: railings, deck: decks } as const;
defineCommand('exterior.set', { undo: true }, (s, a) => {
  if (!mayEdit(s, a.house)) return reject(NOT_YOURS);
  const h = s.houses[a.house], before = plain(h);
  for (const [key, reg] of Object.entries(STYLES) as [keyof typeof STYLES, (typeof STYLES)[keyof typeof STYLES]][]) {
    const id = a.patch[key];
    if (!id || id === before.exterior[key]) continue;
    const def = reg.find(id);
    if (def && !isUnlocked(s, key, def)) return reject(def.locked!);
    const no = pay(s, a.house, def?.price ?? 0);
    if (no) return no;
  }
  for (const [k, v] of Object.entries(a.patch)) if (v && typeof v === 'object' && !goodLook(v)) return reject(`That ${k} did not work.`);
  Object.assign(h.exterior, structuredClone(plain(a.patch)));
  if (isTerrace(before) && !isTerrace(plain(h))) return settle(s, h, before, []);
});

defineCommand('access.set', { undo: true }, (s, a) => {
  if (!mayEdit(s, a.house)) return reject(NOT_YOURS);
  const h = s.houses[a.house], before = plain(h), next = a.access, was = before.access[next.id];
  if (!finite(next.x, next.z, next.width) || next.width < 0.6 || next.width > 2.4 || !goodLook(next.look)) return reject('That will not fit.');
  if (next.kind === 'ramp' && (!next.legs?.length || next.legs.length > 6 || next.legs.some((l) => !finite(l.length) || l.length < 0.3 || l.length > 12))) return reject('That ramp will not work.');
  const door = doorOf(next, raisedDoors(before));
  if (!door) return reject(`The ${next.kind} ${next.kind === 'steps' ? 'need' : 'needs'} a raised door to lead to.`);
  // One way up per door: a new one takes the place of the old. Too steep or in the way is allowed here, and reported.
  const doors = raisedDoors(before);
  const old = Object.values(before.access).filter((o) => o.id !== next.id && ((d) => d && d.room === door.room && Math.hypot(d.x - door.x, d.z - door.z) < 0.1)(doorOf(o, doors)));
  const lent = isLent(s, a.house);
  if (!lent) s.shells += old.reduce((sum, o) => sum + ACCESS_PRICE[o.kind], 0) + (was ? ACCESS_PRICE[was.kind] : 0);
  const no = pay(s, a.house, ACCESS_PRICE[next.kind]);
  if (no) return no;
  for (const o of old) delete h.access[o.id];
  h.access[next.id] = structuredClone(plain(next));
});
defineCommand('access.remove', { undo: true }, (s, a) => {
  if (!mayEdit(s, a.house)) return reject(NOT_YOURS);
  const h = s.houses[a.house], was = h.access[a.id];
  if (!was) return reject('That is not here any more.');
  if (!isLent(s, a.house)) s.shells += ACCESS_PRICE[was.kind];
  const door = doorOf(plain(was), raisedDoors(plain(h)));
  delete h.access[a.id];
  return { ...outcome(), removed: [a.id], notes: door ? [`The ${roomName(plain(h), door.room)} door has no way up now.`] : [] } satisfies BuildOutcome;
});

/* ---------- Recipes ---------- */
defineCommand('recipe.save', { undo: true }, (s, a) => {
  if (!goodLook(a.recipe.look) || !a.recipe.name.trim()) return reject('Give it a name first.');
  s.recipes[a.recipe.id] = { ...a.recipe, name: a.recipe.name.trim().slice(0, 40), look: cloneLook(a.recipe.look) };
});
defineCommand('recipe.remove', { undo: true }, (s, a) => { if (!s.recipes[a.id]) return reject('That recipe is not here.'); delete s.recipes[a.id]; });

