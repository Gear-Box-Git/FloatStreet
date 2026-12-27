import { describe, expect, it } from 'vitest';
import '@/content';
import { PEOPLE } from '@/content/people/starters';
import { cloneLook, clothing } from '@/data/defs';
import { buildPerson } from './geom/person';
import { BONE_NAMES } from './geom/rig';
import { simplify } from './geom/simple';
import type { BufferGeometry } from 'three';

type Limb = 'armL' | 'armR' | 'legL' | 'legR' | 'trunk';
const limbOf = (bone: string): Limb => (/^(swing|upper|fore|twist|hand)/.test(bone) ? `arm${bone.endsWith('R') ? 'R' : 'L'}` : /^(thigh|shin|foot|toe)/.test(bone) ? `leg${bone.endsWith('R') ? 'R' : 'L'}` : 'trunk');
/** Faces that join two limbs, each corner belonging wholly to its own. */
function joins(g: BufferGeometry): Record<string, number> {
  const I = g.attributes.skinIndex, W = g.attributes.skinWeight, ix = g.index!, out: Record<string, number> = {};
  const own = Array.from({ length: I.count }, (_, i) => { const sum: Partial<Record<Limb, number>> = {}; for (let q = 0; q < 4; q++) { const l = limbOf(BONE_NAMES[I.getComponent(i, q)]); sum[l] = (sum[l] ?? 0) + W.getComponent(i, q); } return (Object.keys(sum) as Limb[]).find((l) => sum[l]! > 0.95 && l !== 'trunk'); });
  for (let t = 0; t < ix.count; t += 3) { const met = [...new Set([0, 1, 2].map((k) => own[ix.getX(t + k)]).filter(Boolean))].sort(); if (met.length > 1) out[met.join('+')] = (out[met.join('+')] ?? 0) + 1; }
  return out;
}

describe('people seen from far off', () => {
  const wear = (who: string, ...ids: string[]) => { const r = structuredClone(PEOPLE[who]); r.outfits.everyday = {}; r.wearing = 'everyday'; r.aids = []; for (const id of ids) { const d = clothing.get(id); r.outfits.everyday[d.layer] = { def: id, look: cloneLook(d.look) }; } const b = buildPerson(r); return { b, far: simplify(b.parts, b.m.chin[1]) }; };
  it('keep their limbs apart in everything there is to wear', () => {
    for (const d of clothing.all().filter((d) => ['legs', 'dress', 'coat', 'top'].includes(d.layer))) {
      const { far } = wear('mara', d.id), found = joins(far); // Skirts do join both legs, and only skirts may.
      if (/skirt/.test(d.id) || ['dress', 'coat', 'top'].includes(d.layer)) delete found['legL+legR'];
      expect(found, d.id).toEqual({});
    }
  }, 120000);
  it('keep their legs apart on every body', () => { for (const who of Object.keys(PEOPLE)) for (const weight of [0, 1]) { const r = structuredClone(PEOPLE[who]); r.body.weight = weight; r.aids = []; r.outfits.everyday = { legs: { def: 'legs-wide', look: cloneLook(clothing.get('legs-wide').look) } }; const b = buildPerson(r); expect(joins(simplify(b.parts, b.m.chin[1])), `${who}, weight ${weight}`).toEqual({}); } }, 120000);
  it('stay light', () => { const { b, far } = wear('mara', 'top-tee', 'legs-jeans', 'coat-duffle', 'shoes-boots'), full = b.parts.reduce((n, p) => n + p.geometry.index!.count, 0); expect(far.index!.count / full).toBeLessThan(0.4); }, 60000);
});
