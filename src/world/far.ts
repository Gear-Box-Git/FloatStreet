import { BufferAttribute, BufferGeometry, Color, Group, Matrix4, Mesh, ShaderMaterial, type Camera } from 'three';
import type { ArtService } from '@/art/contracts';
import { rng } from '@/core/util';
import { PANE, PLAIN } from './house/finishes';
import type { Daylight } from './daylight';
import { FEEL, Mesher, tone, type RGB, type V3 } from './house/mesher';
import { hullShape } from './props';
import { WALKWAYS } from './berths';

/**
 * What lies beyond the moorings: a second row of floating houses, boats going nowhere, and a village
 * on the far shore. Nobody can go there or tap it. It is one mesh for each side of the harbour.
 */
const PLAINLY = `h:${PLAIN}`, BOARDS = 'h:side-board', SHINGLE = 'h:roof-shingle', GLASS = `h:${PANE}`;
export interface Plot { x: number; z: number; rot: number; seed: number; /** Leave these out and the seed decides. */ hue?: string; tall?: boolean; roof?: 'gable' | 'hip' | 'deck' }
/** Kept clear of the longest quay and the largest raft on it. */
const EAST = Math.max(66, ...WALKWAYS.map((w) => w.x1 + 22)), WEST = Math.min(...WALKWAYS.map((w) => w.x0)) - 20, NORTH = -92;

/** The houses drawn at every bearing the camera likes to look. */
export const FAR_PLOTS: Record<'north' | 'west' | 'east', Plot[]> = (() => {
  const r = rng(4021), row = (n: number, at: (t: number) => [number, number], turn: number, wander: number): Plot[] => Array.from({ length: n }, (_, i) => { const [x, z] = at(i / (n - 1)); return { x: x + (r() - 0.5) * wander, z: z - r() * wander, rot: turn + (r() - 0.5) * 0.3, seed: Math.floor(r() * 1e6) }; });
  return {
    north: [...row(9, (t) => [WEST - 8 + (EAST - WEST + 10) * t, NORTH - 9], 0, 7), ...row(8, (t) => [WEST - 30 + (EAST - WEST + 70) * t, NORTH - 38], 0.05, 14)],
    west: row(5, (t) => [WEST - 18 - 12 * Math.sin(t * 3), -66 + 74 * t], 0.5, 7),
    east: row(5, (t) => [EAST + 12 + 10 * Math.sin(t * 3), -70 + 72 * t], -0.5, 7),
  };
})();
const BOATS: [number, number, number, number][] = [[-38, NORTH - 2, 0.5, 5], [22, NORTH - 5, -0.4, 6], [WEST - 10, -26, 1.2, 6], [EAST + 8, -38, 0.3, 5.5], [-150, 60, 0.8, 7], [-60, 128, 1.1, 7], [40, 142, 2.2, 8], [130, 70, 0.2, 7]];
const SIDINGS: [string, number][] = [['white', -0.05], ['harbour', -0.1], ['sage', 0], ['marigold', -0.12], ['salmon', -0.05], ['navy', 0.05], ['cream', -0.06], ['mist', 0.1]], ROOFS = ['ink', 'bark', 'navy', 'slate'];

