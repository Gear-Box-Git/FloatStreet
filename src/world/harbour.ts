import { AdditiveBlending, BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Points, PointsMaterial, Vector3, type Object3D } from 'three';
import type { ArtService, Kit, PartOptions } from '@/art/contracts';
import type { House } from '@/core/types';
import { rng } from '@/core/util';
import { look } from '@/data/palette';
import { BERTHS, GANGWAY_W, GAP, JETTY_Y, MAX_RAFT, WALKWAYS, berthRect, type Berth, type Walkway } from './berths';
import { Mesher } from './house/mesher';
import { EYE_ONLY } from './layers';

const PLANKS = ['#c98d54', '#bd7d45', '#d49a62', '#b87a44', '#cb8a4c', '#c08450'];
const POST: PartOptions = { surface: 'wood', colour: '#5a3524' };
const CAP: PartOptions = { surface: 'paint', colour: '#f1efe8' };
/** Profile of a small ball. Fewer sides than the kit's own, for things seen across the water. */
const ball = (r: number, rows = 5): [number, number][] => Array.from({ length: rows + 1 }, (_, i) => { const a = (i / rows - 0.5) * Math.PI; return [i % rows ? r * Math.cos(a) : 0, r * Math.sin(a)]; });
type Vec = [number, number, number];
const POLE_H = 3.9;

/** Jetties, quay, gangways, buoys and the strings of bulbs. */
export class Harbour {
  readonly group = new Group();
  /** Soft halos round the bulbs. Kept out of the water's mirror. */
  readonly halos: Points;
  /** Tops of the poles, where lamp light comes from after dark. */
  readonly lamps: Vector3[] = [];
  private bulbs: InstancedMesh; private bulbInk = new MeshBasicMaterial({ color: '#fff' });
  private gangways = new Map<string, Object3D>(); private buoys = new Map<string, Object3D>();

  constructor(private art: ArtService) {
    for (const w of WALKWAYS) this.add(this.build((k) => (w.id === 'quay' ? quay(k, w) : jetty(k, w))), { kind: 'jetty', id: w.id });
    const at: Vector3[] = [];
    this.add(this.build((k) => this.lights(k, at)), { kind: 'jetty' });
    this.bulbs = new InstancedMesh(new IcosahedronGeometry(0.055, 0), this.bulbInk, at.length);
    const m = new Matrix4(); at.forEach((p, i) => this.bulbs.setMatrixAt(i, m.makeTranslation(p)));
    const dots = new BufferGeometry(); dots.setAttribute('position', new Float32BufferAttribute(at.flatMap((p) => [p.x, p.y, p.z]), 3));
    this.halos = new Points(dots, new PointsMaterial({ size: 0.95, map: softDot(), color: '#ffb766', transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0 }));
    this.halos.visible = false; this.halos.layers.set(EYE_ONLY);
    this.group.add(this.bulbs, this.halos);
    for (const b of Object.values(BERTHS)) {
      const gangway = this.build((k) => plankway(k, b)), buoys = this.build((k) => moorings(k, b));
      this.gangways.set(b.id, gangway); this.buoys.set(b.id, buoys);
      this.add(gangway, { kind: 'jetty', id: b.id }); this.add(buoys, { kind: 'jetty', id: b.id });
    }
  }
  private build(draw: (k: Kit) => void): Object3D {
    const k = this.art.kit(look('oak', 'white', 'navy')), m = new Mesher(this.art, null), still = new Matrix4(); draw(k);
    for (const p of k.finish().parts) m.part(p, still);
    const g = m.finish('shadow and mirror');
    // Jetties are plain things that three can pick by itself.
    for (const o of g.children) if (o.layers.isEnabled(EYE_ONLY)) o.raycast = Mesh.prototype.raycast;
    return g;
  }
  private add(o: Object3D, pick: { kind: string; id?: string }): void { o.userData.pick = pick; o.traverse((c) => { c.matrixAutoUpdate = false; c.updateMatrix(); }); this.group.add(o); }

  /** Gangways reach occupied berths; free ones keep their buoys. */
  setHouses(houses: House[]): void {
    const taken = new Set(houses.map((h) => h.berth));
    for (const [id, o] of this.gangways) o.visible = taken.has(id);
    for (const [id, o] of this.buoys) o.visible = !taken.has(id);
  }
  setNight(night: number): void {
    const lit = Math.min(1, Math.max(0, (night - 0.3) / 0.4));
    this.bulbInk.color.set('#efe6d2').lerp(LIT, lit);
    (this.halos.material as PointsMaterial).opacity = lit * 0.5; this.halos.visible = lit > 0.01;
  }

