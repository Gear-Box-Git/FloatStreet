import { AdditiveBlending, Box3, BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Points, PointsMaterial, Vector3, type Camera, type Intersection, type Raycaster } from 'three';
import type { ArtService, Kit, PartOptions } from '@/art/contracts';
import type { House, Id } from '@/core/types';
import { rng } from '@/core/util';
import { look } from '@/data/palette';
import { BERTHS, GANGWAY_W, GAP, JETTY_Y, MAX_RAFT, WALKWAYS, berthRect, isLocked, type Berth, type Walkway } from './berths';
import type { Daylight } from './daylight';
import { Far } from './far';
import { Mesher } from './house/mesher';
import { barrel, bench, bollard, crate, dinghy, ferryArch, lampPost, lobsterPot, noticeBoard, planter, ringStand, ropeCoil, shelter, stall, swag, wire } from './props';
import { signs, type Sign } from './signs';

const PLANKS = ['#c98d54', '#bd7d45', '#d49a62', '#b87a44', '#cb8a4c', '#c08450'];
const POST: PartOptions = { surface: 'wood', colour: '#5a3524' };
const CAP: PartOptions = { surface: 'paint', colour: '#f1efe8', round: 0.03 };
type Vec = [number, number, number];
const POLE_H = 3.9;
type State = 'taken' | 'free' | 'locked' | 'site';

/** Jetties, quay, gangways, buoys and the strings of bulbs. */
export class Harbour {
  readonly group = new Group();
  /** Soft halos round the bulbs. Kept out of the water's mirror. */
  readonly halos: Points;
  /** Tops of the poles, where lamp light comes from after dark. */
  readonly lamps: Vector3[] = [];
  private bulbs: InstancedMesh; private bulbInk = new MeshBasicMaterial({ color: '#fff' });
  private far: Far;
  /** Gangways, buoys and piles: made again when a house comes or goes. */
  private afloat: Group | null = null; private shown = '';
  private solid: { box: Box3; id: Id }[] = []; private loose: { box: Box3; id: Id }[] = [];
  private houses: House[] = []; private unlocks: Readonly<Record<string, true>> = {}; private bare: readonly Id[] = [];

