import { Group, MeshStandardMaterial, Vector3 } from 'three';
import type { ArtService } from '@/art/contracts';
import { newId } from '@/core/util';
import type { Id, PlacedItem, Room, Side, Turn } from '@/core/types';
import { rooms as roomDefs } from '@/data/defs';
import { aimRoom, type RoomAim } from '../aim';
import { DIR, SIDE_LIST, type Point } from '../boxes';
import { WALL_H, type DragLabel, type RoomSpot } from '../contracts';
import { roomFloorY, roomRect, turnSide, type Rect } from '../layout';
import { makeRoom } from '../rooms';
import { costFor, roomPrice, WALKWAY } from '../rules';
import { ease, report, type Bench, type Drag } from './bench';
import { CellGrid, CORAL, Dashes, NO, ring, Rope } from './guides';
import { quiet, roomModel } from './roomModel';

const HOVER = 2.4, FALL = 15, SKY = 17;
export const blockName = (def: string) => { const n = roomDefs.get(def).name; return / room$/.test(n) ? n : `${n} block`; };

/** The harbour crane with one furnished room on its hook. */
export class RoomDrag implements Drag {
  readonly id: Id;
  private rot: Turn;
  private aim: RoomAim;
  private centre: Point;
  private grab: Point = { x: 0, z: 0 };
  private started = false;
  private room: Room; private things: PlacedItem[];
  private rig: Rig | null = null;

  constructor(private bench: Bench, private def: string, private furnished: boolean, existing: Id | null, at: { x: number; y: number } | null, spot?: RoomSpot) {
    const h = bench.house, was = existing ? h.rooms[existing] : undefined;
    this.id = existing ?? newId('room');
    this.rot = was?.rot ?? spot?.rot ?? 0;
    if (was) { this.room = was; this.things = Object.values(h.items).filter((i) => i.at.kind === 'room' && i.at.id === existing); }
    else { const made = makeRoom(def, { x: 0, z: 0 }, furnished, this.id); this.room = made.room; this.things = made.items; }
    const from = was ?? spot, size = roomRect({ def, x: 0, z: 0, rot: this.rot });
    const under = at ? bench.sight(at.x, at.y)?.at(was ? roomFloorY(was) : 0) : null;
    this.centre = from ? { x: from.x + size.w / 2, z: from.z + size.d / 2 } : under ?? { x: h.raft.w / 2, z: h.raft.d / 2 };
    if (was && under) this.grab = { x: this.centre.x - under.x, z: this.centre.z - under.z };
    this.aim = spot && !was ? { spot, reason: null } : this.look();
    const { world } = bench, art = bench.game.services.find('art');
    if (world && art) {
      this.rig = new Rig(bench, art, this.room, this.things, this.rot);
      this.rig.begin(this.centre, was ? roomFloorY(was) : HOVER + 1.5);
      bench.hide([this.id], true);
      this.rig.guide(this.rect(), this.floorY(), true, this.cells());
    }
    bench.game.bus.emit('crane.lift', { house: h.id, room: this.id });
  }
  private get isNew(): boolean { return !this.bench.house.rooms[this.id]; }
  private look(): RoomAim {
    const a = aimRoom(this.bench.house, this.def, this.rot, this.centre, this.isNew ? undefined : this.id), s = this.bench.game.store.state;
    if (this.isNew && !a.reason && s.shells < costFor(s, this.bench.house.id, roomPrice(this.def, this.furnished))) return { ...a, reason: 'You need a few more shells.' };
    return a;
  }
  private rect(): Rect { return roomRect({ def: this.def, ...this.aim.spot }); }
  private floorY(): number { return roomFloorY(this.aim.spot); }
  /** Deck, or roof when it is going upstairs, that is free for this room. */
  private cells(): Point[] {
    const h = this.bench.house, up = this.aim.spot.level === 1, out: Point[] = [];
    const inside = (level: 0 | 1, x: number, z: number) => Object.values(h.rooms).some((r) => { const q = roomRect(r); return r.level === level && r.id !== this.id && x >= q.x && x < q.x + q.w && z >= q.z && z < q.z + q.d; });
    for (let x = 0; x < h.raft.w; x++) for (let z = 0; z < h.raft.d - WALKWAY; z++) if (up ? inside(0, x, z) && !inside(1, x, z) : !inside(0, x, z)) out.push({ x, z });
    return out;
  }

