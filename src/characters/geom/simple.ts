import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import type { Part } from './person';
import { B } from './rig';

/** Which limb each bone is in: 0 for the trunk and head. */
const LIMB = new Map<number, number>(Object.entries(B).map(([name, i]) => { const arm = /^(swing|upper|fore|twist|hand)/.test(name), leg = /^(thigh|shin|foot|toe)/.test(name); return [i, arm || leg ? (arm ? 1 : 3) + (name.endsWith('R') ? 1 : 0) : 0]; }));

/**
 * Someone seen from across the harbour: the same person with nearby corners gathered together,
 * in one mesh. About a third of the triangles and a single draw call. Only corners of the same limb are gathered, or two
 * legs side by side would be welded into one.
 */
export function simplify(parts: Part[], headY: number): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], si: number[] = [], sw: number[] = [], n: number[] = [], idx: number[] = [], seen = new Set<string>(), cells = new Map<string, number>();
  parts.forEach(({ geometry: g, key }, part) => {
    const skin = key === 'people:skin' ? 0 : part; // cloth and skin keep their own colours
    const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, I = g.attributes.skinIndex, W = g.attributes.skinWeight, map = new Int32Array(P.count), pull = [0, 0, 0, 0, 0];
    for (let i = 0; i < P.count; i++) {
      pull.fill(0); for (let q = 0; q < 4; q++) pull[LIMB.get(I.getComponent(i, q)) ?? 0] += W.getComponent(i, q); const limb = pull.indexOf(Math.max(...pull));
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), s = y > headY ? 0.03 : 0.045, k = `${Math.round(x / s)},${Math.round(y / s)},${Math.round(z / s)},${Math.round(N.getZ(i))},${limb},${skin},${C.getX(i) > 0.35 ? 1 : 0}${C.getZ(i) > 0.3 ? 1 : 0}`;
      let j = cells.get(k);
      if (j === undefined) { j = n.length; cells.set(k, j); n.push(0); pos.push(0, 0, 0); nor.push(0, 0, 0); col.push(0, 0, 0); for (let q = 0; q < 4; q++) { si.push(I.getComponent(i, q)); sw.push(W.getComponent(i, q)); } }
      n[j]++; pos[j * 3] += x; pos[j * 3 + 1] += y; pos[j * 3 + 2] += z;
      for (let q = 0; q < 3; q++) { nor[j * 3 + q] += N.getComponent(i, q); col[j * 3 + q] += C.getComponent(i, q); }
      map[i] = j;
    }
    const ix = g.index!; for (let t = 0; t < ix.count; t += 3) { const a = map[ix.getX(t)], b = map[ix.getX(t + 1)], c = map[ix.getX(t + 2)]; if (a === b || b === c || a === c) continue; const k = [a, b, c].sort((p, q) => p - q).join(); if (seen.has(k)) continue; seen.add(k); idx.push(a, b, c); }
  });
  n.forEach((k, j) => { const l = Math.hypot(nor[j * 3], nor[j * 3 + 1], nor[j * 3 + 2]) / k; for (let q = 0; q < 3; q++) { pos[j * 3 + q] /= k; col[j * 3 + q] /= k; }
    // Thin things such as spokes gather corners that face opposite ways and cancel out. A normal of nothing draws as black and white specks.
    if (l > 0.05) for (let q = 0; q < 3; q++) nor[j * 3 + q] /= l * k; else { nor[j * 3] = nor[j * 3 + 2] = 0; nor[j * 3 + 1] = 1; } });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(n.length * 2), 2));
  g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(si), 4)); g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(sw), 4)); g.setIndex(idx); g.boundingSphere = new Sphere(new Vector3(0, 0.9, 0), 1.6);
  return g;
}
