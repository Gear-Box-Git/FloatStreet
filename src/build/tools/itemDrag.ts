import { Group, Vector3 } from 'three';
import type { Id, Look, OpeningChoice, PlacedItem, Side } from '@/core/types';
import { cloneLook, items as itemDefs, openings as openingDefs, rooms as roomDefs } from '@/data/defs';
import { aimItem, aimOpening, type ItemAim, type OpeningAim } from '../aim';
import { corners, type Point } from '../boxes';
import { WALL_T, type DragLabel } from '../contracts';
import { itemBox, roomFloorY, roomToHouse } from '../layout';
import { costFor, doorsBlocked, restingOn, sizeOf } from '../rules';
import { ease, report, type Bench, type Drag } from './bench';
import { CORAL, Dashes, NO } from './guides';
import { quiet } from './roomModel';

const DEG = Math.PI / 180, LIFT = 0.1;
export const turnStep = (rot: number, snap: boolean): number => { const step = (snap ? 45 : 15) * DEG; return (Math.floor(rot / step + 1e-3) + 1) * step; };
/** Where an item stands in house space. */
export function standing(house: Bench['house'], it: PlacedItem): { x: number; y: number; z: number; rot: number } {
  const room = it.at.kind === 'room' ? house.rooms[it.at.id] : undefined;
  if (!room) return { x: it.x, y: it.y, z: it.z, rot: it.rot };
  const p = roomToHouse(room, it.x, it.z);
  return { x: p.x, y: roomFloorY(room) + it.y, z: p.z, rot: p.rot + it.rot };
}

/** Where its live copy is drawn: wall pieces are stored on the wall's middle line but hang off its face. */
const shown = (house: Bench['house'], it: PlacedItem): ReturnType<typeof standing> => {
  const w = standing(house, it), out = it.wall ? WALL_T / 2 + 0.03 : 0;
  return { ...w, x: w.x + Math.sin(w.rot) * out, z: w.z + Math.cos(w.rot) * out };
};

/** One piece of furniture in hand, with whatever stands on it. */
export class ItemDrag implements Drag {
  private item: PlacedItem;
  private aim: ItemAim;
  private grab: Point = { x: 0, z: 0 };
  private carried: PlacedItem[]; private doors: number;
  private body: Group | null = null; private marks = new Dashes();
  private turned = false; private where: { x: number; y: number; z: number; rot: number };

  constructor(private bench: Bench, start: PlacedItem, private fresh: boolean, private stored: Id | undefined, at: { x: number; y: number } | null) {
    const h = bench.house;
    this.item = start; this.aim = { item: start, reason: fresh ? 'Drag it to where you want it.' : null };
    this.carried = fresh ? [] : restingOn(h, start.id);
    // The piece in hand blocks nothing while it is in the air.
    this.doors = doorsBlocked(fresh ? h : { ...h, items: Object.fromEntries(Object.entries(h.items).filter(([id]) => id !== start.id)) });
    this.where = standing(h, start);
    if (!fresh && at && !start.wall) { const p = bench.sight(at.x, at.y)?.at(this.where.y); if (p) this.grab = { x: this.where.x - p.x, z: this.where.z - p.z }; }
    // Grabbed by its tall back, a piece would jump away from the finger; keep the hold near its middle.
    const s = sizeOf(start), reach = Math.max(s.w, s.d), far = Math.hypot(this.grab.x, this.grab.z);
    if (far > reach) { this.grab.x *= reach / far; this.grab.z *= reach / far; }
    const { world } = bench, art = bench.game.services.find('art');
    if (world && art) {
      this.body = new Group();
      const put = (it: PlacedItem) => { const o = art.itemObject(it.def, it.look), w = standing(h, it), c = Math.cos(this.where.rot), n = Math.sin(this.where.rot), dx = w.x - this.where.x, dz = w.z - this.where.z; o.position.set(dx * c - dz * n, w.y - this.where.y, dx * n + dz * c); o.rotation.y = w.rot - this.where.rot; this.body!.add(o); };
      put(start); this.carried.forEach(put); quiet(this.body);
      (world.house(h.id)?.group ?? world.scene).add(this.body, this.marks.group);
      bench.hide([start.id, ...this.carried.map((c) => c.id)], true);
    }
    if (fresh && at) this.move(at.x, at.y, false);
    if (this.body) { const w = shown(h, this.aim.item); this.body.position.set(w.x, w.y + LIFT, w.z); this.body.rotation.y = w.rot; this.guide(); }
    bench.game.bus.emit('item.lift', { house: h.id, item: start.id });
  }