  constructor(private art: ArtService) {
    const at: Vector3[] = [], posts: Vector3[] = [], boards: Sign[] = [];
    for (const w of WALKWAYS) {
      this.group.add(this.build((k) => {
        if (w.id === 'quay') { quay(k, w); this.dress(k, w, boards, posts); } else jetty(k, w);
        this.lights(k, w, at);
        if (w.id === 'quiet') quietLamps(k, w, posts);
      }));
      this.solid.push({ box: new Box3(new Vector3(w.x0, JETTY_Y - 0.4, w.z0), new Vector3(w.x1, JETTY_Y, w.z1)), id: w.id });
    }
    this.lamps.push(...posts);
    this.group.add(signs(boards), this.picker());
    this.bulbs = new InstancedMesh(new IcosahedronGeometry(0.056, 0), this.bulbInk, at.length);
    const m = new Matrix4(); at.forEach((p, i) => this.bulbs.setMatrixAt(i, m.makeTranslation(p)));
    const dots = new BufferGeometry(); dots.setAttribute('position', new Float32BufferAttribute([...at, ...posts].flatMap((p) => [p.x, p.y, p.z]), 3));
    this.halos = new Points(dots, new PointsMaterial({ size: 0.95, map: softDot(), color: '#ffb766', transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0 }));
    this.halos.visible = false; this.halos.raycast = () => {};
    this.far = new Far(art);
    this.group.add(this.bulbs, this.halos, this.far.group);
    this.bulbs.raycast = () => {};
    this.setHouses([]);
  }
  /** Everything drawn here becomes one mesh. */
  private build(draw: (k: Kit) => void): Group {
    const k = this.art.kit(look('oak', 'white', 'navy')), m = new Mesher(this.art, null, false, true, 34), still = new Matrix4();
    draw(k);
    for (const p of k.finish().parts) m.part(p, still);
    const g = m.finish();
    g.traverse((c) => { c.matrixAutoUpdate = false; c.updateMatrix(); });
    return g;
  }
  /** Fingers go through a few boxes, which is quicker than thousands of planks and says which mooring was meant. */
  private picker(): Mesh {
    const o = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ visible: false })), at = new Vector3();
    o.name = 'jetties';
    o.userData.pickAt = (i: Intersection & { berth?: Id }) => ({ kind: 'jetty', id: i.berth });
    o.raycast = (caster: Raycaster, hits: Intersection[]) => {
      for (const { box, id } of [...this.solid, ...this.loose]) {
        if (!caster.ray.intersectBox(box, at)) continue;
        const distance = at.distanceTo(caster.ray.origin);
        if (distance > caster.near && distance < caster.far) hits.push({ distance, point: at.clone(), object: o, berth: id } as Intersection & { berth: Id });
      }
    };
    return o;
  }

  /** Gangways reach occupied berths; the others show whether anyone may tie up there. */
  setHouses(houses: House[], unlocks = this.unlocks): void {
    this.houses = houses; this.unlocks = unlocks;
    const taken = new Set(houses.map((h) => h.berth));
    const states = Object.values(BERTHS).map((b): [Berth, State] => [b, taken.has(b.id) ? 'taken' : b.site ? 'site' : isLocked(b, unlocks) ? 'locked' : 'free']), key = [...states.map(([b, s]) => b.id + s), ...this.bare].join();
    if (key === this.shown) return;
    this.shown = key;
    if (this.afloat) { this.afloat.traverse((c) => { if (c instanceof Mesh) c.geometry.dispose(); }); this.group.remove(this.afloat); }
    const boards: Sign[] = []; this.loose = [];
    this.afloat = this.build((k) => {
      for (const [b, s] of states) {
        if (this.bare.includes(b.id)) continue;
        if (s === 'taken') plankway(k, b); else if (s === 'free') moorings(k, b); else if (s === 'locked') closed(k, b, boards); else piles(k, b, boards);
        const x = (b.x + b.jetty.x) / 2, z = (b.z + b.jetty.z) / 2, along = b.edge === 's' ? [GANGWAY_W / 2, GAP / 2] : [GAP / 2, GANGWAY_W / 2];
        if (s === 'taken') this.loose.push({ box: new Box3(new Vector3(x - along[0], JETTY_Y - 0.15, z - along[1]), new Vector3(x + along[0], JETTY_Y, z + along[1])), id: b.id });
      }
    });
    if (boards.length) this.afloat.add(signs(boards));
    this.group.add(this.afloat);
  }
  /** Leave these moorings empty for now: a tow draws their gangways itself, going up and down. */
  setBare(berths: readonly Id[]): void { this.bare = berths; this.setHouses(this.houses); }
  setUnlocks(unlocks: Readonly<Record<string, true>>): void { this.setHouses(this.houses, unlocks); }
  setNight(night: number, day?: Daylight, camera?: Camera): void {
    const lit = Math.min(1, Math.max(0, (night - 0.3) / 0.4));
    this.bulbInk.color.set('#efe6d2').lerp(LIT, lit);
    (this.halos.material as PointsMaterial).opacity = lit * 0.5; this.halos.visible = lit > 0.01;
    if (day) this.far.set(day, camera);
  }

  /** Poles and bulbs along one jetty. The quiet finger has lamp posts instead. */
  private lights(k: Kit, w: Walkway, bulbs: Vector3[]): void {
    const string = (a: Vec, b: Vec, sag: number) => {
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(6, Math.round(len / 0.72)), pts: Vec[] = [];
      for (let i = 0; i <= n; i++) { const t = i / n; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); }
      for (let i = 0; i < n; i++) wire(k, pts[i], pts[i + 1], 0.011);
      for (let i = 0; i < n; i++) { const p = pts[i], q = pts[i + 1]; bulbs.push(new Vector3((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.075, (p[2] + q[2]) / 2)); }
    };
    const pole = (x: number, z: number): Vec => {
      k.cylinder(0.05, 0.065, POLE_H, [x, JETTY_Y + POLE_H / 2, z], { surface: 'paint', colour: '#3a2c28', sides: 7, round: 0 });
      k.sphere(0.075, [x, JETTY_Y + POLE_H + 0.03, z], { surface: 'metal', colour: '#caa04a' });
      this.lamps.push(new Vector3(x, JETTY_Y + POLE_H - 0.5, z));
      return [x, JETTY_Y + POLE_H - 0.08, z];
    };
    const run = (points: [number, number][], sag: number) => { const tops = points.map((p) => pole(...p)); tops.slice(1).forEach((t, i) => string(tops[i], t, sag)); return tops; };
    const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
    if (w.id === 'main') run(steps(14.2, w.z0, 6).map((z) => [w.x1 - 0.12, z]), 0.95);
    if (w.id === 'west') run(steps(w.z1 - 0.6, w.z0, 3).map((z) => [w.x0 + 0.12, z]), 0.95);
    if (w.id === 'friends') {
      // Wide enough to gather on, so its lights hang down both sides and across.
      const zs = steps(w.z1 - 0.6, w.z0, 5), one = run(zs.map((z) => [w.x0 + 0.12, z]), 0.95), two = run(zs.map((z) => [w.x1 - 0.12, z]), 0.95);
      one.slice(0, -1).forEach((p, i) => string(p, two[i + 1], 0.6));
    }
    if (w.id !== 'quay') return;
    // Every ten metres, however long the quay grows.
    const xs: number[] = []; for (let x = -43 - 10 * Math.floor((-43 - w.x0 - 0.5) / 10); x < w.x1 - 0.5; x += 10) xs.push(x);
    const front = run(xs.map((x) => [x, w.z1 - 0.7]), 1.0), back = run(xs.map((x) => [x, w.z0 + 0.7]), 1.0);
    front.forEach((f, i) => string(f, back[i], 0.75));
  }

  /**
   * What makes the quay look lived in. Kept to two strips along the edges, so the middle stays open
   * for walking, and off the stretch from x -24 to 0, which is Lantern Night's.
   */
  private dress(k: Kit, w: Walkway, boards: Sign[], posts: Vector3[]): void {
    const north = w.z0, south = w.z1;
    // The ferry's end.
    ferryArch(k, -56, north + 0.35, boards); shelter(k, -50.5, north + 1.1, boards); bench(k, -60.6, north + 1.1); planter(k, -62.6, north + 0.6, 1.5, '#e9b93c');
    ringStand(k, -53.6, north + 0.5); posts.push(lampPost(k, -58.4, north + 0.55), lampPost(k, -47.4, north + 0.55));
    barrel(k, -46.4, north + 0.7, '#3f74b5'); crate(k, -45.6, north + 0.75, 0.15);
    // Noor's corner.
    stall(k, -37.6, north + 1.0, boards); planter(k, -40.6, north + 0.6, 1.5); planter(k, -34.4, north + 0.55, 1.3, '#f2dc7a'); planter(k, -29.6, north + 0.55, 1.5); bench(k, -27.3, north + 1.05);
    crate(k, -41.9, north + 0.7, -0.1, 0, 0.62); crate(k, -41.85, north + 0.72, 0.25, 0.46, 0.52);
    // Fishing gear outside Finn's, some of it in use.
    noticeBoard(k, 3.7, north + 0.55, boards); ringStand(k, 8.1, north + 0.5);
    lobsterPot(k, 9.6, north + 0.75, 0.1); lobsterPot(k, 10.55, north + 0.7, -0.15); lobsterPot(k, 10.05, north + 0.74, 0.05, 0.44); ropeCoil(k, 11.6, north + 0.7); barrel(k, 12.5, north + 0.62); barrel(k, 13.2, north + 0.75, '#8a5c34');
    crate(k, 14.4, north + 0.7, 0.3); crate(k, 15.15, north + 0.62, -0.05); crate(k, 14.75, north + 0.68, 0.12, 0.45, 0.54); ropeCoil(k, 16.2, north + 0.8, 0.3, '#5a8f9c');
    // The sunny edge.
    bench(k, 9.5, south - 0.75, true); planter(k, 7.4, south - 0.55, 1.5, '#d98a9a'); planter(k, 11.6, south - 0.55, 1.5, '#f6f4ee'); lobsterPot(k, 14.2, south - 0.7, 0.2); ropeCoil(k, 13.1, south - 0.65, 0.3);
    bench(k, -47, south - 0.75, true); planter(k, -49.2, south - 0.55, 1.5, '#d98a9a'); planter(k, -44.8, south - 0.55, 1.5, '#e9b93c'); ringStand(k, -30.6, south - 0.55); crate(k, -35.2, south - 0.7, 0.2); ropeCoil(k, -36.2, south - 0.65);
    dinghy(k, -38.6, south + 1.15, Math.PI / 2 + 0.05); dinghy(k, -34.4, south + 1.2, Math.PI / 2 - 0.08, '#e2623c', 2.6); dinghy(k, 12.4, south + 1.05, -Math.PI / 2 + 0.04, '#e9b93c');
    for (const [x, b] of [[-38.6, -37.7], [-34.4, -32.7], [12.4, 12.3]]) swag(k, [x + 1.1, 0.5, south + 1], [b, JETTY_Y + 0.2, south - 0.35], 0.12);
  }
  dispose(): void { this.bulbs.dispose(); this.bulbInk.dispose(); (this.halos.material as PointsMaterial).map?.dispose(); this.far.dispose(); }
}
const LIT = new Color('#ffd9a0').multiplyScalar(3.4);

