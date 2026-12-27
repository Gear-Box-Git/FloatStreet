/** The harbour tug and everything a tow needs drawn: lines, wakes, puffs of smoke and gangways going up and down. */
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, RepeatWrapping, Vector3 } from 'three';
import type { ArtService, Kit } from '@/art/contracts';
import type { House, Id } from '@/core/types';
import { rng } from '@/core/util';
import { look } from '@/data/palette';
import { BERTHS, JETTY_Y, WALKWAYS, berthOrigin } from './berths';
import type { WorldService } from './contracts';
import { plankway } from './harbour';

type Vec = [number, number, number];
type Spot = { x: number; z: number; rot: number };
/** Half the length of the tug, from its middle to the face of the bow tyre. */
export const TUG_HALF = 2.75;
export const TUG_BEAM = 2.3;

/* ---------- The boat ---------- */
/** Half-widths of the deck from stern (-1) to bow (1): round behind, full in the middle, blunt in front. */
const beamAt = (t: number): number => (t < -0.55 ? Math.sqrt(Math.max(0, 1 - ((-0.55 - t) / 0.45) ** 2)) : t < 0.25 ? 1 : Math.max(0.3, 1 - 0.7 * ((t - 0.25) / 0.75) ** 2.1));
function outline(half: number, beam: number): [number, number][] {
  const n = 18, right: [number, number][] = Array.from({ length: n + 1 }, (_, i) => { const t = -1 + (2 * i) / n; return [Math.max(0.02, beamAt(t) * beam), t * half]; });
  return [...right, ...right.map(([x, z]): [number, number] => [-x, z]).reverse()];
}
/** Skin between outlines at different heights, so the sides flare. The bow end rises. */
function hull(rings: { half: number; beam: number; y: number; sheer: number }[], cap: boolean): BufferGeometry {
  const at: number[] = [], uv: number[] = [], lines = rings.map((r) => outline(r.half, r.beam).map(([x, z]): Vec => [x, r.y + r.sheer * Math.max(0, z / r.half) ** 2, z]));
  const put = (...p: Vec[]) => { for (const q of p) { at.push(...q); uv.push(q[2], q[1]); } };
  for (let r = 0; r + 1 < lines.length; r++) for (let i = 0; i < lines[r].length; i++) { const j = (i + 1) % lines[r].length, a = lines[r][i], b = lines[r][j], c = lines[r + 1][j], d = lines[r + 1][i]; put(a, c, b, a, d, c); }
  if (cap) { const top = lines.at(-1)!, n = top.length; for (let i = 0; i < n / 2 - 1; i++) { const a = top[i], b = top[i + 1], c = top[n - 2 - i], d = top[n - 1 - i]; put(a, c, b, a, d, c); } }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.computeVertexNormals();
  return g;
}
const tyre = (k: Kit, r: number, fat: number, at: Vec, rot: Vec): void => { k.lathe(Array.from({ length: 13 }, (_, i): [number, number] => { const a = (i / 12) * Math.PI * 2; return [r + Math.cos(a) * fat, Math.sin(a) * fat]; }), at, { surface: 'rubber', colour: '#23272a', rot, sides: 22 }); };