  /** Drop it straight into a place that was found for it. */
  placeAt(it: PlacedItem): void { this.item = it; this.aim = { item: it, reason: null }; this.drop(); }
  move(x: number, y: number, free: boolean): void {
    const s = this.bench.sight(x, y), state = this.bench.game.store.state;
    if (!s) return;
    this.aim = aimItem(this.bench.house, this.item, s, this.grab, { snap: state.settings.snap && !free, level: this.bench.level, settleTurn: this.fresh && !this.turned, doors: this.doors });
    // Keep the turn it was given by hand; one borrowed from a wall is let go when it leaves.
    this.item = this.fresh && !this.turned ? { ...this.aim.item, rot: this.item.rot, at: this.item.at } : this.aim.item;
    if (this.fresh && !this.stored && !this.aim.reason && state.shells < costFor(state, this.bench.house.id, itemDefs.get(this.item.def).price)) this.aim = { ...this.aim, reason: 'You need a few more shells.' };
    this.guide(); this.bench.changed();
  }
  private guide(): void {
    if (!this.body) return;
    const it = this.aim.item, h = this.bench.house;
    this.marks.colour(this.aim.reason ? NO : CORAL);
    if (it.wall) { this.marks.draw(wallRing(h, it.at.kind === 'room' ? it.at.id : '', it.wall, it.wall === 'n' || it.wall === 's' ? it.x : it.z, it.y, sizeOf(it)), true, 0.035, 0.14, 0.07); return; }
    const w = standing(h, it), box = itemBox({ ...h, items: { ...h.items, [it.id]: it } }, it);
    this.marks.draw(corners({ ...box, w: box.w + 0.1, d: box.d + 0.1 }).map((p) => new Vector3(p.x, w.y + 0.02, p.z)), true, 0.045, 0.17, 0.08);
  }
  rotate(): void {
    const it = this.aim.item;
    if (it.wall) return;
    this.turned = true;
    this.item = { ...it, rot: turnStep(it.rot, this.bench.game.store.state.settings.snap) };
    this.aim = { ...this.aim, item: this.item };
    this.bench.game.bus.emit('item.turn', { house: this.bench.house.id, item: it.id });
    this.guide(); this.bench.changed();
  }
  frame(dt: number): void {
    if (!this.body) return;
    const it = this.aim.item, w = shown(this.bench.house, it), p = this.body.position;
    p.set(ease(p.x, w.x, dt, 24), ease(p.y, w.y + (it.wall ? 0 : LIFT), dt, 20), ease(p.z, w.z, dt, 24));
    this.body.rotation.y += shortTurn(w.rot - this.body.rotation.y) * (1 - Math.exp(-18 * dt));
  }
  label(): DragLabel | null {
    const { world, house } = this.bench;
    if (!world) return null;
    const it = this.aim.item, w = standing(house, it), s = sizeOf(it), p = world.toScreen(world.toWorld(house.id, w.x + s.w * 0.4, w.y, w.z + s.d / 2));
    return { title: itemDefs.get(it.def).name, text: this.aim.reason ?? (it.wall ? 'Let go to hang it' : 'Let go to put it down'), ok: !this.aim.reason, x: p.x + 12, y: p.y + 14 };
  }
  drop(): void {
    const { bench } = this, h = bench.house, it = this.aim.item;
    let ok = false;
    if (this.aim.reason) { bench.say(this.aim.reason); bench.game.bus.emit('ui.tap', { kind: 'error' }); }
    else ok = report(bench, this.fresh
      ? bench.game.store.dispatch('item.add', { house: h.id, item: it, ...(this.stored ? { stored: this.stored } : {}) })
      : bench.game.store.dispatch('item.move', { house: h.id, item: it.id, at: it.at, x: it.x, y: it.y, z: it.z, rot: it.rot, ...(it.on ? { on: it.on } : {}), ...(it.wall ? { wall: it.wall } : {}) }));
    if (ok) bench.select({ kind: 'item', house: h.id, id: it.id });
    this.finish(ok);
  }
  cancel(): void { this.finish(false); }
  private finish(ok: boolean): void {
    const { bench } = this, h = bench.house, kept = h.items[this.item.id], ids = [this.item.id, ...this.carried.map((c) => c.id)];
    bench.game.bus.emit('item.drop', { house: h.id, item: this.item.id, ok });
    this.marks.dispose(); this.marks.group.removeFromParent();
    if (!this.body) return;
    const body = this.body, to = kept ? shown(h, kept) : null;
    bench.hide(ids, !!kept);
    let t = 0;
    // A short, soft landing; a refused new piece shrinks away instead.
    bench.animate((dt) => {
      t += dt;
      if (to) { const p = body.position; p.set(ease(p.x, to.x, dt, 22), ease(p.y, to.y, dt, 26), ease(p.z, to.z, dt, 22)); body.rotation.y += shortTurn(to.rot - body.rotation.y) * (1 - Math.exp(-22 * dt)); }
      else body.scale.setScalar(Math.max(0.001, 1 - t / 0.18));
      if (t < (to ? 0.26 : 0.18)) return true;
      body.removeFromParent(); bench.hide(ids, false);
      return false;
    });
  }
}
const shortTurn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Outline of something flat on a room's inside wall. */
function wallRing(h: Bench['house'], room: Id, side: Side, t: number, y: number, s: { w: number; h: number }): Vector3[] {
  const r = h.rooms[room];
  if (!r) return [];
  const { w, d } = roomDefs.get(r.def), off = WALL_T / 2 + 0.03, foot = roomFloorY(r);
  return ([[-1, 0], [1, 0], [1, 1], [-1, 1]] as const).map(([i, j]) => {
    const u = t + (i * (s.w + 0.08)) / 2, [x, z] = side === 'n' ? [u, off] : side === 's' ? [u, d - off] : side === 'w' ? [off, u] : [w - off, u], p = roomToHouse(r, x, z);
    return new Vector3(p.x, foot + y - 0.04 + j * (s.h + 0.08), p.z);
  });
}

