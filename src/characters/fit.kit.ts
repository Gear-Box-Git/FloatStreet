import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Resident } from '@/core/types';
import type { Anim } from './contracts';
import { pose } from './anim/clips';
import { Poser } from './anim/poser';
import { TAGS, type Built, type Tag } from './geom/person';

/**
 * For tests: looks at a finished person from all sides without a screen, and says where one layer shows through another.
 * It knows nothing of how clothes are made to fit, only what a camera would see.
 */
export type Stance = 'stand' | 'sit' | 'chair' | `walk${number}`;
export interface Flat { p: Float32Array; index: ArrayLike<number>; tag: Uint8Array | number; /** By point: 0 trunk, 1 left arm, 2 right arm. */ limb: Uint8Array }
/** Every mesh with its bones applied. `walk0.25` is a quarter of the way through a stride. */
export function posed(b: Built, r: Resident, stance: Stance): Flat[] {
  const { m, rig } = b, p = new Poser(m, rig), walk = stance.startsWith('walk') ? Number(stance.slice(4)) : null, leg = m.hip[1];
  pose(p, (walk !== null ? 'walk' : stance === 'stand' ? 'idle' : 'sit') as Anim, { m, t: 1, now: 1, seed: 0.3, speed: walk !== null && stance !== 'chair' ? 1.2 : 0, way: (walk ?? 0) * leg * 1.7, walk: r.walk, posture: stance === 'sit' || stance === 'chair' ? stance : 'stand', seat: 0.45, cane: false, elder: m.elder, child: m.child });
  const at = new Vector3(), q = new Quaternion(), one = new Vector3(1, 1, 1), M = rig.names.map((n, i) => { p.world(n, at, q); return new Matrix4().compose(at, q, one).multiply(rig.bind[i].clone().invert()).elements; });
  return b.parts.map(({ key, geometry: g }) => {
    const P = g.attributes.position.array, I = g.attributes.skinIndex.array, W = g.attributes.skinWeight.array, out = new Float32Array(P.length);
    for (let i = 0; i < P.length / 3; i++) for (let k = 0; k < 4; k++) { const w = W[i * 4 + k]; if (!w) continue; const e = M[I[i * 4 + k]], x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; for (let a = 0; a < 3; a++) out[i * 3 + a] += w * (e[a] * x + e[a + 4] * y + e[a + 8] * z + e[a + 12]); }
    const limb = new Uint8Array(P.length / 3).map((_, i) => { let l = 0, r = 0; for (let k = 0; k < 4; k++) { const n = rig.names[I[i * 4 + k]]; if (/^(swing|upper|fore|twist|hand)/.test(n)) if (n.endsWith('L')) l += W[i * 4 + k]; else r += W[i * 4 + k]; } return l > 0.5 ? 1 : r > 0.5 ? 2 : 0; });
    return { p: out, limb, index: g.index!.array, tag: key.startsWith('art:') || /hair|curl|plait/.test(key) ? (g.userData.tags as Uint8Array) : key === 'people:skin' ? 0 : 255 };
  });
}
export interface Look { /** Pixels where `inner` is seen in front of `outer` cloth that is just behind it on the same limb. */ poke: number; /** Pixels of `outer` seen. */ shown: number; at: [number, number, number][] }
const PX = 0.006, W = 230, H = 340;
/** Looks level from `turns` sides. `deep` is how far in front of the outer layer the inner one may be and still count. */
export function peek(parts: Flat[], outer: Tag, inner: Tag[], o: { turns?: number; deep?: number; pitch?: number; low?: number; high?: number } = {}): Look {
  const turns = o.turns ?? 8, deep = o.deep ?? 0.035, out: Look = { poke: 0, shown: 0, at: [] }, O = TAGS.indexOf(outer), In = new Set(inner.map((x) => TAGS.indexOf(x)));
  for (let v = 0; v < turns; v++) {
    const a = (v / turns) * Math.PI * 2 + 0.2, sn = Math.sin(a), cs = Math.cos(a), near = new Float32Array(W * H).fill(-9), who = new Uint8Array(W * H).fill(255), part = new Uint8Array(W * H), cloth = [0, 1, 2].map(() => new Float32Array(W * H).fill(-9));
    for (const { p, index, tag, limb } of parts) for (let t = 0; t < index.length; t += 3) {
      const g = typeof tag === 'number' ? tag : tag[t / 3] >> 2; if (g === 255) continue; const s = [0, 1, 2].map((k) => { const i = index[t + k] * 3; return [(p[i] * cs - p[i + 2] * sn) / PX + W / 2, p[i + 1] / PX + 4, p[i] * sn + p[i + 2] * cs]; }), [A, B, C] = s, area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (area < 1e-6) continue; // cloth and skin are drawn from the front only
      const nz = area * PX * PX, slope = Math.hypot((B[1] - A[1]) * PX * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]) * PX, (B[2] - A[2]) * (C[0] - A[0]) * PX - (B[0] - A[0]) * PX * (C[2] - A[2]), nz), face = nz / slope > 0.3, l = limb[index[t]];
      for (let y = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))); y <= Math.min(H - 1, Math.max(A[1], B[1], C[1])); y++) for (let x = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))); x <= Math.min(W - 1, Math.max(A[0], B[0], C[0])); x++) {
        const u = ((B[0] - x) * (C[1] - y) - (B[1] - y) * (C[0] - x)) / area, w = ((C[0] - x) * (A[1] - y) - (C[1] - y) * (A[0] - x)) / area; if (u < 0 || w < 0 || u + w > 1) continue; const z = u * A[2] + w * B[2] + (1 - u - w) * C[2], i = y * W + x; if (z > near[i]) { near[i] = z; who[i] = g; part[i] = l; } if (g === O && face && z > cloth[l][i]) cloth[l][i] = z;
      }
    }
    for (let i = 0; i < W * H; i++) { if (who[i] === O) out.shown++; else if (In.has(who[i]) && near[i] - cloth[part[i]][i] < deep && near[i] - cloth[part[i]][i] > 0.0006) { const y = ((i / W | 0) - 4) * PX; if (y < (o.low ?? -9) || y > (o.high ?? 9)) continue; out.poke++; if (out.at.length < 400) out.at.push([v, (i % W - W / 2) * PX, y]); } }
  }
  return out;
}
