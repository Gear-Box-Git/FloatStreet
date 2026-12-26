import { Group, Vector3 } from 'three';
import type { Access, Id } from '@/core/types';
import { accessLegs } from '../access';
import { corners, DIR, type Point } from '../boxes';
import type { DragLabel } from '../contracts';
import { turnSide } from '../layout';
import { pullLeg, slideHoist, WIDTH } from '../rampPlan';
import { judgeAccess, legBox, raisedDoors, doorOf } from '../wayUp';
import type { Bench, Drag } from './bench';
import { CORAL, Dashes, GOOD, Grip } from './guides';

interface Knob { kind: 'leg' | 'width' | 'slide'; leg: number; at: Vector3; dir: Point; grip: Grip }
const REACH = 40; // finger radius in pixels

/** Handles on the selected ramp or hoist. Changes go straight to the house, so the real thing follows the finger. */
export class AccessTool {
  private root = new Group();
  private knobs: Knob[] = [];
  private outline: Dashes[] = [];
  private shape = '';
  held: Knob | null = null;
  constructor(private bench: Bench, readonly id: Id) {
    const w = bench.world;
    if (w) (w.house(bench.house.id)?.group ?? w.scene).add(this.root);
    this.frame();
  }
  get access(): Access | undefined { return this.bench.house.access[this.id]; }

  refresh(): void {
    const a = this.access, h = this.bench.house;
    if (!a || !this.bench.world) return;
    const ok = judgeAccess(h, a).ok, shape = JSON.stringify([a, ok]);
    if (shape === this.shape) return;
    this.shape = shape;
    const legs = accessLegs(h, a), wanted: Omit<Knob, 'grip'>[] = [];
    if (a.kind === 'ramp') {
      let n = 0;
      for (const l of legs) if (l.kind === 'slope') wanted.push({ kind: 'leg', leg: n++, at: new Vector3(l.b.x, l.b.y + 0.12, l.b.z), dir: { x: DIR[l.dir][0], z: DIR[l.dir][1] } });
      // On the side the ramp does not bend towards, clear of the other handles.
      const f = legs[0], [sx, sz] = DIR[turnSide(f.dir, a.legs?.[1]?.turn === -1 ? 1 : -1)];
      wanted.push({ kind: 'width', leg: 0, at: new Vector3(f.a.x + (f.b.x - f.a.x) * 0.25 + (sx * a.width) / 2, f.a.y + (f.b.y - f.a.y) * 0.25 + 0.05, f.a.z + (f.b.z - f.a.z) * 0.25 + (sz * a.width) / 2), dir: { x: sx, z: sz } });
    } else if (a.kind === 'hoist') {
      const l = legs[0];
      wanted.push({ kind: 'slide', leg: 0, at: new Vector3((l.a.x + l.b.x) / 2, 0.95, (l.a.z + l.b.z) / 2), dir: { x: Math.abs(DIR[a.dir][1]), z: Math.abs(DIR[a.dir][0]) } });
    }
    while (this.knobs.length > wanted.length) { const k = this.knobs.pop()!; k.grip.group.removeFromParent(); k.grip.dispose(); }
    const held = this.held && { kind: this.held.kind, leg: this.held.leg };
    wanted.forEach((w, i) => { const grip = this.knobs[i]?.grip ?? new Grip(); if (!grip.group.parent) this.root.add(grip.group); this.knobs[i] = { ...w, grip }; });
    if (held) this.held = this.knobs.find((k) => k.kind === held.kind && k.leg === held.leg) ?? this.knobs[0];
    while (this.outline.length > legs.length) { const d = this.outline.pop()!; d.dispose(); d.group.removeFromParent(); }
    legs.forEach((l, i) => {
      const d = this.outline[i] ?? (this.outline[i] = new Dashes());
      if (!d.group.parent) this.root.add(d.group);
      d.colour(ok ? GOOD : CORAL);
      const box = legBox(l), wide = { ...box, w: box.w + (DIR[l.dir][0] ? 0 : 0.16), d: box.d + (DIR[l.dir][0] ? 0.16 : 0) };
      // The footprint on the deck, so it is plain where the ramp will reach.
      d.draw(corners(wide).map((p) => new Vector3(p.x, 0.025, p.z)), true, 0.05, 0.2, 0.09);
    });
  }
  frame(): void {
    this.refresh();
    const w = this.bench.world;
    if (!w) return;
    for (const k of this.knobs) {
      const p = w.toWorld(this.bench.house.id, k.at.x, k.at.y, k.at.z), a = w.toScreen(p), b = w.toScreen(p.clone().setY(p.y + 0.5)), perMetre = Math.max(8, Math.hypot(a.x - b.x, a.y - b.y) / 0.5);
      k.grip.at(k.at, k.dir, 13 / perMetre, k === this.held);
    }
  }
  /** Start pulling a handle if one is under the finger; a hoist can be taken anywhere on its body. */
  grab(x: number, y: number, body: boolean): AccessDrag | null {
    const w = this.bench.world;
    if (!w) return null;
    let best: Knob | null = null, near = REACH;
    for (const k of this.knobs) { const s = w.toScreen(w.toWorld(this.bench.house.id, k.at.x, k.at.y, k.at.z)), far = Math.hypot(s.x - x, s.y - y); if (s.visible && far < near) { near = far; best = k; } }
    if (!best && body) best = this.knobs.find((k) => k.kind === 'slide') ?? null;
    if (!best) return null;
    this.held = best;
    return new AccessDrag(this.bench, this, best.kind, best.leg, best.at.clone(), x, y);
  }
  dispose(): void { this.outline.forEach((d) => d.dispose()); this.knobs.forEach((k) => k.grip.dispose()); this.root.removeFromParent(); }
}