/** Cross planks on two bearers, with a post and white cap at each side every couple of metres. */
function jetty(k: Kit, w: Walkway): void {
  const r = rng(w.x0 * 31 + 977), width = w.x1 - w.x0, cx = (w.x0 + w.x1) / 2, pitch = 0.47;
  for (let z = w.z1 - pitch / 2, i = 0; z > w.z0; z -= pitch, i++) {
    const lift = (i % 2 ? 0.012 : 0) + r() * 0.01;
    k.box([width - 0.06 + r() * 0.08, 0.075, pitch - 0.05], [cx + (r() - 0.5) * 0.05, JETTY_Y - 0.0375 - 0.018 + lift, z], { surface: 'wood', colour: PLANKS[Math.floor(r() * PLANKS.length)], shade: (r() - 0.5) * 0.16, round: 0, rot: [0, (r() - 0.5) * 0.012, 0] });
  }
  for (const s of [-1, 1]) k.box([0.14, 0.2, w.z1 - w.z0], [cx + s * (width / 2 - 0.32), JETTY_Y - 0.21, (w.z0 + w.z1) / 2], { surface: 'wood', colour: '#6b4530', round: 0 });
  const clear = Object.values(BERTHS).filter((b) => b.jetty.x === w.x0 || b.jetty.x === w.x1);
  for (let z = w.z1 - 0.5; z > w.z0 + 0.6; z -= 2.05) for (const s of [-1, 1]) {
    const x = s < 0 ? w.x0 - 0.06 : w.x1 + 0.06;
    // Leave the way open where a gangway lands.
    const gate = clear.find((b) => Math.abs(b.jetty.x - x) < 0.2 && Math.abs(b.z - z) < GANGWAY_W / 2 + 0.16);
    post(k, x, gate ? gate.z + Math.sign(z - gate.z || 1) * (GANGWAY_W / 2 + 0.17) : z, r);
  }
}
function post(k: Kit, x: number, z: number, r: () => number): void {
  const top = JETTY_Y + 0.5 + r() * 0.05;
  k.cylinder(0.115, 0.125, top + 0.9, [x, (top - 0.9) / 2, z], { ...POST, shade: (r() - 0.6) * 0.25, sides: 9, open: true });
  k.lathe([[0.128, 0], [0.135, 0.015], [0.128, 0.07], [0.1, 0.085], [0, 0.085]], [x, top - 0.01, z], { ...CAP, sides: 9 });
}
/** Fewer lights out here, and a seat for looking at nothing. */
function quietLamps(k: Kit, w: Walkway, posts: Vector3[]): void {
  for (const z of [w.z1 - 1.6, w.z1 - 17.2, w.z1 - 32.6, w.z1 - 48]) posts.push(lampPost(k, w.x0 + 0.3, z));
  bench(k, (w.x0 + w.x1) / 2 + 0.2, w.z1 - 0.75); ringStand(k, w.x1 - 0.35, w.z1 - 15);
  ropeCoil(k, w.x0 + 0.42, w.z1 - 29); planter(k, w.x1 - 0.9, w.z0 - 1, 1.4, '#a58bc4');
}

