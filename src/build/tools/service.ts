import type { Actor, Game } from '@/core/game';
import type { Access, Exterior, House, Id, PlacedItem } from '@/core/types';
import { newId } from '@/core/util';
import { cloneLook, items as itemDefs, openings as openingDefs, rooms as roomDefs } from '@/data/defs';
import type { GestureHandler, Hit } from '@/world/contracts';
import { findItemSpot, findRoomSpot, fitOpening } from '../aim';
import { accessLegs } from '../access';
import { corners, DIR } from '../boxes';
import { DECK_H, PLINTH, WALL_H, type BuildService, type DragLabel, type Selection, type TrayPiece } from '../contracts';
import { deriveLayout, itemBox, roomFloorY, roomRect, turnSide } from '../layout';
import { moveAlong } from '../people';
import { changeRamp, firstHoist, firstRamp, legsOf, slideHoist, WIDTH, type RampAction } from '../rampPlan';
import { costFor, isUnlocked, itemProblem, mayEdit, nearestSpot, restingOn, roomPrice, sizeOf, wallsByView } from '../rules';
import { accessBoxes, accessObstacle, doorOf, gangwayBox, houseReport, raisedDoors } from '../wayUp';
import { AccessTool } from './accessTool';
import { report, sightOf, type Bench, type Drag } from './bench';
import { ItemDrag, OpeningDrag, standing, turnStep } from './itemDrag';
import { RoomDrag } from './roomDrag';

const same = (a: Selection | null, b: Selection | null) => JSON.stringify(a) === JSON.stringify(b);

export class BuildTools implements BuildService {
  private picked: Selection | null = null;
  private drag: Drag | null = null;
  /** Ready to be dragged, but the finger has not moved yet. */
  private armed: ((x: number, y: number) => Drag | null) | null = null;
  private access: AccessTool | null = null;
  private steps = new Set<(dt: number) => boolean>();
  private listeners = new Set<() => void>();
  private pending: { x: number; y: number; free: boolean } | null = null;
  private offs: (() => void)[] = [];
  private dropTray: (() => void) | null = null;
  private workingOn: Id | null = null;
  private lastBox = '';
  private bench: Bench;

  constructor(private game: Game) {
    const tools = this;
    this.bench = {
      game, level: 0,
      get world() { return game.services.find('world'); },
      get house() { return game.store.state.houses[tools.houseId()]; },
      sight: (x, y) => sightOf(game.services.find('world'), tools.houseId(), x, y),
      select: (s) => this.select(s),
      changed: () => this.changed(),
      animate: (step) => { this.steps.add(step); },
      say: (text) => game.bus.emit('toast', { text }),
      hide: (ids, hidden) => { const v = game.services.find('world')?.house(tools.houseId()); for (const id of ids) v?.setHidden(id, hidden); },
    };
    let houses = game.store.state.houses;
    this.offs.push(
      game.store.subscribe((s, ch) => {
        // Another save is not a room being moved: its people are already where they should be.
        if (s.houses !== houses) { const before = houses; houses = s.houses; if (ch.type !== 'replace') this.follow(before); }
        if (this.picked && !this.exists(this.picked)) this.select(null);
        this.access?.refresh();
        this.changed();
      }),
      game.bus.on('mode.changed', () => {
        this.stopDrag(); this.workingOn = null;
        if (!this.active) this.select(null); else if (this.picked && this.picked.house !== this.houseId()) this.select(null);
      }),
    );
    const w = this.bench.world;
    if (w) this.offs.push(w.addGestures(this.gestures));
  }
  private get active(): boolean { return this.game.mode.id === 'build' || this.game.mode.id === 'decorate'; }
  private houseId(): Id { return this.workingOn ?? this.game.mode.args.house ?? this.game.store.state.player.house; }
  private changed(): void { for (const fn of [...this.listeners]) fn(); }
  onChange(fn: () => void): () => void { this.listeners.add(fn); return () => void this.listeners.delete(fn); }

