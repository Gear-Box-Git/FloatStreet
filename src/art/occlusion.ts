import { Box3, type BufferGeometry, Matrix4, Vector3 } from 'three';
import type { Surface } from './contracts';

/** What a piece touches: `floor` darkens towards y = 0, `wall` towards z = 0. */
export interface Ground { floor?: boolean; wall?: boolean }
/** A primitive as a turned box, which is close enough to cast soft shade. */
export interface Block { box: Box3; inverse: Matrix4 }
/** How dark each vertex of each piece came out. Colours do not affect it, so repainting can use it again. */
export type Shade = (Float32Array | null)[];
interface Shaded { surface: Surface; geometry: BufferGeometry; block: Block }

const GLOWS = new Set<Surface>(['glass', 'glow', 'water', 'screen']);
/** Steps out along the normal in metres, and how much each counts. */
const STEPS: [number, number][] = [[0.03, 0.25], [0.09, 0.35], [0.22, 0.4]];
const REACH = 0.22, STRENGTH = 0.55;

/**
 * Baked ambient occlusion. From each vertex we step out along the normal and ask how close the
 * other primitives are. If something is nearer than the step was long, light has trouble getting
 * in, so the vertex colour drops. It costs a few milliseconds when a piece is made and nothing per frame.
 */
export function occlude(pieces: Shaded[], ground: Ground, known?: Shade): Shade {
  if (known?.length === pieces.length) { pieces.forEach((p, i) => darken(p, known[i])); return known; }
  const shade: Shade = pieces.map(() => null);
  // Leaves are shaded where they are drawn: there are many, and as boxes they would block far too much.
  // Books and bubbles are too small and too many to be worth asking about.
  const blockers = pieces.filter((p) => !GLOWS.has(p.surface) && p.surface !== 'leaf' && p.surface !== 'paper').map((p) => {
    p.geometry.computeBoundingBox();
    return { piece: p, reach: p.geometry.boundingBox!.clone().expandByScalar(REACH), centre: p.block.box.getCenter(new Vector3()), half: p.block.box.getSize(new Vector3()).multiplyScalar(0.5), m: p.block.inverse.elements };
  });
  pieces.forEach((p, n) => {
    if (GLOWS.has(p.surface) || p.surface === 'leaf') return;
    p.geometry.computeBoundingBox();
    const near = blockers.filter((b) => b.piece !== p && b.reach.intersectsBox(p.geometry.boundingBox!));
    const pos = p.geometry.attributes.position, nrm = p.geometry.attributes.normal, seen = new Map<string, number>();
    const out = (shade[n] = new Float32Array(pos.count));
    const distance = (x: number, y: number, z: number): number => {
      let d = REACH;
      if (ground.floor) d = Math.min(d, y);
      if (ground.wall) d = Math.min(d, z);
      for (const { m, centre: c, half: h } of near) {
        const qx = Math.abs(m[0] * x + m[4] * y + m[8] * z + m[12] - c.x) - h.x, qy = Math.abs(m[1] * x + m[5] * y + m[9] * z + m[13] - c.y) - h.y, qz = Math.abs(m[2] * x + m[6] * y + m[10] * z + m[14] - c.z) - h.z;
        const s = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(0, Math.max(qx, qy, qz));
        if (s < d) d = s;
      }
      return d;
    };
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i);
      const key = `${(x * 500) | 0},${(y * 500) | 0},${(z * 500) | 0},${(nx * 4) | 0},${(ny * 4) | 0},${(nz * 4) | 0}`;
      let ao = seen.get(key);
      if (ao === undefined) {
        let shut = 0;
        for (const [d, w] of STEPS) shut += w * Math.min(1, Math.max(0, (d - distance(x + nx * d, y + ny * d, z + nz * d)) / d));
        // A vertex buried in its neighbour would drag its whole face down, so hold those back.
        if (distance(x, y, z) < -0.004) shut = Math.min(shut, 0.4);
        seen.set(key, (ao = 1 - STRENGTH * shut));
      }
      out[i] = ao;
    }
    darken(p, out);
  });
  return shade;
}
function darken(p: Shaded, by: Float32Array | null): void {
  if (!by) return;
  for (const a of [p.geometry.attributes.color, p.geometry.attributes.ink]) if (a) for (let i = 0; i < by.length; i++) a.setXYZ(i, a.getX(i) * by[i], a.getY(i) * by[i], a.getZ(i) * by[i]);
}
