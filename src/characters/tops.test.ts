import { describe, expect, it } from 'vitest';
import '@/content';
import { PEOPLE } from '@/content/people/starters';
import type { Body } from '@/core/types';
import { clothing, type ClothingDef } from '@/data/defs';
import { buildPerson, LIMIT, TAGS } from './geom/person';

/** Everything in the second wardrobe for the upper body. */
const PIECES = ['top-vest', 'top-polo', 'top-hoodie', 'top-blouse', 'top-wrap', 'top-waistcoat', 'top-kurta', 'top-pyjama', 'top-rash', 'top-sailor',
  'coat-cardigan', 'coat-raincoat', 'coat-duffle', 'coat-denim', 'coat-gilet', 'coat-robe', 'coat-apron', 'coat-wrap',
  'dress-wrap', 'dress-shirt', 'dress-pinafore', 'dress-kaftan', 'dress-swimsuit', 'dress-swimtunic', 'dress-boiler', 'dress-nightshirt', 'dress-party'];
const OCCASIONS = ['everyday', 'work', 'party', 'swim', 'sleep', 'cold'];
const SMALL: Partial<Body> = { weight: 0, height: 0, muscle: 0, shoulders: 0, hips: 0, chest: 0 }, BIG: Partial<Body> = { weight: 1, height: 1, muscle: 1, shoulders: 1, hips: 1, chest: 1 };
const wear = (d: ClothingDef, who: string, body: Partial<Body>, shape: Record<string, number>, c?: [string, string, string]) => {
  const r = structuredClone(PEOPLE[who]); Object.assign(r.body, body); r.outfits.everyday = { [d.layer]: { def: d.id, look: { ...d.look, c: c ?? d.look.c, shape } } }; return buildPerson(r);
};
/** Triangles that belong to the garment itself, before anything is thinned. */
const own = (b: ReturnType<typeof buildPerson>, layer: string) => b.parts.reduce((n, p) => n + (p.key.startsWith('art:') ? Array.from(p.geometry.userData.tags as Uint8Array).filter((g) => TAGS[g >> 2] === layer).length : 0), 0);

describe('tops, coats and dresses', () => {
  it('describes each piece properly', () => {
    for (const id of PIECES) {
      const d = clothing.get(id); expect(d.tags?.length, id).toBeGreaterThan(0); expect(d.tags!.every((t) => OCCASIONS.includes(t)), id).toBe(true);
      expect(new Set(d.parts).size, id).toBe(3); expect(d.sliders!.length, id).toBeGreaterThan(0); expect(d.sliders!.length, id).toBeLessThanOrEqual(3); expect(d.price).toBeGreaterThan(9); expect(d.price).toBeLessThan(95);
      expect(d.layer === 'dress', id).toBe(!!d.hides?.includes('legs'));
    }
    for (const o of OCCASIONS) expect(PIECES.filter((id) => clothing.get(id).tags!.includes(o)).length, o).toBeGreaterThan(2);
  });
  for (const [name, who, body] of [['small', 'mara', SMALL], ['big', 'mara', BIG], ['child', 'pip', {}], ['elder', 'oda', { weight: 0.9 }]] as const) it(`cuts every piece for a ${name} body`, () => {
    for (const [i, id] of PIECES.entries()) for (const v of name === 'elder' ? [i % 2] : [0, 1]) {
      const d = clothing.get(id), b = wear(d, who, body, Object.fromEntries(d.sliders!.map((s) => [s.id, v])));
      for (const p of b.parts) for (const n of ['position', 'normal', 'skinWeight'] as const) expect(p.geometry.attributes[n].array.every(Number.isFinite), `${id} ${p.key} ${n}`).toBe(true);
      expect(own(b, d.layer), `${id} at ${v}`).toBeLessThan(5200); if (who !== 'oda') expect(b.parts.reduce((n, p) => n + p.geometry.index!.count / 3, 0), id).toBeLessThanOrEqual(LIMIT + 50);
    }
  }, 60000);
  it('uses all three colours on every piece', () => {
    // Green, blue and magenta never turn up in skin or hair, so one build shows whether each part is really there.
    const is = [(r: number, g: number, b: number) => g > 2 * r && g > 2 * b, (r: number, g: number, b: number) => b > 2 * r && b > 2 * g, (r: number, g: number, b: number) => r > 2 * g && b > 2 * g];
    for (const id of PIECES) {
      const d = clothing.get(id), b = wear({ ...d, look: { ...d.look, print: null } }, 'mara', {}, {}, ['#00ff00', '#0000ff', '#ff00ff']), cs = b.parts.filter((p) => p.key.startsWith('art:')).map((p) => p.geometry.attributes.color);
      is.forEach((f, i) => expect(cs.some((c) => Array.from({ length: c.count }, (_, k) => k).some((k) => f(c.getX(k), c.getY(k), c.getZ(k)))), `${id} ${d.parts[i]}`).toBe(true));
    }
  }, 60000);
  it('makes every slider matter', () => {
    const at = (b: ReturnType<typeof buildPerson>) => b.parts.filter((p) => p.key.startsWith('art:')).flatMap((p) => [...p.geometry.attributes.position.array]);
    for (const id of PIECES) { const d = clothing.get(id), all = Object.fromEntries(d.sliders!.map((s) => [s.id, 0])), lo = at(wear(d, 'mara', {}, all)); for (const s of d.sliders!) { const hi = at(wear(d, 'mara', {}, { ...all, [s.id]: 1 })); expect(lo.length !== hi.length || lo.some((x, k) => Math.abs(x - hi[k]) > 0.008), `${id} ${s.name}`).toBe(true); } }
  }, 60000);
});