/** The wide deck where the harbour gathers. */
function quay(k: Kit, w: Walkway): void {
  const width = w.x1 - w.x0, depth = w.z1 - w.z0, cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2;
  k.box([width, 0.14, depth], [cx, JETTY_Y - 0.07, cz], { surface: 'plank', colour: '#bd8350', round: 0 });
  k.box([width - 0.1, 0.9, depth - 0.1], [cx, JETTY_Y - 0.58, cz], { surface: 'paint', colour: '#3b2c2a', round: 0 });
  for (const s of [-1, 1]) {
    const z = cz + s * depth / 2;
    k.box([width + 0.12, 0.12, 0.1], [cx, JETTY_Y - 0.03, z], { surface: 'paint', colour: '#e9e5dc', round: 0.02 });
    k.box([0.1, 0.12, depth + 0.1], [cx + s * width / 2, JETTY_Y - 0.03, cz], { surface: 'paint', colour: '#e9e5dc', round: 0.02 });
    // Counted from x = 0, so lengthening the quay never moves what is already there.
    for (let x = Math.ceil((w.x0 + 0.8) / 5) * 5 - 1.5; x < w.x1; x += 5) {
      if (x < w.x0 + 0.4 || s > 0 && WALKWAYS.some((q) => q.id !== 'quay' && x > q.x0 - 1.3 && x < q.x1 + 0.5)) continue;
      k.cylinder(0.14, 0.14, 0.7, [x, JETTY_Y - 0.42, z + s * 0.1], { surface: 'rubber', colour: '#22262a', round: 0, sides: 10 });
      if (!Object.values(BERTHS).some((b) => b.edge === 's' && s < 0 && Math.abs(b.x - x - 0.8) < 1.1)) bollard(k, x + 0.8, JETTY_Y, z - s * 0.35);
    }
  }
}
/** Weathered boards from the jetty to the raft, level with both decks. */
export function plankway(k: Kit, b: Berth): void {
  const r = rng(b.id.charCodeAt(1)), along = b.edge === 's', n = Math.round(GAP / 0.3), len = (GAP + 0.1) / n;
  const cx = (b.x + b.jetty.x) / 2, cz = (b.z + b.jetty.z) / 2;
  for (let i = 0; i < n; i++) {
    const t = -GAP / 2 - 0.05 + (i + 0.5) * len, size: Vec = along ? [GANGWAY_W, 0.05, len - 0.02] : [len - 0.02, 0.05, GANGWAY_W];
    k.box(size, [cx + (along ? 0 : t), JETTY_Y - 0.02 + r() * 0.006, cz + (along ? t : 0)], { surface: 'wood', colour: '#9a7a5c', shade: (r() - 0.5) * 0.2, round: 0 });
  }
  for (const s of [-1, 1]) k.box(along ? [0.09, 0.14, GAP] : [GAP, 0.14, 0.09], [cx + (along ? s * (GANGWAY_W / 2 - 0.1) : 0), JETTY_Y - 0.11, cz + (along ? 0 : s * (GANGWAY_W / 2 - 0.1))], { surface: 'wood', colour: '#5e4a3c', round: 0 });
}
function buoy(k: Kit, x: number, z: number, colour = '#e2623c', top = '#e9b93c'): void {
  k.lathe([[0.2, -0.2], [0.3, 0.02], [0.3, 0.09]], [x, 0.08, z], { surface: 'plastic', colour, sides: 9 });
  k.lathe([[0.305, 0.09], [0.29, 0.2]], [x, 0.08, z], { surface: 'plastic', colour: '#f6f4ee', sides: 9 });
  k.lathe([[0.29, 0.2], [0.18, 0.3], [0, 0.33]], [x, 0.08, z], { surface: 'plastic', colour, sides: 9 });
  k.cylinder(0.03, 0.03, 0.45, [x, 0.6, z], { surface: 'metal', colour: '#dfe3e2', sides: 6 }); k.sphere(0.06, [x, 0.84, z], { surface: 'plastic', colour: top });
}
const keptWater = (b: Berth) => berthRect(b, { w: MAX_RAFT.w - 4, d: MAX_RAFT.d - 3 });
/** Four buoys mark the water kept for a house that has not arrived. */
function moorings(k: Kit, b: Berth): void {
  const q = keptWater(b);
  for (const x of [q.x0, q.x1]) for (const z of [q.z0, q.z1]) buoy(k, x, z);
}
/** Board on a post at the jetty's edge, facing whoever walks out from the quay and whoever looks from the front. */
function board(k: Kit, b: Berth, id: Sign['id'], boards: Sign[]): void {
  const s = b.edge === 'e' ? -1 : 1, x = b.jetty.x + s * 0.42, z = b.z - 0.62;
  k.cylinder(0.06, 0.07, 2.3, [x, 0.75, z], { ...POST, sides: 8, round: 0 }); k.box([1.12, 0.74, 0.05], [x + s * 0.32, JETTY_Y + 1.12, z + 0.08], { surface: 'wood', colour: '#7b5234', round: 0 });
  boards.push({ id, x: x + s * 0.32, y: JETTY_Y + 1.12, z: z + 0.108, w: 1.04, h: 0.65 });
}
/** Rope across the way on, with a flag on it, and the water penned off by a line of floats. */
function closed(k: Kit, b: Berth, boards: Sign[]): void {
  const s = b.edge === 'e' ? -1 : 1, x = b.jetty.x + s * 0.06, half = GANGWAY_W / 2 + 0.17, q = keptWater(b), float = (px: number, pz: number, i: number) => k.lathe([[0.115, -0.05], [0.115, 0.05], [0, 0.12]], [px, 0.04, pz], { surface: 'plastic', colour: i % 4 ? '#f1ece0' : '#50677f', sides: 7 });
  for (const h of [0.36, 0.14]) swag(k, [x, JETTY_Y + h + 0.06, b.z - half], [x, JETTY_Y + h + 0.06, b.z + half], 0.1, 0.028);
  k.box([0.02, 0.24, 0.34], [x, JETTY_Y + 0.2, b.z], { surface: 'fabric', colour: '#e2613f', round: 0 });
  board(k, b, 'shut', boards);
  const near = s > 0 ? q.x0 : q.x1, far = s > 0 ? q.x1 : q.x0, line: [number, number][] = [[near, q.z0], [far, q.z0], [far, q.z1], [near, q.z1], [near, q.z0]];
  line.slice(1).forEach(([bx, bz], j) => {
    const [ax, az] = line[j], len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 1.6);
    for (let i = 1; i < n; i++) float(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, i);
    wire(k, [ax, 0.05, az], [bx, 0.05, bz], 0.02, '#d8c49a'); buoy(k, ax, az, '#50677f', '#f6f4ee');
  });
}
/** Old timbers that show where something used to be, and will be. */
function piles(k: Kit, b: Berth, boards: Sign[]): void {
  const r = rng(b.id.charCodeAt(1) * 71), q = berthRect(b, { w: 9, d: 8 }), s = b.edge === 'e' ? -1 : 1;
  const pile = (x: number, z: number, h: number, lean = 0.05) => {
    const rot: Vec = [(r() - 0.5) * lean * 2, r() * 3, (r() - 0.5) * lean * 2];
    k.cylinder(0.14, 0.17, h + 0.9, [x, (h - 0.9) / 2, z], { surface: 'wood', colour: '#6a5748', shade: (r() - 0.5) * 0.3, sides: 8, round: 0, rot });
    k.cylinder(0.172, 0.182, 0.28, [x, 0.1, z], { surface: 'leaf', colour: '#3f5a3e', sides: 8, open: true, rot });
  };
  if (b.id === 'p2') for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; pile((q.x0 + q.x1) / 2 + Math.cos(a) * 3, (q.z0 + q.z1) / 2 + Math.sin(a) * 3, 0.7 + r() * 0.9); }
  else if (b.id === 'p3') for (const z of [q.z0 + 1, q.z1 - 1]) for (const x of [q.x0 + 1.5, q.x1 - 1.5]) { for (const [dx, dz] of [[0, 0], [0.42, 0.1], [0.18, 0.42]]) pile(x + dx, z + dz, 1.5, 0.12); swag(k, [x - 0.1, 1.05, z + 0.2], [x + 0.6, 1.05, z + 0.25], 0.02, 0.05); }
  else {
    const xs = [q.x0, q.x0 + 3, q.x1 - 3, q.x1], tall = b.id === 'p1' ? 1.7 : 0.9;
    for (const z of [q.z0, (q.z0 + q.z1) / 2, q.z1]) for (const x of xs) if (r() > 0.14) pile(x, z, tall * (0.55 + r() * 0.6));
    // One beam still holding on.
    k.box([3.2, 0.14, 0.18], [xs[0] + 1.5, tall * 0.62, q.z0], { surface: 'wood', colour: '#5e4a3c', rot: [0, 0, 0.05], round: 0 });
  }
  if (b.id !== 'p2') buoy(k, s > 0 ? q.x1 + 1 : q.x0 - 1, q.z1 + 0.3, '#3f6f63', '#f6f4ee');
  const x = b.jetty.x + s * 0.06, half = GANGWAY_W / 2 + 0.17; swag(k, [x, JETTY_Y + 0.42, b.z - half], [x, JETTY_Y + 0.42, b.z + half], 0.12, 0.028);
  board(k, b, b.id as Sign['id'], boards);
}
function softDot(): CanvasTexture {
  const el = document.createElement('canvas'); el.width = el.height = 64;
  const c = el.getContext('2d')!, g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.2, 'rgba(255,255,255,.35)'); g.addColorStop(0.5, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return new CanvasTexture(el);
}