/** Short, round and pleased with itself. +z is forward and y = 0 is the water. */
function drawTug(k: Kit, paint: { hull: string; band: string; roof: string; funnel: string }): void {
  k.geometry(hull([{ half: 2.05, beam: 0.8, y: -0.5, sheer: 0 }, { half: 2.24, beam: 0.98, y: 0.1, sheer: 0.04 }], false), { surface: 'paint', colour: '#8e3527' });
  k.geometry(hull([{ half: 2.24, beam: 0.98, y: 0.1, sheer: 0.04 }, { half: 2.38, beam: 1.1, y: 0.66, sheer: 0.3 }], false), { surface: 'paint', colour: paint.hull });
  k.geometry(hull([{ half: 2.38, beam: 1.1, y: 0.66, sheer: 0.3 }, { half: 2.42, beam: 1.13, y: 0.8, sheer: 0.32 }, { half: 2.3, beam: 1.02, y: 0.81, sheer: 0.32 }], false), { surface: 'paint', colour: paint.band });
  k.geometry(hull([{ half: 2.3, beam: 1.02, y: 0.81, sheer: 0.32 }, { half: 2.27, beam: 0.99, y: 0.5, sheer: 0.2 }], true), { surface: 'wood', colour: '#c08a55' });
  // The bow wears the biggest tyre anybody could find, and the sides wear the rest of the car.
  tyre(k, 0.4, 0.17, [0, 0.72, 2.5], [Math.PI / 2, 0, 0]); tyre(k, 0.3, 0.12, [0.78, 0.66, 2.06], [Math.PI / 2, 0, -0.72]); tyre(k, 0.3, 0.12, [-0.78, 0.66, 2.06], [Math.PI / 2, 0, 0.72]);
  for (const s of [-1, 1]) for (const z of [-1.1, 0, 1]) tyre(k, 0.2, 0.085, [s * 1.14, 0.44, z], [0, 0, Math.PI / 2]);
  // Wheelhouse.
  k.box([1.24, 0.34, 1.5], [0, 0.72, 0.42], { surface: 'paint', colour: paint.band, round: 0.06 });
  k.box([1.08, 0.86, 1.08], [0, 1.28, 0.54], { surface: 'paint', colour: '#f6f4ee', round: 0.09 });
  k.box([1.0, 0.34, 1.13], [0, 1.44, 0.54], { surface: 'glow', colour: '#5b7f8d', round: 0.03 }); k.box([1.13, 0.34, 0.9], [0, 1.44, 0.54], { surface: 'glow', colour: '#5b7f8d', round: 0.03 });
  for (const x of [-0.17, 0.17]) k.box([0.05, 0.36, 1.15], [x, 1.44, 0.54], { surface: 'paint', colour: '#f6f4ee', round: 0 });
  for (const z of [0.3, 0.78]) k.box([1.15, 0.36, 0.05], [0, 1.44, z], { surface: 'paint', colour: '#f6f4ee', round: 0 });
  k.box([1.34, 0.11, 1.38], [0, 1.77, 0.56], { surface: 'paint', colour: paint.roof, round: 0.05 }); k.cushion([1.12, 0.14, 1.14], [0, 1.85, 0.56], 0.6, { surface: 'paint', colour: paint.roof });
  // Funnel, a touch raked, with two pale bands.
  const rake: Vec = [-0.09, 0, 0];
  k.cylinder(0.3, 0.33, 1.28, [0, 1.42, -0.52], { surface: 'paint', colour: paint.funnel, rot: rake, sides: 24 });
  k.cylinder(0.318, 0.321, 0.17, [0, 1.66, -0.542], { surface: 'paint', colour: '#f6f4ee', rot: rake, sides: 24 });
  k.cylinder(0.33, 0.315, 0.2, [0, 2.0, -0.573], { surface: 'paint', colour: '#23272a', rot: rake, sides: 24 }); k.cylinder(0.25, 0.25, 0.02, [0, 2.105, -0.58], { surface: 'rubber', colour: '#0d0f10', rot: rake });
  // Mast and lamp, bell, towing post and a coil of rope.
  k.cylinder(0.03, 0.035, 0.95, [0, 2.3, 0.3], { surface: 'paint', colour: '#f6f4ee' }); k.box([0.5, 0.035, 0.035], [0, 2.5, 0.3], { surface: 'paint', colour: '#f6f4ee' }); k.sphere(0.085, [0, 2.82, 0.3], { surface: 'glow', colour: '#ffe2a8' });
  k.sphere(0.06, [0.24, 2.44, 0.3], { surface: 'glow', colour: '#7fc79a' }); k.sphere(0.06, [-0.24, 2.44, 0.3], { surface: 'glow', colour: '#e0584a' });
  k.lathe([[0, 0.12], [0.05, 0.11], [0.065, 0.05], [0.1, 0], [0.085, 0]], [0, 1.56, 1.2], { surface: 'metal', colour: '#caa04a' });
  for (const s of [-1, 1]) k.cylinder(0.06, 0.07, 0.62, [s * 0.2, 0.8, -1.35], { surface: 'metal', colour: '#2b3136' });
  k.cylinder(0.05, 0.05, 0.66, [0, 0.96, -1.35], { surface: 'metal', colour: '#2b3136', rot: [0, 0, Math.PI / 2] });
  for (const [r, y] of [[0.27, 0.55], [0.25, 0.62], [0.22, 0.69]]) tyreCoil(k, r, [0.45, y, -1.75]);
  for (const s of [-1, 1]) { tyreRing(k, [s * 0.58, 1.12, 0.54], s); k.cylinder(0.045, 0.055, 0.2, [s * 0.62, 0.94, 1.5], { surface: 'metal', colour: '#2b3136' }); }
}
function tyreCoil(k: Kit, r: number, at: Vec): void { k.lathe(Array.from({ length: 9 }, (_, i): [number, number] => { const a = (i / 8) * Math.PI * 2; return [r + Math.cos(a) * 0.045, Math.sin(a) * 0.045]; }), at, { surface: 'fabric', colour: '#d8c49a', sides: 18 }); }
/** A lifebuoy on each side of the wheelhouse. */
function tyreRing(k: Kit, at: Vec, s: number): void { k.lathe(Array.from({ length: 9 }, (_, i): [number, number] => { const a = (i / 8) * Math.PI * 2; return [0.15 + Math.cos(a) * 0.045, Math.sin(a) * 0.045]; }), at, { surface: 'plastic', colour: '#e2623c', rot: [0, 0, (s * Math.PI) / 2], sides: 18 }); }
const PAINT = [{ hull: '#1f5b63', band: '#f6f4ee', roof: '#e9b93c', funnel: '#dd5b3c' }, { hull: '#8d3f52', band: '#f6f4ee', roof: '#9cc9e3', funnel: '#e9b93c' }];

