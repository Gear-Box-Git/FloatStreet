import { describe, expect, it } from 'vitest';
import '@/content';
import { PEOPLE } from '@/content/people/starters';
import type { Body, ClothingLayer, Outfit, Resident } from '@/core/types';
import { clothing, type ClothingDef } from '@/data/defs';
import { hexOf } from '@/data/palette';
import { buildPerson, CHAIR, LIMIT, TAGS, type Built } from './geom/person';
import { garments } from './geom/tailor';

const PIECES: Partial<Record<ClothingLayer, string[]>> = {
  legs: ['skirt-aline', 'skirt-pleated', 'skirt-long', 'skirt-wrap', 'wide', 'joggers', 'cargo', 'pyjamas', 'swim', 'shalwar'].map((x) => `legs-${x}`),
  shoes: ['boots', 'laceups', 'heels', 'hightops', 'sandals', 'flipflops', 'slippers', 'clogs', 'wellies'].map((x) => `shoes-${x}`),
  hat: ['cap', 'flatcap', 'bucket', 'captain', 'souwester', 'beret', 'bobble', 'headscarf', 'turban', 'headwrap', 'flowers', 'crown'].map((x) => `hat-${x}`),
  scarf: ['neckerchief', 'bowtie', 'tie', 'shawl', 'beads'].map((x) => `scarf-${x}`),
  glasses: ['square', 'cateye', 'sun', 'reading', 'goggles', 'sleep'].map((x) => `glasses-${x}`),
};
const all = Object.values(PIECES).flat(), TIMES = ['everyday', 'work', 'party', 'swim', 'sleep', 'cold'], MOST: Record<string, number> = { legs: 2700, shoes: 3000, hat: 2700, scarf: 2500, glasses: 2500 };
const BODIES: Record<string, Partial<Body>> = {
  small: { weight: 0, height: 0, muscle: 0, shoulders: 0, hips: 0, chest: 0 }, big: { weight: 1, height: 1, muscle: 1, shoulders: 1, hips: 1, chest: 1, face: { cheeks: 1, jaw: 1, noseLength: 1, noseBridge: 1, eyeGap: 1, ears: 1 } }, child: { age: 'child' },
};
const wear = (d: ClothingDef, body: Partial<Body>, at: number | null, c?: [string, string, string], print: string | null = null): Resident => {
  const r = structuredClone(PEOPLE.mara); Object.assign(r.body, body); r.outfits.everyday = { [d.layer]: { def: d.id, look: { c: c ?? d.look.c, print, shape: at === null ? {} : Object.fromEntries(d.sliders!.map((s) => [s.id, at])) } } }; return r;
};
const sound = (b: Built, what: string) => { for (const p of b.parts) for (const n of ['position', 'normal', 'skinWeight', 'uv'] as const) expect(Array.from(p.geometry.attributes[n].array).every(Number.isFinite), `${what} ${p.key} ${n}`).toBe(true); };
const built = new Map<string, Built>(), usual = (d: ClothingDef): Built => built.get(d.id) ?? built.set(d.id, buildPerson(wear(d, {}, null))).get(d.id)!;
/** Triangles of one garment, by colour part. */
const parts = (b: Built, d: ClothingDef): number[] => { const n = [0, 0, 0, 0], tag = TAGS.indexOf(d.layer as (typeof TAGS)[number]); for (const p of b.parts) if (p.key.startsWith('art:')) for (const x of p.geometry.userData.tags as Uint8Array) if (x >> 2 === tag) n[x & 3]++; return n; };

describe('bottoms, shoes, hats, scarves and glasses', () => {
  it('are all here, well described and priced', () => {
    for (const [layer, ids] of Object.entries(PIECES)) for (const id of ids!) {
      const d = clothing.get(id); expect(garments.has(id), id).toBe(true); expect(d.layer, id).toBe(layer); expect(d.price, id).toBeGreaterThan(0); expect(d.sliders!.length, id).toBeGreaterThan(0); expect(d.sliders!.length, id).toBeLessThanOrEqual(3);
      expect(new Set(d.parts).size, `${id} parts`).toBe(3); expect(d.tags!.length, id).toBeGreaterThan(0); for (const t of d.tags!) expect(TIMES, id).toContain(t); for (const c of d.look.c) expect(hexOf(c), `${id} ${c}`).not.toBe('#ff00ff');
      expect(/print/i.test(d.parts[1]) && !d.printable, `${id} names a print it cannot have`).toBe(false);
    }
  });
  it('dress people for every occasion', () => {
    for (const t of TIMES) for (const layer of ['legs', 'shoes'] as const) expect(clothing.all().filter((d) => d.layer === layer && d.tags?.includes(t)).length, `${t} ${layer}`).toBeGreaterThan(0);
    for (const t of TIMES) expect(all.filter((id) => clothing.get(id).tags!.includes(t)).length, t).toBeGreaterThan(4);
  });
  it('colour something with each part', () => {
    for (const id of all) { const d = clothing.get(id), n = parts(usual(d), d); d.parts.forEach((name, i) => { if (name !== 'Print') expect(n[i], `${id} ${name}`).toBeGreaterThan(0); }); }
  }, 30000);
  it('stay sound and light on every body at both ends of the sliders', () => {
    for (const id of all) for (const [who, body] of Object.entries(BODIES)) for (const at of [0, 1]) {
      const d = clothing.get(id), b = buildPerson(wear(d, body, at)), what = `${id} on ${who} at ${at}`; sound(b, what);
      const n = parts(b, d).reduce((a, x) => a + x, 0); expect(n, what).toBeGreaterThan(100); expect(n, what).toBeLessThanOrEqual(MOST[d.layer]);
    }
  }, 180000);
  it('change shape with every slider', () => {
    const size = (r: Resident, b: Built = buildPerson(r)) => { let s = 0; for (const p of b.parts) if (p.key.startsWith('art:')) for (const x of p.geometry.attributes.position.array) s += x * x + Math.abs(x) * 0.31; return s; };
    for (const id of all) { const d = clothing.get(id), as = size(wear(d, {}, null), usual(d)); for (const s of d.sliders!) { const r = wear(d, {}, null); r.outfits.everyday![d.layer]!.look.shape[s.id] = s.def < 0.5 ? 1 : 0; expect(Math.abs(size(r) - as), `${id} ${s.id}`).toBeGreaterThan(0.02); } }
  }, 180000);
  it('keep a fully dressed person within the limit', () => {
    for (const who of ['mara', 'oda', 'pip']) { const r = structuredClone(PEOPLE[who]), o = r.outfits.everyday!; for (const id of ['legs-skirt-long', 'shoes-laceups', 'hat-flowers', 'scarf-shawl', 'glasses-reading']) { const d = clothing.get(id); o[d.layer] = { def: id, look: d.look }; } const b = buildPerson(r); sound(b, who); expect(b.parts.reduce((n, p) => n + p.geometry.index!.count / 3, 0), who).toBeLessThanOrEqual(LIMIT + (r.aids.length ? CHAIR : 0) + 60); }
  });
  it('tucks trousers into wellies', () => {
    const r = structuredClone(PEOPLE.mara), o: Outfit = {}; r.outfits.everyday = o; for (const id of ['legs-jeans', 'shoes-wellies']) { const d = clothing.get(id); o[d.layer] = { def: id, look: d.look }; } const with_ = buildPerson(r), d = clothing.get('legs-jeans'); expect(parts(with_, d)[0]).toBeLessThan(parts(buildPerson(wear(d, {}, null)), d)[0]);
  });
});
