import { describe, expect, it } from 'vitest';
import '@/content';
import { PEOPLE } from '@/content/people/starters';
import { buildPerson } from './geom/person';

describe('people', () => {
  for (const r of Object.values(PEOPLE)) it(`builds ${r.name} within budget`, () => {
    const t0 = performance.now(), b = buildPerson(r), tris = b.parts.reduce((s, p) => s + p.geometry.index!.count / 3, 0);
    console.log(r.id, Math.round(performance.now() - t0), 'ms', tris, b.parts.map((p) => `${p.key} ${p.geometry.index!.count / 3}`).join(', '));
    expect(b.parts.length).toBeLessThanOrEqual(6);
    for (const p of b.parts) for (const a of [p.geometry.attributes.position, p.geometry.attributes.normal, p.geometry.attributes.skinWeight]) expect((a.array as Float32Array).every(Number.isFinite)).toBe(true);
    expect(tris).toBeLessThanOrEqual(14000);
  });
});
