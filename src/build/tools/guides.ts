import { BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, SphereGeometry, Vector3, type Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Point } from '../boxes';
import type { Rect } from '../layout';

export const CORAL = '#ff7350', NO = '#dba39c', GOOD = '#2f9a8c';
const UP = new Vector3(0, 1, 0);
// Bright marks drawn as light, so the time of day never dims them.
const mark = (color: string, more: Partial<MeshBasicMaterial> = {}) => Object.assign(new MeshBasicMaterial({ color, toneMapped: false }), more);

/** Dashes with round ends that march along a closed or open line on the floor. */
export class Dashes {
  readonly group = new Group();
  private mesh: InstancedMesh | null = null;
  private material = mark(CORAL, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  private shape = '';
  /** A little over full brightness, so it still glows after the picture is toned. */
  colour(c: string): void { this.material.color.copy(new Color(c)).multiplyScalar(c === NO ? 1 : 1.5); }
  /** `key` lets an unchanged line keep its mesh. */
  draw(points: Vector3[], closed: boolean, wide: number, dash: number, gap: number): void {
    const key = `${closed}${wide}${points.map((p) => p.toArray().map((v) => v.toFixed(3))).join()}`;
    if (key === this.shape) return;
    this.shape = key;
    this.clear();
    const spots: Matrix4[] = [], n = points.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = points[i], b = points[(i + 1) % n], len = a.distanceTo(b);
      if (len < 0.05) continue;
      const count = Math.max(1, Math.round((len + gap) / (dash + gap))), step = len / count, on = step - gap;
      const turn = new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), b.clone().sub(a).normalize());
      for (let k = 0; k < count; k++) spots.push(new Matrix4().compose(a.clone().lerp(b, (k + 0.5) / count), turn, new Vector3(Math.max(0.05, on), 1, 1)));
    }
    if (!spots.length) return;
    const g = new BoxGeometry(1, 0.03, wide);
    this.mesh = new InstancedMesh(g, this.material, spots.length);
    spots.forEach((m, i) => this.mesh!.setMatrixAt(i, m));
    this.mesh.frustumCulled = false; this.mesh.raycast = () => {};
    this.group.add(this.mesh);
  }
  clear(): void { if (this.mesh) { this.group.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.dispose(); this.mesh = null; } }
  dispose(): void { this.clear(); this.material.dispose(); }
}
/** The four corners of a rectangle, pulled in a little, at height y. */
export const ring = (r: Rect, y: number, inset = 0.06): Vector3[] => [[r.x + inset, r.z + inset], [r.x + r.w - inset, r.z + inset], [r.x + r.w - inset, r.z + r.d - inset], [r.x + inset, r.z + r.d - inset]].map(([x, z]) => new Vector3(x, y, z));

/** White cell lines on the free part of the deck, fading away from the block in hand. */
export class CellGrid {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  private shape = '';
  constructor() {
    this.mesh = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ vertexColors: true, transparent: true, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.mesh.raycast = () => {}; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }
  draw(cells: Point[], about: Rect, y: number): void {
    const key = JSON.stringify([cells, about, y]);
    if (key === this.shape) return;
    this.shape = key;
    const pos: number[] = [], col: number[] = [], half = 0.022;
    const alpha = (x: number, z: number) => {
      const dx = Math.max(about.x - x, 0, x - about.x - about.w), dz = Math.max(about.z - z, 0, z - about.z - about.d);
      return 0.95 * Math.max(0, 1 - Math.hypot(dx, dz) / 2.4);
    };
    const seen = new Set<string>();
    const line = (x0: number, z0: number, x1: number, z1: number) => {
      const id = `${x0},${z0},${x1},${z1}`;
      if (seen.has(id)) return;
      seen.add(id);
      const flat = z0 === z1, [ax, az, bx, bz] = flat ? [x0 - half, z0 - half, x1 + half, z1 + half] : [x0 - half, z0 - half, x1 + half, z1 + half];
      const p = [[ax, az], [ax, bz], [bx, bz], [ax, az], [bx, bz], [bx, az]];
      for (const [x, z] of p) { pos.push(x, y, z); col.push(1, 1, 1, alpha(flat ? x : x0, flat ? z0 : z)); }
    };
    for (const c of cells) { line(c.x, c.z, c.x + 1, c.z); line(c.x, c.z + 1, c.x + 1, c.z + 1); line(c.x, c.z, c.x, c.z + 1); line(c.x + 1, c.z, c.x + 1, c.z + 1); }
    this.mesh.geometry.dispose();
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 4));
    this.mesh.geometry = g;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** A straight dark rope between two points. */
export class Rope {
  readonly mesh: Mesh;
  private static geometry = new CylinderGeometry(1, 1, 1, 6, 1, true);
  constructor(material: Material, private r: number) { this.mesh = new Mesh(Rope.geometry, material); this.mesh.castShadow = false; this.mesh.frustumCulled = false; this.mesh.raycast = () => {}; }
  between(a: Vector3, b: Vector3): void {
    const len = a.distanceTo(b);
    this.mesh.position.copy(a).lerp(b, 0.5); this.mesh.scale.set(this.r, len, this.r);
    this.mesh.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize());
  }
}

/** A round grip with two arrows along `dir`, always drawn on top and always finger sized. */
export class Grip {
  readonly group = new Group();
  private white = mark('#ffffff', { depthTest: false, transparent: true });
  private coral = mark(CORAL, { depthTest: false, transparent: true });
  constructor() {
    this.white.color.multiplyScalar(1.8); this.coral.color.multiplyScalar(1.4);
    const ball = new Mesh(new SphereGeometry(1, 24, 16), this.white), core = new Mesh(new SphereGeometry(0.76, 24, 16), this.coral);
    const arrows = new Mesh(mergeGeometries([1, -1].map((s) => new ConeGeometry(0.62, 0.85, 16).rotateZ((-Math.PI / 2) * s).translate(1.75 * s, 0, 0))), this.white);
    [arrows, ball, core].forEach((m, i) => { m.renderOrder = 50 + i; m.raycast = () => {}; this.group.add(m); });
  }
  /** `size` is the radius in metres that looks right at this distance. */
  at(p: Vector3, dir: Point, size: number, on: boolean): void {
    this.group.position.copy(p); this.group.rotation.y = Math.atan2(-dir.z, dir.x); this.group.scale.setScalar(size * (on ? 1.25 : 1));
  }
  dispose(): void { this.white.dispose(); this.coral.dispose(); this.group.traverse((m) => { if (m instanceof Mesh) m.geometry.dispose(); }); }
}
