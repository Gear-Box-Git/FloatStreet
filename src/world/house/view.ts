import { Box3, Group, Matrix4, Object3D, Ray, Vector3, type Camera, type Intersection, type Raycaster } from 'three';
import { itemDrawers, type ArtService } from '@/art/contracts';
import { PLINTH, WALL_H, WALL_T, type HouseLayout } from '@/build/contracts';
import { deriveLayout, roomFloorY, roomToHouse, turnSide } from '@/build/layout';
import type { Game } from '@/core/game';
import type { House, Id, PlacedItem, Room, Side } from '@/core/types';
import { items as itemDefs } from '@/data/defs';
import type { CutMode, HouseView } from '../contracts';
import { drawPole, Flag } from './flag';
import { FULL, IndoorMaterials } from './materials';
import { Mesher, type Pick } from './mesher';
import { buildAccess, buildHoistPlatform, buildRaft } from './raft';
import { buildShell, storeysOf } from './shell';
import { buildInside, isOutside, LOW_H, NEAR_H, SLOT_BEHIND, SLOT_INNER, SLOT_OF, slotOf } from './walls';

/** 0 = down on the deck, 1 = level with the door. */
const hoists = new Map<Id, number>();
/** Move a house's hoist platform. Whoever rides it sets this every frame. */
export function setHoist(houseId: Id, height: number): void { hoists.set(houseId, Math.min(1, Math.max(0, height))); }
export const hoistHeight = (houseId: Id): number => hoists.get(houseId) ?? 0;