  move(x: number, y: number): void {
    const s = this.bench.sight(x, y);
    if (!s) return;
    this.started = true;
    const was = this.isNew ? undefined : this.bench.house.rooms[this.id], p = s.at(was ? roomFloorY(was) : 0);
    this.centre = { x: p.x + this.grab.x, z: p.z + this.grab.z };
    this.refresh();
  }
  private refresh(): void {
    this.aim = this.look();
    this.rig?.guide(this.rect(), this.floorY(), !this.aim.reason, this.cells());
    this.bench.changed();
  }
  rotate(): void {
    this.rot = ((this.rot + 1) % 4) as Turn;
    this.rig?.turn(this.rot);
    this.refresh();
  }
  frame(dt: number): void {
    const r = this.rect(), k = this.aim.reason ? 0 : 0.7;
    // Lean towards the cells it will land on, but stay with the finger.
    this.rig?.hover(this.centre.x + (r.x + r.w / 2 - this.centre.x) * k, this.floorY() + HOVER, this.centre.z + (r.z + r.d / 2 - this.centre.z) * k, dt);
  }
  label(): DragLabel | null {
    const w = this.bench.world;
    if (!w) return null;
    const r = this.rect(), p = w.toScreen(w.toWorld(this.bench.house.id, r.x + r.w * 0.55, this.floorY(), r.z + r.d)), { spot, reason } = this.aim;
    const lowered = this.room.raised && !spot.raised && !this.isNew;
    return { title: blockName(this.def), text: reason ?? (spot.level ? 'Let go to set it upstairs' : lowered ? 'Let go to set it on the deck' : 'Let go to drop it in'), ok: !reason, x: p.x, y: p.y + 16 };
  }

  drop(): void {
    const { bench } = this, h = bench.house, { spot, reason } = this.aim, fresh = this.isNew;
    const was = fresh ? null : h.rooms[this.id];
    if (reason) { bench.say(reason); bench.game.bus.emit('ui.tap', { kind: 'error' }); this.putBack(); return; }
    if (was && was.x === spot.x && was.z === spot.z && was.rot === spot.rot && was.level === spot.level && was.raised === spot.raised) { this.putBack(); return; }
    const r = fresh ? bench.game.store.dispatch('room.add', { house: h.id, def: this.def, furnished: this.furnished, id: this.id, ...spot }) : bench.game.store.dispatch('room.move', { house: h.id, room: this.id, ...spot });
    if (!report(bench, r)) { this.putBack(); return; }
    bench.select({ kind: 'room', house: h.id, id: this.id });
    this.land(this.rect(), this.floorY());
  }
  private land(r: Rect, y: number): void {
    const { bench, id } = this, house = bench.house.id, down = () => bench.game.bus.emit('crane.drop', { house, room: id });
    if (!this.rig) { down(); return; }
    bench.hide([id], true);
    this.rig.fall(r.x + r.w / 2, y, r.z + r.d / 2, down, () => bench.hide([id], false));
  }
  /** Back where it came from; a new room goes up and away. */
  private putBack(): void {
    const { bench, id } = this, was = this.isNew ? null : bench.house.rooms[id];
    if (was) { if (this.rot !== was.rot) this.rig?.turn(was.rot); this.land(roomRect(was), roomFloorY(was)); return; }
    bench.game.bus.emit('crane.away', { house: bench.house.id, room: id });
    bench.hide([id], false);
    this.rig?.leave();
  }
  cancel(): void { this.putBack(); }
  get moved(): boolean { return this.started; }
}

/** Everything you see: the block, four cables, the cell grid and the dashed outline. */
class Rig {
  private root = new Group(); private block = new Group(); private marks = new Group();
  private dashes = new Dashes(); private grid = new CellGrid();
  private cable = new MeshStandardMaterial({ color: '#2a3034', roughness: 0.6 });
  private ropes: Rope[] = [];
  private model: { group: Group; dispose(): void };
  private at = new Vector3(); private speed = new Vector3(); private tilt = { x: 0, z: 0, vx: 0, vz: 0 };
  private yaw = 0; private yawTo = 0; private ropeLift = 0; private low: Set<Side>; private calm: boolean;
  private far = 1;