  private lights(k: Kit, bulbs: Vector3[]): void {
    const string = (a: Vec, b: Vec, sag: number) => {
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(6, Math.round(len / 0.72)), pts: Vec[] = [];
      for (let i = 0; i <= n; i++) { const t = i / n; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); }
      for (let i = 0; i < n; i++) wire(k, pts[i], pts[i + 1], 0.011);
      for (let i = 0; i < n; i++) { const p = pts[i], q = pts[i + 1]; bulbs.push(new Vector3((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.075, (p[2] + q[2]) / 2)); }
    };
    const pole = (x: number, z: number): Vec => {
      k.cylinder(0.05, 0.065, POLE_H, [x, JETTY_Y + POLE_H / 2, z], { surface: 'paint', colour: '#3a2c28', sides: 8, open: true });
      k.lathe(ball(0.075), [x, JETTY_Y + POLE_H + 0.03, z], { surface: 'metal', colour: '#caa04a', sides: 10 });
      this.lamps.push(new Vector3(x, JETTY_Y + POLE_H - 0.5, z));
      return [x, JETTY_Y + POLE_H - 0.08, z];
    };
    const run = (points: [number, number][], sag: number) => { const tops = points.map((p) => pole(...p)); tops.slice(1).forEach((t, i) => string(tops[i], t, sag)); return tops; };
    const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
    const [main, west, q, pals] = WALKWAYS;
    run(steps(14.2, q.z1, 6).map((z) => [main.x1 - 0.12, z]), 0.95);
    run(steps(west.z1 - 0.6, q.z1, 3).map((z) => [west.x0 + 0.12, z]), 0.95);
    // The friends' jetty is wide enough to gather on, so its lights hang down both sides and across.
    const one = run(steps(pals.z1 - 0.6, q.z1, 5).map((z) => [pals.x0 + 0.12, z]), 0.95), two = run(steps(pals.z1 - 0.6, q.z1, 5).map((z) => [pals.x1 - 0.12, z]), 0.95);
    one.slice(0, -1).forEach((p, i) => string(p, two[i + 1], 0.6));
    const xs = steps(q.x0 + 1, q.x1 - 1, 9), front = run(xs.map((x) => [x, q.z1 - 0.7]), 1.0), back = run(xs.map((x) => [x, q.z0 + 0.7]), 1.0);
    front.forEach((f, i) => string(f, back[i], 0.75));
  }
  dispose(): void { this.bulbs.dispose(); this.bulbInk.dispose(); (this.halos.material as PointsMaterial).map?.dispose(); }
}
const LIT = new Color('#ffd9a0').multiplyScalar(3.4);