/** A whole house in about eighty triangles. */
export function farHouse(m: Mesher, p: Plot): void {
  const r = rng(p.seed), c = Math.cos(p.rot), s = Math.sin(p.rot), at = (x: number, y: number, z: number): V3 => [p.x + x * c + z * s, y, p.z - x * s + z * c];
  const [any, shade] = SIDINGS[Math.floor(r() * SIDINGS.length)], hue = p.hue ?? any, lift = p.hue ? 0 : shade, body = tone(hue, lift), groove = tone(hue, -0.4), white = tone('white', -0.06), roof = tone(ROOFS[Math.floor(r() * ROOFS.length)], 0.06), hull = tone('navy', -0.1);
  const w = 5 + r() * 2.4, d = 4.6 + r() * 1.6, tall = (p.tall ?? r() < 0.62) ? 5.5 : 2.9, hw = w / 2, hd = d / 2, base = 0.62, top = base + tall, rw = hw + 1.5, rf = hd + 2.2, rb = hd + 0.8;
  const quad = (key: string, a: V3, b: V3, e: V3, f: V3, col: RGB, ink?: RGB) => m.quad(key, a, b, e, f, col, ink);
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, col: RGB, key = PLAINLY, ink: RGB = FEEL.paint) => {
    quad(key, at(x0, y0, z1), at(x1, y0, z1), at(x1, y1, z1), at(x0, y1, z1), col, ink); quad(key, at(x1, y0, z0), at(x0, y0, z0), at(x0, y1, z0), at(x1, y1, z0), col, ink);
    quad(key, at(x1, y0, z1), at(x1, y0, z0), at(x1, y1, z0), at(x1, y1, z1), col, ink); quad(key, at(x0, y0, z0), at(x0, y0, z1), at(x0, y1, z1), at(x0, y1, z0), col, ink);
    quad(key, at(x0, y1, z1), at(x1, y1, z1), at(x1, y1, z0), at(x0, y1, z0), col, ink);
  };
  box(-rw, -0.3, -rb, rw, base - 0.08, rf, hull); box(-rw - 0.05, base - 0.1, -rb - 0.05, rw + 0.05, base, rf + 0.05, tone('oak', -0.12));
  box(-hw, base, -hd, hw, top, hd, body, BOARDS, groove);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const px = x * hw, pz = z * hd; box(px - 0.12, base, pz - 0.12, px + 0.12, top, pz + 0.12, white); }
  if (tall > 4) box(-hw - 0.05, base + 2.68, -hd - 0.05, hw + 0.05, base + 2.86, hd + 0.05, white);
  box(-hw - 0.16, top - 0.12, -hd - 0.16, hw + 0.16, top + 0.04, hd + 0.16, white);
  // One lamp in three is out. Some people are early sleepers.
  const pane = (x: number, y: number, pw: number, ph: number, front: boolean) => {
    const lit = r() < 0.66 ? 0.25 + r() * 0.6 : -1, o = 0.03, f = 0.12, z = hd + o, frame = (g: number, k: number): [V3, V3, V3, V3] => front ? [at(x - g, y - g * 0.0 - (g - pw / 2), z + k), at(x + g, y - (g - pw / 2), z + k), at(x + g, y + ph + (g - pw / 2), z + k), at(x - g, y + ph + (g - pw / 2), z + k)] : [at(hw + o + k, y - (g - pw / 2), x + g), at(hw + o + k, y - (g - pw / 2), x - g), at(hw + o + k, y + ph + (g - pw / 2), x - g), at(hw + o + k, y + ph + (g - pw / 2), x + g)];
    const a = frame(pw / 2 + f, 0), b = frame(pw / 2, 0.02);
    quad(PLAINLY, a[0], a[1], a[2], a[3], white, FEEL.paint);
    m.poly(GLASS, b, [[0, 0], [1, 0], [1, 1], [0, 1]], tone('ink'), [1, lit, 0]);
    const bar = (p0: V3, p1: V3) => m.beam(PLAINLY, p0, p1, 0.05, 0.04, white, FEEL.paint), mid = (u: V3, v: V3): V3 => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2];
    bar(mid(b[0], b[1]), mid(b[2], b[3])); bar(mid(b[1], b[2]), mid(b[3], b[0]));
  };
  const door = r() < 0.5 ? -1 : 1, hues = ['orange', 'sun', 'harbour', 'brick', 'tide'];
  box(door * hw * 0.5 - 0.48, base, hd, door * hw * 0.5 + 0.48, base + 2.1, hd + 0.06, tone(hues[Math.floor(r() * hues.length)], -0.05));
  pane(-door * hw * 0.45, base + 0.9, 1.3, 1.25, true); pane(-hd * 0.45, base + 0.95, 1, 1.2, false); pane(hd * 0.45, base + 0.95, 1, 1.2, false);
  if (tall > 4) { for (const x of [-0.5, 0.5]) pane(x * hw, base + 3.7, 1.15, 1.2, true); pane(0, base + 3.7, 1, 1.2, false); }
  const luck = r(), kind = p.roof ? { gable: 0, hip: 0.6, deck: 0.9 }[p.roof] : luck, e = 0.38, y = top + 0.02;
  if (kind < 0.56) {
    const h = hw * 0.72, ridge = y + h, low = y - e * 0.72;
    for (const sx of [-1, 1]) { const q: [V3, V3, V3, V3] = [at(sx * (hw + e), low, hd + e), at(0, ridge, hd + e), at(0, ridge, -hd - e), at(sx * (hw + e), low, -hd - e)]; if (sx > 0) q.reverse(); m.quad(SHINGLE, ...(q.reverse() as [V3, V3, V3, V3]), roof, groove); m.beam(PLAINLY, at(sx * (hw + e), low, hd + e), at(0, ridge, hd + e), 0.08, 0.24, white, FEEL.paint); }
    for (const sz of [1, -1]) { const t: V3[] = [at(-hw, y - 0.02, sz * hd), at(hw, y - 0.02, sz * hd), at(0, y + h - 0.05, sz * hd)]; m.poly(BOARDS, sz > 0 ? t : t.reverse(), [[0, 0], [w, 0], [w / 2, h]], body, groove); }
  } else if (kind < 0.86) {
    const h = 1.7, t = Math.min(hw, hd) * 0.72, a = [at(-hw - e, y - 0.05, hd + e), at(hw + e, y - 0.05, hd + e), at(hw + e, y - 0.05, -hd - e), at(-hw - e, y - 0.05, -hd - e)], b = [at(-hw + t, y + h, hd - t), at(hw - t, y + h, hd - t), at(hw - t, y + h, -hd + t), at(-hw + t, y + h, -hd + t)];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.quad(SHINGLE, a[i], a[j], b[j], b[i], roof, groove); } m.quad(PLAINLY, b[0], b[1], b[2], b[3], roof, FEEL.paint);
    box(hw * 0.35, y, -hd * 0.4, hw * 0.35 + 0.5, y + h + 0.6, -hd * 0.4 + 0.5, tone('brick'));
  } else {
    for (const x of [-hw, hw]) for (const z of [-hd, hd]) m.beam(PLAINLY, at(x, y, z), at(x, y + 1, z), 0.08, 0.08, white, FEEL.paint);
    for (const [x0, z0, x1, z1] of [[-hw, hd, hw, hd], [hw, hd, hw, -hd], [hw, -hd, -hw, -hd], [-hw, -hd, -hw, hd]]) m.beam(PLAINLY, at(x0, y + 1, z0), at(x1, y + 1, z1), 0.08, 0.08, tone('oak'), FEEL.wood);
  }
  if (r() < 0.6) { const y1 = base + 2.55, z1 = hd + 1.35; m.quad(SHINGLE, at(-hw - 0.1, y1 - 0.36, z1), at(hw + 0.1, y1 - 0.36, z1), at(hw + 0.1, y1, hd), at(-hw - 0.1, y1, hd), roof, groove); for (const x of [-1, 0, 1]) m.beam(PLAINLY, at(x * (hw - 0.1), base, z1 - 0.12), at(x * (hw - 0.1), y1 - 0.36, z1 - 0.12), 0.1, 0.1, white, FEEL.paint); }
}
/** Little yachts with their sails put away, and one that forgot. */
function boat(m: Mesher, art: ArtService, x: number, z: number, rot: number, len: number, i: number): void {
  const k = art.kit({ c: ['white', 'navy', 'oak'], print: null, shape: {} }), at = new Matrix4().makeRotationY(rot).setPosition(x, 0.1, z), o = { matrix: at, round: 0 };
  k.geometry(hullShape(len, len * 0.32, len * 0.17, true), { surface: 'paint', colour: ['#f6f4ee', '#1f3a5f', '#cf4238', '#2f5d4a'][i % 4], matrix: at });
  k.box([len * 0.17, len * 0.1, len * 0.3], [0, len * 0.18, -len * 0.05], { surface: 'paint', colour: '#f6f4ee', ...o }); k.box([len * 0.175, len * 0.035, len * 0.2], [0, len * 0.19, -len * 0.05], { surface: 'paint', colour: '#263238', ...o });
  k.cylinder(0.035, 0.05, len * 1.15, [0, len * 0.7, len * 0.12], { surface: 'paint', colour: '#e8e2d2', sides: 5, ...o }); k.box([0.16, 0.18, len * 0.42], [0, len * 0.33, -len * 0.1], { surface: 'paint', colour: '#e8e2d2', ...o });
  if (i % 3 === 1) k.extrude([[0, 0], [len * 0.4, 0], [0, len * 0.88]], 0.03, [0, len * 0.34, len * 0.1], { surface: 'fabric', colour: i % 2 ? '#c9563c' : '#f3ecdc', rot: [0, Math.PI / 2, 0], matrix: at, round: 0 });
  for (const p of k.finish().parts) m.part(p, new Matrix4());
}

