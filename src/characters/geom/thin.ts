import type { BufferGeometry } from 'three';

/**
 * Takes triangles out where nobody will miss them: flat runs of cloth, the backs of heads, soles.
 * Points slide onto a neighbour, so colour, bones and pattern stay exact. Edges, seams and anything that
 * moves with an expression are left alone, and so are the places where limbs bend.
 */
export function thin(g: BufferGeometry, target: number, keepPoint?: (y: number, z: number) => boolean): void {
  const index = Uint32Array.from(g.index!.array), tags = g.userData.tags as Uint8Array, P = g.attributes.position.array, C = g.attributes.color.array, U = g.attributes.uv.array, J = g.attributes.skinIndex.array, W = g.attributes.skinWeight.array, n = P.length / 3, T = index.length / 3;
  let left = T; if (left <= target) return;
  const lock = new Uint8Array(n), alive = new Uint8Array(T).fill(1), at: number[][] = Array.from({ length: n }, () => []);
  for (const m of g.morphAttributes.position ?? []) for (let i = 0; i < n; i++) if (Math.abs(m.getX(i)) + Math.abs(m.getY(i)) + Math.abs(m.getZ(i)) > 2e-5) lock[i] = 1;
  if (keepPoint) for (let i = 0; i < n; i++) if (keepPoint(P[i * 3 + 1], P[i * 3 + 2])) lock[i] = 1;
  const twin = new Map<string, number>(), edges = new Map<number, number>();
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`, j = twin.get(k); if (j === undefined) twin.set(k, i); else lock[i] = lock[j] = 1; }
  for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) { const a = index[t * 3 + k], b = index[t * 3 + ((k + 1) % 3)], e = Math.min(a, b) * n + Math.max(a, b); at[a].push(t); edges.set(e, (edges.get(e) ?? 0) + 1); }
  for (const [e, c] of edges) if (c !== 2) lock[Math.floor(e / n)] = lock[e % n] = 1;

  const N = new Float64Array(3), normal = (a: number, b: number, c: number): number => {
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    N[0] = uy * vz - uz * vy; N[1] = uz * vx - ux * vz; N[2] = ux * vy - uy * vx; const l = Math.hypot(N[0], N[1], N[2]); if (l) { N[0] /= l; N[1] /= l; N[2] /= l; } return l / 2;
  };
  /** How much two points differ in ways other than where they are. */
  const differ = (u: number, v: number): number => {
    let d = 0; for (let k = 0; k < 3; k++) d += (C[u * 3 + k] - C[v * 3 + k]) ** 2 * 6;
    for (let k = 0; k < 4; k++) { const b = J[u * 4 + k], w = W[u * 4 + k]; if (!w) continue; let o = 0; for (let j = 0; j < 4; j++) if (J[v * 4 + j] === b) o += W[v * 4 + j]; d += (w - o) ** 2; }
    return d;
  };
  const cost = (u: number, v: number): number => {
    let e = 0, area = 0; const dx = P[v * 3] - P[u * 3], dy = P[v * 3 + 1] - P[u * 3 + 1], dz = P[v * 3 + 2] - P[u * 3 + 2];
    for (const t of at[u]) {
      const a = index[t * 3], b = index[t * 3 + 1], c = index[t * 3 + 2], s = normal(a, b, c), nx = N[0], ny = N[1], nz = N[2]; area += s; e += s * (dx * nx + dy * ny + dz * nz) ** 2;
      if (a === v || b === v || c === v) continue;
      if (normal(a === u ? v : a, b === u ? v : b, c === u ? v : c) < 1e-9 || N[0] * nx + N[1] * ny + N[2] * nz < 0.75) return Infinity;
    }
    const l = dx * dx + dy * dy + dz * dz, stretch = Math.hypot(U[u * 2] - U[v * 2], U[u * 2 + 1] - U[v * 2 + 1]); return e / (area || 1) + l * (differ(u, v) * 0.25 + 0.004) + (stretch > 0.4 ? Infinity : 0);
  };
  for (let pass = 0; pass < 8 && left > target; pass++) {
    const list: [number, number, number][] = [], busy = new Uint8Array(n);
    for (let u = 0; u < n; u++) {
      if (lock[u] || !at[u].length) continue; let best = Infinity, to = -1; const seen = new Set<number>();
      for (const t of at[u]) for (let k = 0; k < 3; k++) { const v = index[t * 3 + k]; if (v === u || seen.has(v)) continue; seen.add(v); const c = cost(u, v); if (c < best) { best = c; to = v; } }
      if (to >= 0) list.push([best, u, to]);
    }
    list.sort((a, b) => a[0] - b[0]); let moved = 0;
    for (const [, u, v] of list.slice(0, Math.ceil(list.length * 0.4))) {
      if (left <= target) break; if (busy[u] || busy[v]) continue;
      // A shared neighbour that is not across the two triangles would pinch the surface.
      const ring = new Set(at[v].flatMap((t) => [index[t * 3], index[t * 3 + 1], index[t * 3 + 2]])), mine = new Set(at[u].flatMap((t) => [index[t * 3], index[t * 3 + 1], index[t * 3 + 2]])); let shared = 0; for (const x of mine) if (x !== u && x !== v && ring.has(x)) shared++;
      if (shared !== 2) continue;
      for (const x of mine) busy[x] = 1;
      for (const t of at[u]) { const has = index[t * 3] === v || index[t * 3 + 1] === v || index[t * 3 + 2] === v; if (has) { alive[t] = 0; left--; for (let k = 0; k < 3; k++) { const x = index[t * 3 + k]; if (x !== u) at[x] = at[x].filter((o) => o !== t); } } else { for (let k = 0; k < 3; k++) if (index[t * 3 + k] === u) index[t * 3 + k] = v; at[v].push(t); } }
      at[u] = []; moved++;
    }
    if (!moved) break;
  }
  const keep: number[] = [], kept: number[] = []; for (let t = 0; t < T; t++) if (alive[t]) { keep.push(index[t * 3], index[t * 3 + 1], index[t * 3 + 2]); kept.push(tags[t]); }
  g.setIndex(keep); g.userData.tags = Uint8Array.from(kept);
}