/* ---------- Lines ---------- */
const CORD_N = 9, CORD_SIDES = 5;
/** All the rope in the harbour in one mesh: mooring lines at rest and tow lines at work. */
class Ropes {
  readonly mesh: Mesh; private pos: BufferAttribute; private nor: BufferAttribute; private used = 0;
  constructor(private most: number) {
    const verts = most * (CORD_N + 1) * CORD_SIDES, g = new BufferGeometry(), index: number[] = [];
    this.pos = new BufferAttribute(new Float32Array(verts * 3), 3); this.nor = new BufferAttribute(new Float32Array(verts * 3), 3);
    for (let c = 0; c < most; c++) for (let i = 0; i < CORD_N; i++) for (let s = 0; s < CORD_SIDES; s++) { const b = (c * (CORD_N + 1) + i) * CORD_SIDES, t = (s + 1) % CORD_SIDES; index.push(b + s, b + CORD_SIDES + s, b + t, b + t, b + CORD_SIDES + s, b + CORD_SIDES + t); }
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setIndex(index); g.setDrawRange(0, 0);
    this.mesh = new Mesh(g, new MeshStandardMaterial({ color: '#e3d3ab', roughness: 0.9, side: DoubleSide })); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
  }
  begin(): void { this.used = 0; }
  add(ax: number, ay: number, az: number, bx: number, by: number, bz: number, sag: number, r: number): void {
    if (this.used >= this.most) return;
    const base = this.used++ * (CORD_N + 1) * CORD_SIDES, dx = bx - ax, dz = bz - az, flat = Math.hypot(dx, dz) || 1, sx = -dz / flat, sz = dx / flat;
    for (let i = 0; i <= CORD_N; i++) {
      const t = i / CORD_N, x = ax + dx * t, z = az + dz * t, y = Math.max(0.03, ay + (by - ay) * t - sag * 4 * t * (1 - t));
      // Round in the plane across the rope; it never climbs steeply enough for the small error to show.
      for (let s = 0; s < CORD_SIDES; s++) { const a = (s / CORD_SIDES) * Math.PI * 2, c = Math.cos(a), u = Math.sin(a), k = base + i * CORD_SIDES + s; this.pos.setXYZ(k, x + sx * c * r, y + u * r, z + sz * c * r); this.nor.setXYZ(k, sx * c, u, sz * c); }
    }
  }
  end(): void { this.pos.needsUpdate = this.nor.needsUpdate = true; this.mesh.geometry.setDrawRange(0, this.used * CORD_N * CORD_SIDES * 6); this.mesh.visible = this.used > 0; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardMaterial).dispose(); }
}

