import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';

/** A geometry as plain arrays, so it can cross between threads without being copied. */
export interface Packed { at: [name: string, array: ArrayBufferView, size: number][]; morph: [name: string, kind: 'position' | 'normal', array: ArrayBufferView][]; index: ArrayBufferView; reach: [y: number, r: number]; tags?: Uint8Array }

export function pack(g: BufferGeometry): Packed {
  const s = g.boundingSphere!;
  return {
    at: Object.entries(g.attributes).map(([name, a]) => [name, a.array, a.itemSize]), index: g.index!.array, reach: [s.center.y, s.radius], tags: g.userData.tags,
    morph: (['position', 'normal'] as const).flatMap((kind) => (g.morphAttributes[kind] ?? []).map((a): Packed['morph'][number] => [a.name, kind, a.array])),
  };
}
export function unpack(p: Packed): BufferGeometry {
  const g = new BufferGeometry(), attribute = (a: ArrayBufferView, size: number) => new BufferAttribute(a as Float32Array, size);
  for (const [name, a, size] of p.at) g.setAttribute(name, attribute(a, size));
  for (const [name, kind, a] of p.morph) { const m = attribute(a, 3); m.name = name; (g.morphAttributes[kind] ??= []).push(m); }
  g.morphTargetsRelative = p.morph.length > 0; g.setIndex(attribute(p.index, 1)); g.boundingSphere = new Sphere(new Vector3(0, p.reach[0], 0), p.reach[1]);
  if (p.tags) g.userData.tags = p.tags;
  return g;
}
export const buffers = (p: Packed): ArrayBufferLike[] => [...new Set([...p.at.map((a) => a[1].buffer), ...p.morph.map((m) => m[2].buffer), p.index.buffer, ...(p.tags ? [p.tags.buffer] : [])])];
