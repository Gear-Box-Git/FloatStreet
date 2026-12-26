import type { Rect } from '@/build/layout';
import type { Side } from '@/core/types';

/**
 * Footprints as sets of 1 m cells. Rooms can form any shape, so roofs, trims and railings all work
 * from cells rather than assuming a box. Pure, no three.js.
 */
const key = (x: number, z: number) => x * 4096 + z;
/** A run of outline facing `side`, from (x0,z0) towards +x or +z. */
export interface Edge { side: Side; x0: number; z0: number; x1: number; z1: number; length: number }
/** `out` corners stick out, `in` corners are notches. (sx, sz) points to the open air. */
export interface Corner { x: number; z: number; kind: 'out' | 'in'; sx: 1 | -1; sz: 1 | -1 }

export class Cells {
  private set = new Set<number>();
  readonly list: { x: number; z: number }[] = [];
  readonly box = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
  constructor(rects: Rect[], without?: Cells) {
    for (const r of rects) for (let x = r.x; x < r.x + r.w; x++) for (let z = r.z; z < r.z + r.d; z++) {
      if (this.set.has(key(x, z)) || without?.has(x, z)) continue;
      this.set.add(key(x, z)); this.list.push({ x, z });
      this.box.x0 = Math.min(this.box.x0, x); this.box.x1 = Math.max(this.box.x1, x + 1);
      this.box.z0 = Math.min(this.box.z0, z); this.box.z1 = Math.max(this.box.z1, z + 1);
    }
  }
  get empty(): boolean { return this.list.length === 0; }
  has(x: number, z: number): boolean { return x >= 0 && z >= 0 && this.set.has(key(x, z)); }
}

/** Outline runs. Edges against `beside` (a taller storey, say) are left out. */
export function edgesOf(c: Cells, beside?: Cells): Edge[] {
  const out: Edge[] = [];
  const { x0, z0, x1, z1 } = c.box;
  const scan = (side: Side, dx: number, dz: number) => {
    const across = dz !== 0;
    const [a0, a1, b0, b1] = across ? [z0, z1, x0, x1] : [x0, x1, z0, z1];
    for (let a = a0; a < a1; a++) {
      let from = -1;
      for (let b = b0; b <= b1; b++) {
        const [x, z] = across ? [b, a] : [a, b];
        const edge = b < b1 && c.has(x, z) && !c.has(x + dx, z + dz) && !beside?.has(x + dx, z + dz);
        if (edge && from < 0) from = b;
        if (!edge && from >= 0) {
          const line = a + (dx + dz > 0 ? 1 : 0);
          out.push(across ? { side, x0: from, z0: line, x1: b, z1: line, length: b - from } : { side, x0: line, z0: from, x1: line, z1: b, length: b - from });
          from = -1;
        }
      }
    }
  };
  if (!c.empty) { scan('n', 0, -1); scan('s', 0, 1); scan('w', -1, 0); scan('e', 1, 0); }
  return out;
}

export function cornersOf(c: Cells): Corner[] {
  const out: Corner[] = [];
  if (c.empty) return out;
  for (let x = c.box.x0; x <= c.box.x1; x++) for (let z = c.box.z0; z <= c.box.z1; z++) {
    const quads = ([[-1, -1], [1, -1], [-1, 1], [1, 1]] as [1 | -1, 1 | -1][]).map(([sx, sz]) => ({ sx, sz, on: c.has(sx < 0 ? x - 1 : x, sz < 0 ? z - 1 : z) }));
    const on = quads.filter((q) => q.on), off = quads.filter((q) => !q.on);
    const flip = (n: 1 | -1) => -n as 1 | -1;
    if (on.length === 1 || (on.length === 2 && on[0].sx !== on[1].sx && on[0].sz !== on[1].sz)) for (const q of on) out.push({ x, z, kind: 'out', sx: flip(q.sx), sz: flip(q.sz) });
    if (on.length === 3) out.push({ x, z, kind: 'in', sx: off[0].sx, sz: off[0].sz });
  }
  return out;
}

/** The fewest big rectangles that cover the shape. They may overlap, which is what makes valleys between roof wings. */
export function coverRects(c: Cells): Rect[] {
  const found: Rect[] = [];
  for (const { x, z } of c.list) {
    let depth = Infinity;
    for (let w = 1; c.has(x + w - 1, z); w++) {
      let d = 0;
      while (d < depth && c.has(x + w - 1, z + d)) d++;
      depth = Math.min(depth, d);
      const r = { x, z, w, d: depth };
      const strip = (px: number, pz: number, nx: number, nz: number) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (!c.has(px + i, pz + j)) return false; return true; };
      if (!strip(x + w, z, 1, depth) && !strip(x - 1, z, 1, depth) && !strip(x, z - 1, w, 1) && !strip(x, z + depth, w, 1)) found.push(r);
    }
  }
  const left = new Set(c.list.map((p) => key(p.x, p.z))), out: Rect[] = [];
  const gain = (r: Rect) => { let n = 0; for (let i = 0; i < r.w; i++) for (let j = 0; j < r.d; j++) if (left.has(key(r.x + i, r.z + j))) n++; return n; };
  while (left.size) {
    const best = found.map((r) => ({ r, g: gain(r) })).sort((a, b) => b.g - a.g || b.r.w * b.r.d - a.r.w * a.r.d)[0];
    out.push(best.r);
    for (let i = 0; i < best.r.w; i++) for (let j = 0; j < best.r.d; j++) left.delete(key(best.r.x + i, best.r.z + j));
  }
  return out;
}

/**
 * How far in from the outline, measured so that a roof of equal pitch rises by this times its slope.
 * Cells in `beside` do not count as outline, so a lower roof climbs towards the wall it leans on.
 */
export function insetAt(c: Cells, px: number, pz: number, beside?: Cells): number {
  let best = Infinity;
  for (let x = c.box.x0 - 1; x <= c.box.x1; x++) for (let z = c.box.z0 - 1; z <= c.box.z1; z++) {
    if (c.has(x, z) || beside?.has(x, z)) continue;
    const d = Math.max(x - px, px - x - 1, z - pz, pz - z - 1, 0);
    if (d < best) best = d;
  }
  return best;
}

/** A rectangle with bites taken out, as smaller rectangles. */
export function rectMinus(r: Rect, holes: Rect[]): Rect[] {
  let parts = [r];
  for (const h of holes) parts = parts.flatMap((p) => {
    const x0 = Math.max(p.x, h.x), x1 = Math.min(p.x + p.w, h.x + h.w), z0 = Math.max(p.z, h.z), z1 = Math.min(p.z + p.d, h.z + h.d);
    if (x1 - x0 < 1e-6 || z1 - z0 < 1e-6) return [p];
    return [
      { x: p.x, z: p.z, w: p.w, d: z0 - p.z }, { x: p.x, z: z1, w: p.w, d: p.z + p.d - z1 },
      { x: p.x, z: z0, w: x0 - p.x, d: z1 - z0 }, { x: x1, z: z0, w: p.x + p.w - x1, d: z1 - z0 },
    ].filter((q) => q.w > 1e-6 && q.d > 1e-6);
  });
  return parts;
}