  constructor(private bench: Bench, private art: ArtService, private room: Room, private things: PlacedItem[], private rot: Turn) {
    this.calm = bench.game.store.state.settings.reduceMotion;
    this.low = this.nearSides(rot);
    this.model = roomModel(art, room, things, this.low);
    this.yaw = this.yawTo = (rot * Math.PI) / 2;
    this.block.add(quiet(this.model.group));
    for (let i = 0; i < 4; i++) { const r = new Rope(this.cable, 0.022); this.ropes.push(r); this.root.add(r.mesh); }
    this.marks.add(this.dashes.group, this.grid.mesh);
    this.root.add(this.block, this.marks);
    // Hang the whole rig in the house's own space, so tilted or bobbing rafts carry it along.
    (bench.world!.house(bench.house.id)?.group ?? bench.world!.scene).add(this.root);
  }
  /** The room's own sides that face the camera. Those drop to a kerb so you can see in. */
  private nearSides(rot: Turn): Set<Side> {
    const w = this.bench.world!, h = this.bench.house, mid = { x: h.raft.w / 2, z: h.raft.d / 2 }, eye = w.toHouse(h.id, w.rig.camera.position.clone());
    return new Set(SIDE_LIST.filter((s) => { const [dx, dz] = DIR[turnSide(s, rot)]; return dx * (eye.x - mid.x) + dz * (eye.z - mid.z) > 0; }));
  }
  begin(c: Point, y: number): void { this.at.set(c.x, y, c.z); this.place(); }
  turn(rot: Turn): void {
    this.yawTo += (((rot - this.rot + 4) % 4) * Math.PI) / 2; this.rot = rot;
    const low = this.nearSides(rot);
    this.block.remove(this.model.group); this.model.dispose();
    this.model = roomModel(this.art, this.room, this.things, this.low = low);
    this.block.add(quiet(this.model.group));
  }
  guide(r: Rect, y: number, ok: boolean, cells: Point[]): void {
    this.dashes.colour(ok ? CORAL : NO);
    this.dashes.draw(ring(r, y + 0.03, 0.08), true, 0.12, 0.44, 0.2);
    this.grid.draw(cells, r, y + 0.018);
  }
  hover(x: number, y: number, z: number, dt: number): void {
    const before = this.at.clone();
    this.at.set(ease(this.at.x, x, dt, 11), ease(this.at.y, y, dt, 7), ease(this.at.z, z, dt, 11));
    this.sway(before, dt); this.place();
  }
  /** A slow pendulum pushed by however fast the block changes speed. */
  private sway(before: Vector3, dt: number): void {
    if (dt <= 0) return;
    this.yaw = ease(this.yaw, this.yawTo, dt, 12);
    const v = this.at.clone().sub(before).divideScalar(dt), push = v.clone().sub(this.speed).divideScalar(dt);
    this.speed.copy(v);
    if (this.calm) return;
    const t = this.tilt, clampTo = (n: number) => Math.max(-0.11, Math.min(0.11, n));
    for (let left = dt; left > 0; left -= 1 / 60) {
      const h = Math.min(left, 1 / 60);
      t.vx += (-26 * t.x - 2.6 * t.vx - push.z * 0.02) * h; t.vz += (-26 * t.z - 2.6 * t.vz + push.x * 0.02) * h;
      t.x = clampTo(t.x + t.vx * h); t.z = clampTo(t.z + t.vz * h);
    }
  }
  private place(): void {
    const { w, d } = roomDefs.get(this.room.def), b = this.block;
    // Turn about the hook high above, so the floor swings further than the wall tops.
    b.position.set(this.at.x + Math.sin(this.tilt.z) * 3, this.at.y, this.at.z - Math.sin(this.tilt.x) * 3);
    b.rotation.set(this.tilt.x, this.yaw, this.tilt.z);
    b.updateWorldMatrix(true, false);
    const inv = this.root.matrixWorld.clone().invert();
    ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).forEach(([i, j], k) => {
      const sides: Side[] = [i < 0 ? 'w' : 'e', j < 0 ? 'n' : 's'], tall = sides.some((s) => !this.low.has(s));
      const foot = new Vector3((i * w) / 2, (tall ? WALL_H : 0.3) - 0.02, (j * d) / 2).applyMatrix4(b.matrixWorld).applyMatrix4(inv), rx = foot.x - this.at.x, rz = foot.z - this.at.z;
      const top = new Vector3(this.at.x + rx * 0.35, this.at.y + SKY + this.ropeLift, this.at.z + rz * 0.35);
      foot.y += this.ropeLift;
      this.ropes[k].between(foot, top);
    });
  }
  fall(x: number, y: number, z: number, touch: () => void, done: () => void): void {
    let v = 0, bounced = false;
    this.marks.visible = false;
    this.bench.animate((dt) => {
      const before = this.at.clone();
      this.at.x = ease(this.at.x, x, dt, 16); this.at.z = ease(this.at.z, z, dt, 16);
      this.tilt.x = ease(this.tilt.x, 0, dt, 12); this.tilt.z = ease(this.tilt.z, 0, dt, 12); this.tilt.vx = this.tilt.vz = 0;
      this.yaw = ease(this.yaw, this.yawTo, dt, 16);
      // Come down only once it is over the spot, so it never slides through a neighbour.
      if (Math.hypot(this.at.x - x, this.at.z - z) < 0.25 || bounced) v -= FALL * dt;
      this.at.y = before.y + v * dt;
      if (bounced) this.ropeLift += dt * 22;
      if (this.at.y <= y) {
        this.at.y = y;
        if (!bounced) { bounced = true; touch(); v = this.calm ? 0 : 1.15; this.at.x = x; this.at.z = z; } else v = 0;
      }
      this.place();
      if (!bounced || this.ropeLift < 9) return true;
      done(); this.dispose();
      return false;
    });
  }
  leave(): void {
    this.marks.visible = false;
    let v = 2;
    this.bench.animate((dt) => { v += dt * 26; this.at.y += v * dt; this.far -= dt; this.place(); if (this.far > 0.1) return true; this.dispose(); return false; });
  }
  dispose(): void { this.root.removeFromParent(); this.model.dispose(); this.dashes.dispose(); this.grid.dispose(); this.cable.dispose(); }
}