interface Piece { deps: unknown[]; mesher: Mesher; ids: Set<Id> }
type RoomItems = { floor: PlacedItem[]; hung: PlacedItem[] };
const NORMAL: Record<Side, [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
const SIDES: Side[] = ['n', 'e', 's', 'w'];
const same = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((v, i) => v === b[i]);

export class BuiltHouse implements HouseView {
  readonly group = new Group();
  readonly id: Id;
  private art: ArtService;
  private indoor: IndoorMaterials;
  private pieces = new Map<string, Piece>();
  private lifts = new Map<Id, Group>();
  private flag: Flag;
  private flagIn = 0;
  private cut: CutMode = 'closed';
  private level: 0 | 1 = 0;
  private hidden = new Set<Id>();
  private near: Record<Side, boolean> = { n: false, e: false, s: true, w: false };
  private layoutOf: { rooms: unknown; hidden: string; house: House; layout: HouseLayout } | null = null;
  private itemsOf: { items: unknown; rooms: unknown; byRoom: Map<Id, RoomItems>; deck: PlacedItem[]; roof: PlacedItem[] } | null = null;

  constructor(private house: House, private game: Game) {
    this.id = house.id;
    this.art = game.services.get('art');
    this.indoor = new IndoorMaterials(this.art);
    this.indoor.uniforms.warm.value = 0.16;
    this.flag = new Flag(house);
    this.group.name = `house ${house.id}`;
    this.group.add(this.flag.mesh, this.picker());
    this.refresh();
  }

  sync(house: House): void {
    if (house === this.house) return;
    this.house = house;
    this.refresh();
  }

  setCut(mode: CutMode, level: 0 | 1 = 0): void {
    if (mode === this.cut && level === this.level) return;
    // Walls start tall and sink, so opening a house reads as one move.
    if (mode === 'open' && this.cut === 'closed') this.indoor.uniforms.cuts.value.fill(WALL_H, 1);
    this.cut = mode; this.level = level;
    this.refresh();
  }

  setHidden(id: Id, hidden: boolean): void {
    if (this.hidden.has(id) === hidden) return;
    if (hidden) this.hidden.add(id); else this.hidden.delete(id);
    if (this.house.items[id]) { for (const p of this.pieces.values()) if (p.ids.has(id)) p.mesher.hide(id, hidden); } else this.refresh();
  }

  update(dt: number, camera: Camera, _night: number): void {
    this.flag.update(dt);
    if ((this.flagIn -= dt) <= 0) { this.flagIn = 0.5; this.flag.show(this.game.services.find('sim')?.flagOf(this.id) ?? 'sun'); }
    for (const g of this.lifts.values()) g.position.y = hoistHeight(this.id) * PLINTH;
    if (this.cut === 'open') this.lowerWalls(dt, camera);
  }

  private look = new Vector3();
  private turn = new Matrix4();
  private lowerWalls(dt: number, camera: Camera): void {
    camera.getWorldDirection(this.look).transformDirection(this.turn.copy(this.group.matrixWorld).invert());
    const flat = Math.hypot(this.look.x, this.look.z) || 1, cuts = this.indoor.uniforms.cuts.value, ease = 1 - Math.exp(-dt * 8);
    const move = (slot: number, to: number) => {
      const from = Math.min(cuts[slot], WALL_H), v = from + (to - from) * ease;
      cuts[slot] = Math.abs(v - to) > 0.004 ? v : to >= WALL_H ? FULL : to;
    };
    for (const s of SIDES) {
      const facing = -(NORMAL[s][0] * this.look.x + NORMAL[s][1] * this.look.z) / flat;
      // A little slack stops a wall bobbing up and down when the camera rests right on the edge.
      this.near[s] = facing > (this.near[s] ? 0.08 : 0.18);
      move(SLOT_OF[s], this.near[s] ? NEAR_H : WALL_H);
      move(SLOT_OF[s] + SLOT_BEHIND, this.near[s] ? NEAR_H : LOW_H);
    }
    move(SLOT_INNER, LOW_H);
  }

  /* ---------- Building only what is needed ---------- */
  private refresh(): void {
    const { house, layout } = this.shape(), x = house.exterior, sorted = this.sorted(house), show = new Set<string>();
    const need = (name: string, deps: unknown[], build: (m: Mesher) => void, inside = false, cuttable = false) => {
      show.add(name);
      const hit = this.pieces.get(name);
      if (hit && same(hit.deps, deps)) { hit.mesher.group.visible = true; return; }
      hit?.mesher.dispose();
      const mesher = new Mesher(this.art, inside ? this.indoor : null, cuttable), ids = new Set<Id>();
      this.drawnIds = ids;
      build(mesher);
      this.group.add(mesher.finish());
      this.pieces.set(name, { deps, mesher, ids });
      for (const id of this.hidden) if (ids.has(id)) mesher.hide(id, true);
    };
    const open = this.cut === 'open', level: 0 | 1 = open && this.level === 1 && Object.values(house.rooms).some((r) => r.level === 1) ? 1 : 0;
    need('raft', [house.rooms, house.raft, house.access, x.deck, x.deckLook, x.hullLook, x.railing, x.railingLook], (m) => { buildRaft(m, house); drawPole(m, house); });
    need('access', [house.access], (m) => buildAccess(m, house));
    need('deck', sorted.deck, (m) => { for (const it of sorted.deck) this.item(m, it, null, 0); });
    if (!open || level === 1) need(open ? 'shell under' : 'shell', [house.rooms, house.raft, house.access, x], (m) => buildShell(m, this.art, house, layout, open ? 'ground' : 'roof'));
    if (!open && sorted.roof.length) { const t = storeysOf(house); need('roof items', [...sorted.roof, house.rooms], (m) => { for (const it of sorted.roof) this.item(m, it, null, (t.upper.empty ? t.groundTop : t.upperTop) + 0.09); }); }
    if (open) {
      const rooms = Object.values(house.rooms).filter((r) => r.level === level), hung = rooms.flatMap((r) => (sorted.byRoom.get(r.id)?.hung ?? []).map((it) => ({ it, r })));
      need(`inside ${level}`, [house.rooms, x.siding, x.sidingLook, ...hung.map((h) => h.it)], (m) => {
        buildInside(m, this.art, house, layout, level);
        for (const { it, r } of hung) this.hung(m, it, r, house, layout);
      }, true, true);
      for (const r of rooms) {
        const list = sorted.byRoom.get(r.id)?.floor ?? [];
        need(`room ${r.id}`, [`${r.def} ${r.x} ${r.z} ${r.rot} ${r.level} ${r.raised}`, ...list], (m) => { for (const it of list) this.item(m, it, r, roomFloorY(r)); }, true);
      }
    }
    for (const [name, p] of this.pieces) {
      if (show.has(name)) continue;
      p.mesher.group.visible = false;
      if (name.startsWith('room ') && !house.rooms[name.slice(5)]) { p.mesher.dispose(); this.pieces.delete(name); }
    }
    this.hoist(house);
    this.flag.move(house);
  }
  private drawnIds = new Set<Id>();

  private hoist(house: House): void {
    for (const [id, g] of this.lifts) if (house.access[id] !== g.userData.access) { (g.userData.mesher as Mesher).dispose(); g.removeFromParent(); this.lifts.delete(id); }
    for (const a of Object.values(house.access)) {
      if (a.kind !== 'hoist' || this.lifts.has(a.id)) continue;
      const g = new Group(), mesher = new Mesher(this.art, null);
      buildHoistPlatform(mesher, a); g.add(mesher.finish()); g.userData = { access: a, mesher }; g.position.y = hoistHeight(this.id) * PLINTH;
      this.group.add(g); this.lifts.set(a.id, g);
    }
  }

  /** The house as drawn: a room on the crane is left out, so its neighbours close up behind it. */
  private shape(): NonNullable<BuiltHouse['layoutOf']> {
    const gone = [...this.hidden].filter((id) => !this.house.items[id]), hidden = gone.sort().join();
    const was = this.layoutOf;
    if (was && was.rooms === this.house.rooms && was.hidden === hidden) {
      if (was.house.rooms === this.house.rooms) was.house = this.house; else if (was.house !== this.house) was.house = { ...this.house, rooms: was.house.rooms };
      return was;
    }
    const house = gone.some((id) => this.house.rooms[id] || Object.values(this.house.rooms).some((r) => r.openings[id])) ? { ...this.house, rooms: Object.fromEntries(Object.entries(this.house.rooms).filter(([id]) => !this.hidden.has(id))) } : this.house;
    const layout = deriveLayout(house);
    for (const w of layout.walls) w.openings = w.openings.filter((o) => !this.hidden.has(o.id));
    return (this.layoutOf = { rooms: this.house.rooms, hidden, house, layout });
  }

  private sorted(house: House) {
    const was = this.itemsOf;
    if (was && was.items === house.items && was.rooms === house.rooms) return was;
    const byRoom = new Map<Id, RoomItems>(), deck: PlacedItem[] = [], roof: PlacedItem[] = [];
    for (const it of Object.values(house.items)) {
      if (it.at.kind === 'deck') deck.push(it); else if (it.at.kind === 'roof') roof.push(it); else {
        const room = house.rooms[it.at.id];
        if (!room) continue;
        let r = byRoom.get(room.id);
        if (!r) byRoom.set(room.id, (r = { floor: [], hung: [] }));
        (it.wall ? r.hung : r.floor).push(it);
      }
    }
    return (this.itemsOf = { items: house.items, rooms: house.rooms, byRoom, deck, roof });
  }

  /* ---------- Furniture ---------- */
  private item(m: Mesher, it: PlacedItem, room: Room | null, floor: number, hung?: { slot: number }): void {
    const def = itemDefs.find(it.def);
    if (!def || !itemDrawers.has(it.def)) return;
    let rot = it.rot, x = it.x, z = it.z;
    const size = def.sizeFor?.(it.look.shape) ?? def.size;
    if (hung) { const side = it.wall!, away = WALL_T / 2 + 0.002; if (Math.min(Math.abs(side === 'n' ? z : side === 'w' ? x : 9), side === 's' || side === 'e' ? 0 : 9) < 0.05) { x += Math.sin(rot) * away; z += Math.cos(rot) * away; } }
    if (room) { const p = roomToHouse(room, x, z); x = p.x; z = p.z; rot += p.rot; }
    const y = floor + it.y, mat = new Matrix4().makeRotationY(rot).setPosition(x, y, z);
    if (hung) m.cut = [hung.slot, floor, -1, 0];
    this.drawnIds.add(it.id);
    m.pick({ kind: 'item', id: it.id, ...(room ? { room: room.id } : {}) }, Math.max(size.w, size.d) < 0.75);
    const { parts } = this.art.drawItem(it.def, it.look);
    for (const p of parts) m.part(p, mat, hung ? { foot: Math.max(LOW_H + 0.05, it.y + size.h / 2) } : {});
    if (hung || def.mount === 'ceiling' || def.mount === 'wall') return;
    const rug = def.mount === 'rug', top = it.y > 0.03;
    if (rug) m.footShade(x, y + 0.005, z, size.w, size.d, rot, 0.05, 0.35);
    else if (top) m.footShade(x, y + 0.004, z, size.w * 0.8, size.d * 0.8, rot, 0.05, 0.4);
    else {
      const solid = solidity(parts, size.w * size.d);
      // Above rugs, below anyone's ankles.
      m.footShade(x, y + 0.026, z, size.w * 0.94, size.d * 0.94, rot, 0.2, 0.34 + 0.3 * solid);
      if (solid > 0.3) m.footShade(x, y + 0.024, z, size.w, size.d, rot, 0.06, 0.4);
    }
  }
  private hung(m: Mesher, it: PlacedItem, room: Room, house: House, layout: HouseLayout): void {
    const side = turnSide(it.wall!, room.rot), p = roomToHouse(room, it.x, it.z), flip: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };
    const seg = layout.walls.find((w) => w.level === room.level && ((w.room === room.id && w.side === side) || (w.other === room.id && w.side === flip[side])) && (side === 'n' || side === 's' ? p.x >= w.x0 - 0.01 && p.x <= w.x1 + 0.01 : p.z >= w.z0 - 0.01 && p.z <= w.z1 + 0.01));
    if (!seg || seg.kind === 'open') return this.item(m, it, room, roomFloorY(room), { slot: SLOT_INNER });
    this.item(m, it, room, roomFloorY(room), { slot: isOutside(house, seg) ? slotOf(house, seg) : SLOT_INNER });
  }

  /* ---------- Picking ---------- */
  /**
   * One object answers for the whole house. It tests triangles in batches by bounding box and knows
   * which walls are down, so a finger reaches the sofa behind a lowered wall.
   */
  private picker(): Object3D {
    const o = new Object3D(), local = new Ray(), inverse = new Matrix4();
    o.name = 'picker';
    o.userData.pickAt = (i: Intersection & { pick?: Pick }) => i.pick ?? null;
    o.raycast = (caster: Raycaster, hits: Intersection[]) => {
      if (!this.group.visible) return;
      local.copy(caster.ray).applyMatrix4(inverse.copy(this.group.matrixWorld).invert());
      const { w, d } = this.house.raft, middle = new Vector3(w / 2, 3, d / 2);
      if (local.distanceSqToPoint(middle) > (w * w + d * d) / 4 + 60) return;
      const best: Parameters<Mesher['hit']>[2] = { distance: Infinity, pick: null, soft: null };
      for (const p of this.pieces.values()) if (p.mesher.group.visible) p.mesher.hit(local, this.indoor.uniforms.cuts.value, best);
      const lifted = new Ray();
      for (const g of this.lifts.values()) { lifted.copy(local); lifted.origin.y -= g.position.y; (g.userData.mesher as Mesher).hit(lifted, null, best); }
      const cloth = this.flag.bounds(), at = new Vector3();
      const box = local.intersectBox(new Box3(new Vector3(...cloth.min), new Vector3(...cloth.max)), at);
      if (box) { const k = at.distanceTo(local.origin); if (k < best.distance) { best.distance = k; best.pick = { kind: 'flag', id: this.id }; } }
      // A near miss on something small beats whatever is behind it, unless that is also a thing.
      if (best.soft && best.soft.distance < best.distance && best.pick?.kind !== 'item') { best.distance = best.soft.distance; best.pick = best.soft.pick; }
      if (!best.pick) return;
      const point = local.at(best.distance, new Vector3()).applyMatrix4(this.group.matrixWorld), distance = point.distanceTo(caster.ray.origin);
      if (distance < caster.near || distance > caster.far) return;
      hits.push({ distance, point, object: o, pick: best.pick } as Intersection & { pick: Pick });
    };
    return o;
  }

  dispose(): void {
    for (const p of this.pieces.values()) p.mesher.dispose();
    for (const g of this.lifts.values()) (g.userData.mesher as Mesher).dispose();
    this.pieces.clear(); this.lifts.clear(); this.flag.dispose(); this.indoor.dispose(); this.group.removeFromParent();
  }
}

const solids = new WeakMap<object, number>();
/** How much of its footprint a piece fills near the floor: 1 for a chest, near 0 for a table on legs. */
function solidity(parts: ReturnType<ArtService['drawItem']>['parts'], area: number): number {
  let s = solids.get(parts);
  if (s !== undefined) return s;
  s = 0;
  for (const { geometry } of parts) {
    const p = geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) {
      if (p[i + 1] > 0.08 || p[i + 4] > 0.08 || p[i + 7] > 0.08) continue;
      const a = (p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]) - (p[i + 6] - p[i]) * (p[i + 5] - p[i + 2]);
      if (a > 0) s += a / 2;
    }
  }
  s = Math.min(1, s / area); solids.set(parts, s);
  return s;
}