/** A window or door sliding along the walls. */
export class OpeningDrag implements Drag {
  private aim: OpeningAim | null = null;
  private marks = new Dashes();
  private was: (OpeningChoice & { side: Side }) | null;
  private finger = { x: 0, y: 0 };
  constructor(private bench: Bench, private id: Id, private def: string, private look: Look, private from: Id | null, at: { x: number; y: number } | null) {
    this.was = from ? bench.house.rooms[from].openings[id] : null;
    if (bench.world) (bench.world.house(bench.house.id)?.group ?? bench.world.scene).add(this.marks.group);
    if (at && !from) this.move(at.x, at.y, false);
  }
  move(x: number, y: number, free: boolean): void {
    this.finger = { x, y };
    const s = this.bench.sight(x, y);
    const next = s && aimOpening(this.bench.house, this.def, this.id, s, this.bench.level, this.bench.game.store.state.settings.snap && !free);
    // One that is already fitted slides round its own room; past that it stays at the last good look.
    if (!this.from || next?.room === this.from) this.aim = next;
    const state = this.bench.game.store.state;
    if (this.aim && !this.from && !this.aim.reason && state.shells < costFor(state, this.bench.house.id, openingDefs.get(this.def).price)) this.aim.reason = 'You need a few more shells.';
    if (this.aim) { const { w, h, sill } = openingDefs.get(this.def); this.marks.colour(this.aim.reason ? NO : CORAL); this.marks.draw(wallRing(this.bench.house, this.aim.room, this.aim.side, this.aim.t, sill, { w, h }), true, 0.05, 0.18, 0.08); }
    else this.marks.clear();
    this.bench.changed();
  }
  frame(): void {}
  label(): DragLabel | null {
    const { world, house } = this.bench;
    if (!world) return null;
    const def = openingDefs.get(this.def);
    if (!this.aim) return { title: def.name, text: 'Drag it to a wall', ok: false, x: this.finger.x + 24, y: this.finger.y + 24 };
    const p = world.toScreen(world.toWorld(house.id, ...(wallRing(house, this.aim.room, this.aim.side, this.aim.t, def.sill, def)[1].toArray() as [number, number, number])));
    return { title: def.name, text: this.aim.reason ?? 'Let go to fit it', ok: !this.aim.reason, x: p.x + 12, y: p.y + 12 };
  }
  drop(): void {
    const { bench, aim } = this, h = bench.house;
    this.cancel();
    if (!aim || aim.reason) { bench.say(aim?.reason ?? 'It needs a wall.'); bench.game.bus.emit('ui.tap', { kind: 'error' }); return; }
    const opening = { side: aim.side, t: aim.t, def: this.def, look: cloneLook(this.was?.look ?? this.look) };
    const r = bench.game.store.dispatch('opening.set', { house: h.id, room: aim.room, id: this.id, opening });
    if (report(bench, r)) { bench.game.bus.emit('item.drop', { house: h.id, item: this.id, ok: true }); bench.select({ kind: 'opening', house: h.id, room: aim.room, id: this.id }); }
  }
  cancel(): void { this.marks.dispose(); this.marks.group.removeFromParent(); }
}