const up = new Vector3(0, 1, 0);
function wire(k: Kit, a: Vec, b: Vec, r: number): void {
  const p = new Vector3(...a), d = new Vector3(...b).sub(p), len = d.length(), m = new Matrix4();
  const side = new Vector3().crossVectors(d.normalize(), up).normalize(), top = new Vector3().crossVectors(side, d);
  m.makeBasis(side, d, top.negate()).setPosition(p.addScaledVector(d, len / 2));
  k.cylinder(r, r, len, [0, 0, 0], { surface: 'rubber', colour: '#2a2422', sides: 3, open: true, matrix: m });
}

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
  // There are over a hundred of these, so nothing is drawn that the cap or the water hides.
  k.cylinder(0.115, 0.125, top + 1.2, [x, (top - 1.2) / 2, z], { ...POST, shade: (r() - 0.6) * 0.25, sides: 10, open: true });
  k.lathe([[0.135, -0.03], [0.132, 0.02], [0.112, 0.043], [0, 0.046]], [x, top + 0.03, z], { ...CAP, sides: 12 });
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
    for (let x = w.x0 + 2.5; x < w.x1; x += 5) {
      if (s > 0 && WALKWAYS.some((q) => q.id !== 'quay' && x > q.x0 - 0.5 && x < q.x1 + 0.5)) continue;
      k.cylinder(0.14, 0.14, 0.7, [x, JETTY_Y - 0.42, z + s * 0.1], { surface: 'rubber', colour: '#22262a', round: 0.06, sides: 10 });
      if (!Object.values(BERTHS).some((b) => b.edge === 's' && s < 0 && Math.abs(b.x - x - 0.8) < 1.1)) bollard(k, x + 0.8, JETTY_Y, z - s * 0.35);
    }
  }
  bench(k, w.x0 + 7, cz + 1.4); bench(k, 9.5, cz + 1.4); bench(k, -8, cz + 1.4); bench(k, -19, cz + 1.4); bench(k, 28, cz + 1.4);
}
function bollard(k: Kit, x: number, y: number, z: number): void {
  k.lathe([[0, 0], [0.13, 0], [0.13, 0.03], [0.075, 0.06], [0.07, 0.2], [0.12, 0.24], [0.12, 0.29], [0, 0.31]], [x, y, z], { surface: 'metal', colour: '#2b3136', sides: 10 });
}
function bench(k: Kit, x: number, z: number): void {
  for (let i = 0; i < 4; i++) k.box([1.7, 0.035, 0.1], [x, JETTY_Y + 0.44, z - 0.17 + i * 0.115], { surface: 'wood', colour: '#c98d54' });
  for (let i = 0; i < 2; i++) k.box([1.7, 0.1, 0.035], [x, JETTY_Y + 0.6 + i * 0.14, z + 0.25 + i * 0.03], { surface: 'wood', colour: '#c98d54' });
  for (const s of [-1, 1]) {
    k.box([0.06, 0.42, 0.42], [x + s * 0.65, JETTY_Y + 0.21, z], { surface: 'metal', colour: '#2f4650' });
    k.box([0.05, 0.45, 0.05], [x + s * 0.65, JETTY_Y + 0.6, z + 0.29], { surface: 'metal', colour: '#2f4650', rot: [0.12, 0, 0] });
  }
}
/** Weathered boards from the jetty to the raft, level with both decks. */
function plankway(k: Kit, b: Berth): void {
  const r = rng(b.id.charCodeAt(1)), along = b.edge === 's', n = Math.round(GAP / 0.3), len = (GAP + 0.1) / n;
  const cx = (b.x + b.jetty.x) / 2, cz = (b.z + b.jetty.z) / 2;
  for (let i = 0; i < n; i++) {
    const t = -GAP / 2 - 0.05 + (i + 0.5) * len, size: Vec = along ? [GANGWAY_W, 0.05, len - 0.02] : [len - 0.02, 0.05, GANGWAY_W];
    k.box(size, [cx + (along ? 0 : t), JETTY_Y - 0.02 + r() * 0.006, cz + (along ? t : 0)], { surface: 'wood', colour: '#9a7a5c', shade: (r() - 0.5) * 0.2, round: 0 });
  }
  for (const s of [-1, 1]) k.box(along ? [0.09, 0.14, GAP] : [GAP, 0.14, 0.09], [cx + (along ? s * (GANGWAY_W / 2 - 0.1) : 0), JETTY_Y - 0.11, cz + (along ? 0 : s * (GANGWAY_W / 2 - 0.1))], { surface: 'wood', colour: '#5e4a3c', round: 0 });
}
/** Four buoys mark the water kept for a house that has not arrived. */
function moorings(k: Kit, b: Berth): void {
  const q = berthRect(b, { w: MAX_RAFT.w - 4, d: MAX_RAFT.d - 3 });
  for (const x of [q.x0, q.x1]) for (const z of [q.z0, q.z1]) {
    k.lathe(ball(0.3, 8), [x, 0.08, z], { surface: 'plastic', colour: '#e2623c', sides: 14 });
    k.cylinder(0.305, 0.305, 0.12, [x, 0.12, z], { surface: 'plastic', colour: '#f6f4ee', sides: 14, open: true });
    k.cylinder(0.03, 0.03, 0.5, [x, 0.55, z], { surface: 'metal', colour: '#dfe3e2', sides: 6, open: true });
    k.lathe(ball(0.06, 4), [x, 0.82, z], { surface: 'plastic', colour: '#e9b93c', sides: 8 });
  }
}
function softDot(): CanvasTexture {
  const el = document.createElement('canvas'); el.width = el.height = 64;
  const c = el.getContext('2d')!, g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.2, 'rgba(255,255,255,.35)'); g.addColorStop(0.5, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return new CanvasTexture(el);
}