  /** People standing in a room go with it, both ways through undo. */
  private follow(before: Readonly<Record<Id, House>>): void {
    for (const h of Object.values(this.game.store.state.houses)) {
      const was = before[h.id];
      if (was && was.rooms !== h.rooms) for (const a of this.game.actors.values()) if (a.house === h.id) moveAlong(was, h, a as Actor);
    }
  }

  /* ---------- Selection ---------- */
  selection(): Selection | null { return this.picked; }
  select(s: Selection | null): void {
    if (same(s, this.picked)) return;
    this.picked = s;
    if (s) { const h = this.game.store.state.houses[s.house], room = s.kind === 'item' ? h?.items[s.id]?.at : null; this.bench.level = (s.kind === 'room' || s.kind === 'wall' || s.kind === 'floor' ? h?.rooms[s.id]?.level : s.kind === 'opening' ? h?.rooms[s.room]?.level : room?.kind === 'room' ? h?.rooms[room.id]?.level : 0) ?? 0; }
    this.access?.dispose(); this.access = null;
    if (s?.kind === 'access' && s.house === this.houseId()) this.access = new AccessTool(this.bench, s.id);
    this.changed();
  }
  private exists(s: Selection): boolean {
    const h = this.game.store.state.houses[s.house];
    if (!h) return false;
    switch (s.kind) {
      case 'item': return !!h.items[s.id];
      case 'room': case 'wall': case 'floor': return !!h.rooms[s.id];
      case 'opening': return !!h.rooms[s.room]?.openings[s.id] || deriveLayout(h).walls.some((w) => w.openings.some((o) => o.id === s.id));
      case 'access': return !!h.access[s.id];
      case 'exterior': return true;
    }
  }
  selectionBox(): { x: number; y: number; w: number; h: number } | null {
    const s = this.picked, w = this.bench.world, h = s && this.game.store.state.houses[s.house];
    if (!s || !w || !h) return null;
    const pts: [number, number, number][] = [];
    const block = (r: { x: number; z: number; w: number; d: number }, y0: number, y1: number) => { for (const y of [y0, y1]) for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) pts.push([r.x + r.w * i, y, r.z + r.d * j]); };
    if (s.kind === 'item') for (const it of [h.items[s.id], ...restingOn(h, s.id)]) { if (!it) continue; const y = standing(h, it).y, top = y + sizeOf(it).h; for (const c of corners(itemBox(h, it))) pts.push([c.x, y, c.z], [c.x, top, c.z]); }
    else if (s.kind === 'room' || s.kind === 'floor') { const r = h.rooms[s.id]; if (r) block(roomRect(r), roomFloorY(r), roomFloorY(r) + (s.kind === 'room' ? WALL_H * 0.6 : 0)); }
    else if (s.kind === 'wall') {
      const r = h.rooms[s.id], side = r && wallsByView(r)[0], q = r && roomRect(r), y = r ? roomFloorY(r) : 0;
      if (q) { const out = turnSide(side!, r.rot); block(out === 'n' ? { ...q, d: 0 } : out === 's' ? { ...q, z: q.z + q.d, d: 0 } : out === 'w' ? { ...q, w: 0 } : { ...q, x: q.x + q.w, w: 0 }, y, y + WALL_H); }
    } else if (s.kind === 'opening') {
      for (const seg of deriveLayout(h).walls) for (const o of seg.openings) if (o.id === s.id) { const flat = seg.side === 'n' || seg.side === 's'; for (const t of [o.t - o.w / 2, o.t + o.w / 2]) for (const y of [seg.y + o.sill, seg.y + o.sill + o.h]) pts.push([seg.x0 + (flat ? t : 0), y, seg.z0 + (flat ? 0 : t)]); }
    } else if (s.kind === 'access') { const a = h.access[s.id]; if (a) for (const b of accessBoxes(h, a)) for (const c of corners(b)) pts.push([c.x, 0, c.z], [c.x, a.kind === 'hoist' ? 1.6 : PLINTH, c.z]); }
    else if (s.kind === 'exterior') block({ x: 0, z: 0, w: h.raft.w, d: h.raft.d }, -DECK_H, /roof|siding|porch/.test(s.part) ? WALL_H : 0);
    const flat = pts.map((p) => w.toScreen(w.toWorld(s.house, ...p))).filter((p) => p.visible);
    if (!flat.length) return null;
    const x = Math.min(...flat.map((p) => p.x)), y = Math.min(...flat.map((p) => p.y));
    return { x, y, w: Math.max(...flat.map((p) => p.x)) - x, h: Math.max(...flat.map((p) => p.y)) - y };
  }

  /* ---------- Fingers ---------- */
  private gestures: GestureHandler = {
    priority: 20,
    down: (p, hit) => {
      this.armed = null;
      if (!this.active || this.drag || !mayEdit(this.game.store.state, this.houseId())) return false;
      const s = this.picked, mine = hit.house === this.houseId();
      const pulled = this.access?.grab(p.x, p.y, mine && hit.kind === 'access' && hit.id === this.access.id);
      if (pulled) { this.drag = pulled; this.changed(); return true; }
      if (!s || !mine) return false;
      if (s.kind === 'item' && hit.kind === 'item' && hit.id && (hit.id === s.id || restingOn(this.bench.house, s.id).some((c) => c.id === hit.id))) this.armed = (x, y) => this.lift(s.id, x, y);
      else if (s.kind === 'room' && this.game.mode.id === 'build' && this.roomAt(hit) === s.id) this.armed = (x, y) => this.crane(s.id, x, y);
      else if (s.kind === 'opening' && hit.kind === 'opening' && hit.id === s.id && this.bench.house.rooms[s.room]?.openings[s.id]) { const o = this.bench.house.rooms[s.room].openings[s.id]; this.armed = (x, y) => new OpeningDrag(this.bench, s.id, o.def, o.look, s.room, { x, y }); }
      if (this.armed) this.start = { x: p.x, y: p.y };
      return !!this.armed;
    },
    move: (p) => {
      if (this.armed && !this.drag) { this.drag = this.armed(this.start.x, this.start.y); this.armed = null; }
      this.pending = { x: p.x, y: p.y, free: p.fingers > 1 };
    },
    up: () => { this.armed = null; this.finishDrag(); },
    cancel: () => { this.armed = null; this.stopDrag(); },
    tap: (_p, hit) => this.tap(hit),
    hold: (p, hit) => {
      if (this.drag) return true;
      if (!this.active || hit.house !== this.houseId() || !mayEdit(this.game.store.state, hit.house)) return false;
      const item = hit.kind === 'item' ? this.bench.house.items[hit.id!] : undefined, room = this.roomAt(hit);
      if (item && (this.game.mode.id === 'decorate' || item.at.kind !== 'room')) this.drag = this.lift(item.id, p.x, p.y);
      else if (room && this.game.mode.id === 'build') this.drag = this.crane(room, p.x, p.y);
      this.armed = null;
      this.changed();
      return !!this.drag;
    },
  };
  private start = { x: 0, y: 0 };
  private lift(id: Id, x: number, y: number): Drag {
    this.select({ kind: 'item', house: this.houseId(), id });
    return new ItemDrag(this.bench, this.bench.house.items[id], false, undefined, { x, y });
  }
  private crane(id: Id, x: number, y: number): Drag {
    this.select({ kind: 'room', house: this.houseId(), id });
    return new RoomDrag(this.bench, this.bench.house.rooms[id].def, true, id, { x, y });
  }
  private roomAt(hit: Hit): Id | null {
    if (hit.kind === 'item') { const at = this.bench.house.items[hit.id!]?.at; return at?.kind === 'room' ? at.id : null; }
    if (hit.kind === 'floor' || hit.kind === 'wall' || hit.kind === 'room' || hit.kind === 'opening') { const id = hit.room ?? hit.id; return id && this.bench.house.rooms[id] ? id : null; }
    return null;
  }
  private tap(hit: Hit): boolean {
    if (!this.active || hit.kind === 'actor' || hit.kind === 'flag') return false;
    const house = this.houseId();
    if (hit.house !== house || !mayEdit(this.game.store.state, house)) { const had = !!this.picked; this.select(null); return had; }
    const next = this.meaning(hit, house);
    if (next && !same(next, this.picked)) this.game.bus.emit('ui.tap', { kind: 'select' });
    this.select(next);
    return true;
  }
  /** Building picks whole rooms and the outside; decorating picks single pieces and finishes. */
  private meaning(hit: Hit, house: Id): Selection | null {
    const room = this.roomAt(hit), h = this.bench.house, building = this.game.mode.id === 'build';
    switch (hit.kind) {
      case 'item': return building && room ? { kind: 'room', house, id: room } : h.items[hit.id!] ? { kind: 'item', house, id: hit.id! } : null;
      case 'floor': case 'room': return room ? { kind: building ? 'room' : 'floor', house, id: room } : null;
      case 'wall': return room ? { kind: 'wall', house, id: room } : null;
      case 'opening': return hit.room && hit.id ? { kind: 'opening', house, room: hit.room, id: hit.id } : null;
      case 'access': return hit.id && h.access[hit.id] ? { kind: 'access', house, id: hit.id } : null;
      case 'deck': return building ? { kind: 'exterior', house, part: 'deck' } : null;
      case 'roof': return { kind: 'exterior', house, part: 'roof' };
      case 'exterior': { const id = hit.id ?? 'siding', part = (id in h.exterior ? id : `${id}Look` in h.exterior ? `${id}Look` : 'siding') as keyof Exterior; return { kind: 'exterior', house, part }; }
      default: return null;
    }
  }
  private flush(): void { const p = this.pending; this.pending = null; if (p) this.drag?.move(p.x, p.y, p.free); }
  private finishDrag(): void { this.flush(); const d = this.drag; this.drag = null; d?.drop(); this.letGoOfTray(); this.changed(); }
  private stopDrag(): void { this.pending = null; const d = this.drag; this.drag = null; d?.cancel(); this.letGoOfTray(); if (d) this.changed(); }
  private letGoOfTray(): void { const f = this.dropTray; this.dropTray = null; f?.(); }

  dragLabel(): DragLabel | null { if (!this.drag) return null; this.flush(); return this.drag.label(); }

  /* ---------- From the tray ---------- */
  private locked(what: TrayPiece): string | null {
    const s = this.game.store.state;
    if (!mayEdit(s, this.houseId())) return 'This is not your house to change.';
    const def = what.kind === 'room' ? roomDefs.find(what.def) : what.kind === 'item' ? itemDefs.find(what.def) : openingDefs.find(what.def);
    if (!def) return 'That is not made yet.';
    return isUnlocked(s, what.kind, def) || (what.kind === 'item' && what.stored) ? null : def.locked!;
  }
  private fresh(what: Extract<TrayPiece, { kind: 'item' }>): PlacedItem {
    const look = what.look ?? (what.stored ? this.game.store.state.storage[what.stored]?.look : undefined) ?? itemDefs.get(what.def).look;
    return { id: newId('item'), def: what.def, look: cloneLook(look), at: { kind: 'deck' }, x: 0, y: 0, z: 0, rot: 0 };
  }
  dragFromTray(what: TrayPiece, clientX: number, clientY: number, pointerId: number): void {
    this.stopDrag();
    const no = this.locked(what), w = this.bench.world;
    if (no) { this.bench.say(no); return; }
    if (!w) return;
    const box = w.renderer.domElement.getBoundingClientRect(), at = { x: clientX - box.left, y: clientY - box.top };
    this.bench.level = this.viewLevel();
    this.select(null);
    this.drag = what.kind === 'room' ? new RoomDrag(this.bench, what.def, what.furnished, null, at)
      : what.kind === 'item' ? new ItemDrag(this.bench, this.fresh(what), true, what.stored, at)
      : new OpeningDrag(this.bench, newId('open'), what.def, what.look ?? openingDefs.get(what.def).look, null, at);
    // The finger started on the interface, so its moves never reach the harbour's own gestures.
    const fingers = new Set([pointerId]);
    let travelled = 0;
    const down = (e: PointerEvent) => { fingers.add(e.pointerId); };
    const move = (e: PointerEvent) => { if (e.pointerId !== pointerId) return; travelled = Math.max(travelled, Math.hypot(e.clientX - clientX, e.clientY - clientY)); this.pending = { x: e.clientX - box.left, y: e.clientY - box.top, free: fingers.size > 1 }; };
    const up = (e: PointerEvent) => { fingers.delete(e.pointerId); if (e.pointerId === pointerId) { if (travelled < 24) this.stopDrag(); else this.finishDrag(); } };
    const lost = (e: PointerEvent) => { fingers.delete(e.pointerId); if (e.pointerId === pointerId) this.stopDrag(); };
    window.addEventListener('pointerdown', down, true); window.addEventListener('pointermove', move, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', lost, true);
    this.dropTray = () => { window.removeEventListener('pointerdown', down, true); window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', lost, true); };
    this.changed();
  }
  private viewLevel(): 0 | 1 { return this.game.mode.args.level === '1' ? 1 : this.game.mode.args.room ? this.bench.house.rooms[this.game.mode.args.room]?.level ?? 0 : this.bench.level; }

  placeForMe(what: TrayPiece, room?: Id): boolean {
    this.stopDrag();
    const s = this.game.store.state, h = this.bench.house, no = this.locked(what);
    if (no) { this.bench.say(no); return true; }
    const price = what.kind === 'room' ? roomPrice(what.def, what.furnished) : what.kind === 'item' ? (what.stored ? 0 : itemDefs.get(what.def).price) : openingDefs.get(what.def).price;
    if (s.shells < costFor(s, h.id, price)) { this.bench.say('You need a few more shells.'); return true; }
    const near = room ?? this.roomInHand(), level = room ? h.rooms[room]?.level ?? 0 : this.viewLevel();
    if (what.kind === 'room') {
      if (Object.keys(h.rooms).length >= h.raft.maxRooms) { report(this.bench, this.game.store.dispatch('room.add', { house: h.id, def: what.def, furnished: what.furnished, x: 0, z: 0, rot: 0, level: 0, raised: false })); return true; }
      const spot = findRoomSpot(h, what.def, what.furnished);
      if (!spot) return false;
      new RoomDrag(this.bench, what.def, what.furnished, null, null, spot).drop();
      return true;
    }
    if (what.kind === 'item') {
      const it = findItemSpot(h, this.fresh(what), near, level);
      if (!it || (room && !(it.at.kind === 'room' && it.at.id === room))) return false;
      new ItemDrag(this.bench, it, true, what.stored, null).placeAt(it);
      return true;
    }
    const id = newId('open'), rooms = Object.values(h.rooms).sort((a, b) => Number(b.id === near) - Number(a.id === near));
    for (const room of rooms) for (const side of wallsByView(room)) {
      const def = roomDefs.get(room.def), spot = fitOpening(h, what.def, id, room.id, side, (side === 'n' || side === 's' ? def.w : def.d) / 2, true);
      if (spot.reason) continue;
      if (report(this.bench, this.game.store.dispatch('opening.set', { house: h.id, room: room.id, id, opening: { side, t: spot.t, def: what.def, look: cloneLook(what.look ?? openingDefs.get(what.def).look) } }))) this.select({ kind: 'opening', house: h.id, room: room.id, id });
      return true;
    }
    return false;
  }
  private roomInHand(): Id | null {
    const s = this.picked, h = this.bench.house;
    if (s?.kind === 'item') { const at = h.items[s.id]?.at; return at?.kind === 'room' ? at.id : null; }
    if (s?.kind === 'room' || s?.kind === 'wall' || s?.kind === 'floor') return s.id;
    return s?.kind === 'opening' ? s.room : this.game.mode.args.room ?? null;
  }

  /* ---------- Toolbar ---------- */
  rotate(): void {
    if (this.drag) { this.drag.rotate?.(); return; }
    const s = this.picked, h = this.bench.house, st = this.game.store;
    if (s?.kind === 'item') {
      const it = h.items[s.id];
      if (!it || it.wall) { this.bench.say('It hangs flat on its wall.'); return; }
      let rot = it.rot;
      // Try each turn in order, sliding a little to make space, until one fits.
      for (let i = 0; i < (st.state.settings.snap ? 8 : 24); i++) {
        rot = turnStep(rot, st.state.settings.snap);
        const want = { ...it, rot }, spot = it.on ? (itemProblem(h, want) ? null : want) : nearestSpot(h, want, 0.5);
        if (!spot) continue;
        report(this.bench, st.dispatch('item.move', { house: h.id, item: it.id, at: it.at, x: spot.x, y: it.y, z: spot.z, rot: Math.atan2(Math.sin(rot), Math.cos(rot)), ...(it.on ? { on: it.on } : {}) }, { merge: `turn-${it.id}` }));
        this.game.bus.emit('item.turn', { house: h.id, item: it.id });
        return;
      }
      this.bench.say('There is no space to turn it.');
    } else if (s?.kind === 'room') {
      const r = h.rooms[s.id];
      let why = '';
      for (const by of [1, 2, 3]) {
        const res = st.dispatch('room.move', { house: h.id, room: r.id, x: r.x, z: r.z, rot: ((r.rot + by) % 4) as 0 | 1 | 2 | 3, level: r.level, raised: r.raised });
        if (res.ok) { report(this.bench, res); this.game.bus.emit('crane.drop', { house: h.id, room: r.id }); return; }
        why ||= res.reason;
      }
      this.bench.say(why);
    }
  }
  duplicate(): void {
    const s = this.picked, h = this.bench.house;
    if (s?.kind === 'item') {
      const it = h.items[s.id], { on: _on, ...rest } = it, copy: PlacedItem = { ...rest, id: newId('item'), look: cloneLook(it.look) };
      const st = this.game.store.state;
      if (st.shells < costFor(st, h.id, itemDefs.get(it.def).price)) { this.bench.say('You need a few more shells.'); return; }
      const spot = (it.on || it.wall ? null : nearestSpot(h, copy, 2.5)) ?? findItemSpot(h, copy, it.at.kind === 'room' ? it.at.id : null, this.bench.level);
      if (!spot) { this.bench.say('There is no space for another.'); return; }
      new ItemDrag(this.bench, spot, true, undefined, null).placeAt(spot);
    } else if (s?.kind === 'room') {
      const r = h.rooms[s.id];
      if (!this.placeForMe({ kind: 'room', def: r.def, furnished: Object.values(h.items).some((i) => i.at.kind === 'room' && i.at.id === r.id) })) this.bench.say('There is no space for another.');
    }
  }
  store(): void {
    const s = this.picked, st = this.game.store, h = this.bench.house;
    if (!s) return;
    const r = s.kind === 'item' ? st.dispatch('item.store', { house: h.id, item: s.id }) : s.kind === 'room' ? st.dispatch('room.remove', { house: h.id, room: s.id, keep: true })
      : s.kind === 'access' ? st.dispatch('access.remove', { house: h.id, id: s.id }) : s.kind === 'opening' ? st.dispatch('opening.set', { house: h.id, room: s.room, id: s.id, opening: null }) : null;
    if (r && report(this.bench, r)) this.select(null);
  }
  raised(): boolean | null { const s = this.picked; return s?.kind === 'room' ? this.bench.house.rooms[s.id]?.raised ?? null : null; }
  setRaised(raised: boolean): void {
    const s = this.picked;
    if (s?.kind !== 'room' || this.raised() === raised) return;
    if (report(this.bench, this.game.store.dispatch('room.raise', { house: s.house, room: s.id, raised }))) this.game.bus.emit('crane.drop', { house: s.house, room: s.id });
  }

  /* ---------- Ways up ---------- */
  designAccess(house: Id, kind: 'ramp' | 'hoist'): void {
    const st = this.game.store, h = st.state.houses[house];
    if (!h) return;
    if (this.game.mode.id !== 'build' || (this.game.mode.args.house ?? st.state.player.house) !== house) this.game.setMode('build', { house, task: kind });
    this.workingOn = house;
    const have = Object.values(h.access).find((a) => a.kind === kind);
    if (have) { this.select({ kind: 'access', house, id: have.id }); return; }
    const doors = raisedDoors(h);
    // Where the steps are is the door people use.
    const door = Object.values(h.access).map((a) => doorOf(a, doors)).find((d) => d) ?? doors[0];
    if (!door) { this.bench.say('Every door here is already level with the deck.'); return; }
    const first = (kind === 'ramp' ? firstRamp : firstHoist)(h, door, newId(kind));
    if (report(this.bench, st.dispatch('access.set', { house, access: first }))) this.select({ kind: 'access', house, id: first.id });
  }
  ramp(action: RampAction): void {
    const s = this.picked, h = this.bench.house;
    const a = s?.kind === 'access' ? h.access[s.id] : Object.values(h.access).find((q) => q.kind !== 'steps');
    if (!a || a.kind === 'steps') return;
    const next = a.kind === 'hoist' ? this.changeHoist(h, a, action) : changeRamp(h, { ...a, legs: legsOf(a) }, action, (q, r) => !accessObstacle(q, r) && this.footReached(q, r));
    if (JSON.stringify(next) === JSON.stringify(a)) { this.game.bus.emit('ui.tap', { kind: 'error' }); return; }
    if (report(this.bench, this.game.store.dispatch('access.set', { house: h.id, access: next }))) this.game.bus.emit('access.notch', { house: h.id, id: a.id });
  }
  private changeHoist(h: House, a: Access, action: RampAction): Access {
    if (action === 'wider' || action === 'narrower') return { ...a, width: Math.round(Math.min(WIDTH.max, Math.max(0.9, a.width + (action === 'wider' ? 0.1 : -0.1))) * 10) / 10 };
    const door = doorOf(a, raisedDoors(h)), by = action === 'left' ? -0.5 : action === 'right' ? 0.5 : 0, [dx, dz] = DIR[turnSide(a.dir, 1)];
    return door && by ? slideHoist(h, a, door, { x: a.x + dx * by, z: a.z + dz * by }, true) : a;
  }
  accessReport(house: Id): { ok: boolean; text: string; slope?: number } {
    const h = this.game.store.state.houses[house];
    if (!h) return { ok: false, text: 'There is no such house.' };
    const report = houseReport(h), sim = this.game.services.find('sim');
    if (!report.ok || !sim) return report;
    // A perfect ramp is no use if the way to it, or on from it, is blocked. Ask the people who will be doing the rolling.
    for (const r of Object.values(h.rooms)) if (r.level === 0) { const go = sim.canReach(h, r.id, { wheels: true }); if (!go.ok) return { ...report, ok: false, text: go.why ?? 'Something is in the way.' }; }
    return report;
  }
  /** Long ramps can fence off their own bottom end. */
  private footReached(house: House, a: Access): boolean {
    const sim = this.game.services.find('sim'), end = accessLegs(house, a).at(-1)!, [dx, dz] = DIR[end.dir];
    if (!sim) return true;
    const g = gangwayBox(house), foot = { x: end.b.x + dx * 0.5, y: 0, z: end.b.z + dz * 0.5 };
    return !!sim.path({ ...house, access: { ...house.access, [a.id]: a } }, { x: g.x, y: 0, z: g.z }, foot, { wheels: true });
  }

  /* ---------- Each frame ---------- */
  update(dt: number): void {
    this.flush();
    this.drag?.frame(dt);
    this.access?.frame();
    for (const step of [...this.steps]) if (!step(dt)) this.steps.delete(step);
    if (this.picked && this.listeners.size) {
      const b = this.selectionBox(), key = b ? [b.x, b.y, b.w, b.h].map(Math.round).join() : '';
      if (key !== this.lastBox) { this.lastBox = key; this.changed(); }
    }
  }
  dispose(): void { this.stopDrag(); this.select(null); this.offs.forEach((f) => f()); this.offs = []; }
}