/* ---------- Wakes ---------- */
const TRAIL = 34;
/** Foam behind a hull: two lines that spread and a churn between them. */
class Wake {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>; private pos: BufferAttribute; private col: BufferAttribute;
  private marks: { x: number; z: number; sx: number; sz: number; age: number; far: number; power: number }[] = [];
  constructor(foam: CanvasTexture, private wide: number, private life: number) {
    const g = new BufferGeometry(), uv = new Float32Array(TRAIL * 5 * 2), index: number[] = [];
    this.pos = new BufferAttribute(new Float32Array(TRAIL * 5 * 3), 3); this.col = new BufferAttribute(new Float32Array(TRAIL * 5 * 4), 4);
    for (let i = 0; i + 1 < TRAIL; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j; index.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); }
    g.setAttribute('position', this.pos); g.setAttribute('color', this.col); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(index);
    this.mesh = new Mesh(g, new MeshBasicMaterial({ map: foam, vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 2;
  }
  clear(): void { this.marks.length = 0; this.mesh.visible = false; }
  /** `x, z` is where the hull leaves the water, going towards `dx, dz`. */
  update(dt: number, x: number, z: number, dx: number, dz: number, speed: number, night: number): void {
    const head = this.marks[0];
    for (const m of this.marks) m.age += dt;
    if (!head || Math.hypot(head.x - x, head.z - z) > 0.55) this.marks.unshift({ x, z, sx: -dz, sz: dx, age: 0, far: (head?.far ?? 0) + (head ? Math.hypot(head.x - x, head.z - z) : 0), power: Math.min(1, speed / 2.6) });
    if (this.marks.length > TRAIL) this.marks.pop();
    const n = this.marks.length, uv = this.mesh.geometry.attributes.uv as BufferAttribute;
    this.mesh.visible = n > 2;
    if (n < 3) return;
    for (let i = 0; i < TRAIL; i++) {
      const m = this.marks[Math.min(i, n - 1)], t = Math.min(1, m.age / this.life), half = this.wide * (0.5 + 0.5 * t) + t * 1.5, fade = (1 - t) ** 1.6 * m.power * (i >= n - 1 ? 0 : 1);
      for (let j = 0; j < 5; j++) {
        const u = (j - 2) / 2, k = i * 5 + j;
        this.pos.setXYZ(k, m.x + m.sx * half * u, 0.045, m.z + m.sz * half * u);
        this.col.setXYZW(k, 1, 1, 1, fade * [0, 0.95, 0.4 * (1 - t), 0.95, 0][j]);
        uv.setXY(k, u * half * 0.32, m.far * 0.24);
      }
    }
    this.pos.needsUpdate = this.col.needsUpdate = uv.needsUpdate = true;
    this.mesh.material.color.copy(FOAM_DAY).lerp(FOAM_NIGHT, night);
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
const FOAM_DAY = new Color('#f4fbfa'), FOAM_NIGHT = new Color('#56618c');
function foamPicture(): CanvasTexture {
  const n = 128, el = document.createElement('canvas'); el.width = el.height = n;
  const c = el.getContext('2d')!, r = rng(33);
  c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(0, 0, n, n);
  for (let i = 0; i < 420; i++) { const x = r() * n, y = r() * n, w = 1 + r() ** 2 * 7; c.fillStyle = `rgba(255,255,255,${0.12 + r() * 0.5})`; for (const [ox, oy] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]]) { c.beginPath(); c.ellipse(x + ox, y + oy, w * 0.6, w, 0, 0, 7); c.fill(); } }
  const t = new CanvasTexture(el); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4;
  return t;
}

/* ---------- Smoke ---------- */
const PUFFS = 22;
/** Soft round puffs that turn to face the camera, swell and thin out. */
class Smoke {
  readonly mesh: InstancedMesh<PlaneGeometry, MeshBasicMaterial>;
  private puffs = Array.from({ length: PUFFS }, () => ({ x: 0, y: 0, z: 0, age: 9, big: 1 })); private next = 0; private at = 0; private m = new Matrix4(); private p = new Vector3(); private s = new Vector3();
  constructor() {
    const el = document.createElement('canvas'); el.width = el.height = 64;
    const c = el.getContext('2d')!;
    // A few soft blobs together read as a curl of steam rather than a ball.
    for (const [x, y, r, a] of [[32, 34, 26, 0.75], [22, 28, 15, 0.5], [42, 27, 15, 0.5], [32, 20, 13, 0.4]]) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.55, `rgba(255,255,255,${a * 0.6})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
    this.mesh = new InstancedMesh(new PlaneGeometry(2, 2), new MeshBasicMaterial({ map: new CanvasTexture(el), transparent: true, opacity: 0.72, depthWrite: false }), PUFFS);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  }
  /** Blown away at a cut, so none of it hangs where the tug used to be. */
  clear(): void { for (const p of this.puffs) p.age = 9; }
  update(dt: number, x: number, y: number, z: number, busy: number, face: Quaternion, night: number): void {
    this.next -= dt * (0.5 + busy);
    if (this.next <= 0) { this.next = 0.26 / (1 + busy * 0.7); const p = this.puffs[this.at++ % PUFFS]; Object.assign(p, { x, y, z, age: 0, big: 0.8 + ((this.at * 7) % 5) * 0.12 }); }
    this.puffs.forEach((p, i) => {
      p.age += dt; p.y += dt * Math.max(0.2, 1 - p.age * 0.3); p.x += dt * 0.35; p.z += dt * 0.1;
      const t = p.age / 2.6, s = t >= 1 ? 0 : p.big * (0.3 + 0.75 * Math.sqrt(t)) * Math.min(1, (1 - t) * 2.2);
      this.mesh.setMatrixAt(i, this.m.compose(this.p.set(p.x, p.y, p.z), face, this.s.set(s, s, s)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.material.color.copy(FOAM_DAY).lerp(FOAM_NIGHT, night);
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.map?.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}

/* ---------- What a tow shows ---------- */
/** One house on the move, as the tow wants it drawn this frame. */
export interface Hauled {
  house: House; berth: Id;
  /** Middle of the raft, or null while it lies at its berth. */
  at: Spot | null; speed: number; dx: number; dz: number;
  tug: (Spot & { speed: number }) | null;
  /** Two bollards on the raft that the tow line runs from, house space, and how much it hangs. */
  line: { a: [number, number]; b: [number, number]; sag: number } | null;
  /** 0..1: how much of the mooring lines is paid out to the jetty. */
  tied: number;
}
export interface TowFrame { hauled: Hauled[]; /** How far each gangway is lifted: 0 down, 1 up. */ gangways: Map<Id, number>; night: number; dt: number }

const BOLLARD = 0.42;
/** Where a house is tied: its bollards nearest the jetty, each to the nearest thing on it worth trusting. */
export function moorLines(house: House, berth: Id): { raft: [number, number]; jetty: [number, number, number] }[] {
  const b = BERTHS[berth];
  if (!b) return [];
  const { w, d } = house.raft, o = berthOrigin(b, house.raft), c = Math.cos(o.rot), s = Math.sin(o.rot), world = (x: number, z: number): [number, number] => [o.x + c * x + s * z, o.z - s * x + c * z];
  const near = WALKWAYS.map((q) => ({ q, d: Math.hypot(b.jetty.x - Math.max(q.x0, Math.min(q.x1, b.jetty.x)), b.jetty.z - Math.max(q.z0, Math.min(q.z1, b.jetty.z))) })).sort((p, r) => p.d - r.d)[0].q;
  const ends: { raft: [number, number]; out: number }[] = b.edge === 's' ? [{ raft: [BOLLARD, d - BOLLARD], out: -1.4 }, { raft: [w - BOLLARD, d - BOLLARD], out: 1.4 }] : b.edge === 'e' ? [{ raft: [w - BOLLARD, d - BOLLARD], out: 1.5 }, { raft: [w - BOLLARD, BOLLARD], out: -1.5 }] : [{ raft: [BOLLARD, d - BOLLARD], out: 1.5 }, { raft: [BOLLARD, BOLLARD], out: -1.5 }];
  const tall = near.z1 - near.z0 > near.x1 - near.x0;
  return ends.map(({ raft, out }) => {
    const [x, z] = world(...raft);
    if (tall) {
      const first = near.z1 - 0.5, n = Math.round((first - (z + out)) / 2.05), pz = Math.max(near.z0 + 0.7, Math.min(first, first - n * 2.05));
      return { raft, jetty: [b.jetty.x + Math.sign(near.x0 + near.x1 - 2 * b.jetty.x) * 0.02, JETTY_Y + 0.34, pz] };
    }
    const px = near.x0 + 3.3 + Math.round((x + out - near.x0 - 3.3) / 5) * 5, back = Math.abs(b.jetty.z - near.z0) < Math.abs(b.jetty.z - near.z1);
    return { raft, jetty: [Math.max(near.x0 + 0.6, Math.min(near.x1 - 0.6, px)), JETTY_Y + 0.2, back ? near.z0 + 0.35 : near.z1 - 0.35] };
  });
}

interface Boat { group: Group; wake: Wake; churn: Wake; smoke: Smoke; was: Spot | null }
/** Owns the ropes that hold every house, and brings out a tug when one of them moves. */
export class TowShow {
  private ropes = new Ropes(64); private boats: Boat[] = []; private group = new Group(); private foam: CanvasTexture | null = null; private clock = 0;
  private planks = new Map<Id, Group>(); private seen: Readonly<Record<Id, House>> | null = null;
  constructor(private world: WorldService, private art: ArtService) {
    this.group.add(this.ropes.mesh); world.add(this.group);
  }

  /** Nothing is moving: just the ropes, redrawn only when a house has come, gone or grown. */
  rest(houses: Readonly<Record<Id, House>>): void {
    if (houses === this.seen) return;
    this.seen = houses;
    this.ropes.begin();
    for (const h of Object.values(houses)) this.tie(h, h.berth, 1);
    this.ropes.end();
  }
  private tie(h: House, berth: Id, paid: number): void {
    const b = BERTHS[berth];
    if (!b || paid <= 0) return;
    const o = berthOrigin(b, h.raft), c = Math.cos(o.rot), s = Math.sin(o.rot);
    for (const { raft: [x, z], jetty: [jx, jy, jz] } of moorLines(h, berth)) {
      const ax = o.x + c * x + s * z, az = o.z - s * x + c * z, t = paid * paid * (3 - 2 * paid);
      this.ropes.add(ax, JETTY_Y + 0.19, az, ax + (jx - ax) * t, JETTY_Y + 0.19 + (jy - JETTY_Y - 0.19) * t + Math.sin(Math.PI * t) * 0.35 * (paid < 1 ? 1 : 0), az + (jz - az) * t, 0.2 + 0.25 * (1 - t), 0.028);
    }
  }
  private boat(i: number): Boat {
    if (this.boats[i]) return this.boats[i];
    this.foam ??= foamPicture();
    const kit = this.art.kit(look('teal', 'white', 'coral')), group = new Group();
    drawTug(kit, PAINT[i % PAINT.length]);
    group.add(this.art.toObject(kit.finish().parts));
    group.rotation.order = 'YXZ';
    const b: Boat = { group, wake: new Wake(this.foam, 1.5, 3.4), churn: new Wake(this.foam, 5, 4), smoke: new Smoke(), was: null };
    this.group.add(group, b.wake.mesh, b.churn.mesh, b.smoke.mesh);
    return (this.boats[i] = b);
  }
  /** Make the tugs before they are wanted, so casting off does not stutter. */
  ready(n: number): void { for (let i = 0; i < n; i++) this.boat(i).group.visible = this.boats[i].smoke.mesh.visible = false; }

  show(f: TowFrame, houses: Readonly<Record<Id, House>>): void {
    this.seen = null; this.clock += f.dt;
    this.ropes.begin();
    const moving = new Set(f.hauled.map((h) => h.house.id));
    for (const h of Object.values(houses)) if (!moving.has(h.id)) this.tie(h, h.berth, 1);
    f.hauled.forEach((h, i) => this.haul(h, this.boat(i), f));
    this.ropes.end();
    for (const [berth, up] of f.gangways) this.lift(berth, up);
  }
  private haul(h: Hauled, b: Boat, f: TowFrame): void {
    const { w, d } = h.house.raft;
    this.tie(h.house, h.berth, h.tied);
    if (h.at) { const c = Math.abs(Math.sin(Math.atan2(h.dx, h.dz) - h.at.rot)), back = (w * c + d * (1 - c)) / 2; b.churn.mesh.visible = true; b.churn.update(f.dt, h.at.x - h.dx * back, h.at.z - h.dz * back, h.dx, h.dz, h.speed * 0.8, f.night); } else b.churn.clear();
    const t = h.tug, on = !!t;
    b.group.visible = b.smoke.mesh.visible = on;
    if (!t) { b.wake.clear(); b.was = null; return; }
    // A cut to the other half of the trip: old foam and old smoke stay behind.
    if (b.was && Math.hypot(b.was.x - t.x, b.was.z - t.z) > 4) { b.wake.clear(); b.churn.clear(); b.smoke.clear(); }
    b.was = { x: t.x, z: t.z, rot: t.rot };
    const c = this.clock, dx = Math.sin(t.rot), dz = Math.cos(t.rot), pull = Math.min(1, t.speed / 4);
    b.group.position.set(t.x, 0.03 * Math.sin(c * 2.3) + 0.02, t.z); b.group.rotation.set(-0.045 * pull + 0.014 * Math.sin(c * 1.9), t.rot, 0.03 * Math.sin(c * 1.5));
    b.wake.update(f.dt, t.x - dx * 2.1, t.z - dz * 2.1, dx, dz, Math.max(t.speed, h.line ? 1.4 : 0), f.night);
    b.smoke.update(f.dt, t.x - dx * 0.6, 2.2, t.z - dz * 0.6, 0.6 + pull, this.world.rig.camera.quaternion, f.night);
    if (!h.line) return;
    const at = h.at ?? middleOf(h.house, h.berth), cc = Math.cos(at.rot), ss = Math.sin(at.rot), px = t.x - dx * 1.35, pz = t.z - dz * 1.35;
    for (const [x, z] of [h.line.a, h.line.b]) { const lx = x - w / 2, lz = z - d / 2; this.ropes.add(at.x + cc * lx + ss * lz, JETTY_Y + 0.19, at.z - ss * lx + cc * lz, px, 0.98, pz, h.line.sag, 0.032); }
  }
  /** Hinge a gangway up from its jetty end. The harbour leaves these out while we have them. */
  private lift(berth: Id, up: number): void {
    const b = BERTHS[berth];
    if (!b) return;
    let g = this.planks.get(berth);
    if (!g) {
      const kit = this.art.kit(look('teal', 'white', 'coral'));
      plankway(kit, b);
      g = this.art.toObject(kit.finish().parts) as Group; g.matrixAutoUpdate = false;
      this.group.add(g); this.planks.set(berth, g);
      this.world.bare?.([...this.planks.keys()]);
    }
    const dx = b.x - b.jetty.x, dz = b.z - b.jetty.z, len = Math.hypot(dx, dz) || 1, m = g.matrix;
    m.makeRotationAxis(axis.set(-dz / len, 0, dx / len), up * 1.36); shift.makeTranslation(b.jetty.x, JETTY_Y, b.jetty.z); m.premultiply(shift); shift.makeTranslation(-b.jetty.x, -JETTY_Y, -b.jetty.z); m.multiply(shift);
    g.matrixWorldNeedsUpdate = true;
  }
  /** The tow is over: tugs away, planks and buoys as the harbour wants them. */
  clear(): void {
    for (const b of this.boats) { b.group.visible = b.smoke.mesh.visible = false; b.wake.clear(); b.churn.clear(); b.smoke.clear(); b.was = null; }
    for (const g of this.planks.values()) { g.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); }); this.group.remove(g); }
    if (this.planks.size) { this.planks.clear(); this.world.bare?.([]); }
    this.seen = null;
  }
  dispose(): void {
    this.clear(); this.world.remove(this.group); this.ropes.dispose(); this.foam?.dispose();
    for (const b of this.boats) { b.wake.dispose(); b.churn.dispose(); b.smoke.dispose(); b.group.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); }); }
  }
}
export function middleOf(h: House, berth: Id): Spot { const o = berthOrigin(BERTHS[berth] ?? BERTHS.b1, h.raft), c = Math.cos(o.rot), s = Math.sin(o.rot); return { x: o.x + (c * h.raft.w + s * h.raft.d) / 2, z: o.z + (-s * h.raft.w + c * h.raft.d) / 2, rot: o.rot }; }
const axis = new Vector3(), shift = new Matrix4();