/** Low land with cottages and trees, in the same flat colours as the hills behind it. */
class Shore {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private u = { uLand: { value: new Color() }, uHaze: { value: new Color() }, uLight: { value: new Color() }, uNight: { value: 0 } };
  constructor() {
    // aKind: 0 = land and trees, 1 = painted walls, 2 = a window that wakes at dusk.
    const pos: number[] = [], col: number[] = [], kind: number[] = [], r = rng(90210), c = new Color(), R = 352;
    const quad = (a: V3, b: V3, d: V3, e: V3, hex: string, k: number) => { c.set(hex); for (const p of [a, b, d, a, d, e]) { pos.push(...p); col.push(c.r, c.g, c.b); kind.push(k); } };
    const on = (a: number, y: number, far = 0): V3 => [Math.sin(a) * (R + far), y, -Math.cos(a) * (R + far)];
    const span = (from: number, to: number, high: number, wood: number) => {
      const n = Math.round((to - from) / 0.006); let last = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n, a = from + (to - from) * t, b = from + ((to - from) * (i + 1)) / n, ease = Math.sin(Math.min(1, (t + 1 / n) * 5, (1 - t - 1 / n) * 5) * Math.PI / 2), next = i === n - 1 ? 0 : high * ease * (0.7 + 0.3 * Math.sin(a * 41) + 0.12 * Math.sin(a * 173));
        quad(on(a, -1), on(b, -1), on(b, next), on(a, last), '#4f7d5c', 0);
        // Round-headed trees along the crest.
        if (r() < wood) { const ta = a + r() * 0.004, h = next + 1.6 + r() * 2.6, w = 0.006 + r() * 0.004; for (let j = 0; j < 5; j++) { const q0 = (j / 5) * Math.PI, q1 = ((j + 1) / 5) * Math.PI; quad(on(ta - Math.cos(q0) * w, next * 0.5, 0.5), on(ta - Math.cos(q1) * w, next * 0.5, 0.5), on(ta - Math.cos(q1) * w, next * 0.5 + (h - next * 0.5) * Math.sin(q1), 0.5), on(ta - Math.cos(q0) * w, next * 0.5 + (h - next * 0.5) * Math.sin(q0), 0.5), '#3f6b4c', 0); } }
        last = next;
      }
    };
    const cottage = (a: number, y: number, s: number) => {
      const w = 0.0085 * s, h = 3.4 * s, walls = ['#f3eee2', '#e9d9b8', '#d9a08c', '#b9c9c4'][Math.floor(r() * 4)];
      quad(on(a - w, y, -2), on(a + w, y, -2), on(a + w, y + h, -2), on(a - w, y + h, -2), walls, 1); quad(on(a - w * 1.15, y + h, -2.1), on(a + w * 1.15, y + h, -2.1), on(a + w * 0.8, y + h + 1.9 * s, -1.6), on(a - w * 0.8, y + h + 1.9 * s, -1.6), '#5b4a48', 1);
      const n = 2 + Math.floor(r() * 2); for (let i = 0; i < n; i++) if (r() < 0.8) { const x = a - w * 0.65 + (w * 1.3 * i) / (n - 1), o = w * 0.13; quad(on(x - o, y + h * 0.4, -2.3), on(x + o, y + h * 0.4, -2.3), on(x + o, y + h * 0.75, -2.3), on(x - o, y + h * 0.75, -2.3), '#3a4a55', r() < 0.55 ? 2 : 1); }
    };
    span(-1.15, -0.32, 6, 0.5); span(-0.12, 0.62, 7.5, 0.42); span(0.95, 1.5, 5, 0.5); span(2.5, 3.5, 5, 0.4);
    for (const [from, to, n] of [[-0.86, -0.56, 11], [0.06, 0.36, 13], [1.1, 1.3, 6], [2.9, 3.1, 6]]) for (let i = 0; i < n; i++) cottage(from + ((to - from) * (i + r() * 0.7)) / n, 0.6 + r() * 3.4, 0.85 + r() * 0.5);
    const g = new BufferGeometry(); for (const [name, list, size] of [['position', pos, 3], ['color', col, 3], ['aKind', kind, 1]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
    this.mesh = new Mesh(g, new ShaderMaterial({
      side: 2, uniforms: this.u,
      vertexShader: 'attribute vec3 color; attribute float aKind; varying vec3 vC; varying float vK; varying float vY; void main() { vC = color; vK = aKind; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uLand, uHaze, uLight; uniform float uNight; varying vec3 vC; varying float vK; varying float vY;
        void main() {
          vec3 c = vK < 0.5 ? mix(uLand * (vC.g / 0.12) * 0.55, uLand, 0.55) : mix(vC * uLight, uLand, 0.42);
          c = mix(c, uHaze, 0.16 + 0.12 * exp(-max(vY, 0.0) * 0.3));
          if (vK > 1.5) c = mix(c, vec3(2.4, 1.35, 0.5), smoothstep(0.35, 0.75, uNight));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.renderOrder = -8; this.mesh.frustumCulled = false; this.mesh.raycast = () => {}; this.mesh.name = 'far shore';
  }
  set(d: Daylight): void {
    this.u.uLand.value.copy(d.hillNear); this.u.uHaze.value.copy(d.horizon); this.u.uNight.value = d.night;
    this.u.uLight.value.copy(d.horizon).lerp(d.sun, 0.35 * (1 - d.night)).multiplyScalar(1 - 0.82 * d.night);
  }
}

export class Far {
  readonly group = new Group();
  private sides: { g: Group; hides(c: Camera['position']): boolean }[] = []; private shore = new Shore();
  constructor(art: ArtService) {
    const hides = { north: (p: Camera['position']) => p.z < NORTH + 10, west: (p: Camera['position']) => p.x < WEST + 6, east: (p: Camera['position']) => p.x > EAST - 4 };
    for (const [side, plots] of Object.entries(FAR_PLOTS) as [keyof typeof hides, Plot[]][]) {
      const m = new Mesher(art, null, false, true);
      for (const p of plots) farHouse(m, p);
      BOATS.forEach(([x, z, rot, len], i) => { if ((z < NORTH + 5 ? 'north' : x < 0 ? 'west' : 'east') === side) boat(m, art, x, z, rot, len, i); });
      const g = m.finish();
      // Beyond the reach of the shadow picture either way.
      g.traverse((o) => { o.castShadow = false; o.matrixAutoUpdate = false; });
      this.sides.push({ g, hides: hides[side] }); this.group.add(g);
    }
    this.group.add(this.shore.mesh);
  }
  /** Light the shore, and clear a side out of the way when the camera swings round behind it. */
  set(d: Daylight, camera?: Camera): void {
    this.shore.set(d);
    if (camera) for (const s of this.sides) s.g.visible = !s.hides(camera.position);
  }
  dispose(): void { this.group.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); }); this.shore.mesh.material.dispose(); }
}