let drags = 0;
export class AccessDrag implements Drag {
  private merge = `access-${++drags}-${Date.now()}`;
  private offset: Point = { x: 0, z: 0 };
  private changedIt = false;
  constructor(private bench: Bench, private tool: AccessTool, private kind: Knob['kind'], private leg: number, private at: Vector3, x: number, y: number) {
    const p = bench.sight(x, y)?.at(at.y);
    if (p) this.offset = { x: at.x - p.x, z: at.z - p.z };
  }
  move(x: number, y: number, free: boolean): void {
    const { bench, tool } = this, a = tool.access, p = bench.sight(x, y)?.at(this.at.y), h = bench.house, snap = bench.game.store.state.settings.snap && !free;
    if (!a || !p) return;
    const to = { x: p.x + this.offset.x, z: p.z + this.offset.z };
    let next = a;
    if (this.kind === 'leg') { const r = pullLeg(h, a, this.leg, to, !snap); next = r.access; if (r.leg !== this.leg) { this.leg = r.leg; this.offset = { x: 0, z: 0 }; } }
    else if (this.kind === 'width') { const [sx, sz] = DIR[turnSide(a.dir, -1)], wide = Math.abs((to.x - a.x) * sx + (to.z - a.z) * sz) * 2, w = Math.min(WIDTH.max, Math.max(WIDTH.min, wide)); next = { ...a, width: snap ? Math.round(w * 10) / 10 : Math.round(w * 100) / 100 }; }
    else { const door = doorOf(a, raisedDoors(h)); if (door) next = slideHoist(h, a, door, to, snap); }
    if (JSON.stringify(next) === JSON.stringify(a)) return;
    const r = bench.game.store.dispatch('access.set', { house: h.id, access: next }, { merge: this.merge });
    if (!r.ok) return;
    this.changedIt = true;
    if (tool.held) tool.held = { ...tool.held, leg: this.leg };
    bench.game.bus.emit('access.notch', { house: h.id, id: a.id });
    tool.refresh(); bench.changed();
  }
  frame(): void {}
  label(): DragLabel | null {
    const { world, house } = this.bench, a = this.tool.access, k = this.tool.held;
    if (!world || !a || !k) return null;
    const r = judgeAccess(house, a), p = world.toScreen(world.toWorld(house.id, k.at.x, k.at.y, k.at.z));
    const length = accessLegs(house, a).filter((l) => l.kind === 'slope')[this.leg], metres = length && Math.abs(length.b.x - length.a.x) + Math.abs(length.b.z - length.a.z);
    // Above the finger, where it covers the house and not the ramp being drawn.
    return { title: this.kind === 'width' ? `${a.width.toFixed(1)} m wide` : this.kind === 'slide' ? 'Hoist' : `${metres?.toFixed(1)} m long`, text: r.text, ok: r.ok, x: p.x - 40, y: p.y - 120 };
  }
  drop(): void { this.tool.held = null; this.bench.changed(); }
  /** A lost finger puts the ramp back how it was. */
  cancel(): void { if (this.changedIt) this.bench.game.store.undo(); this.drop(); }
}
