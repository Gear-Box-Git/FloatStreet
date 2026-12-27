import { describe, expect, it } from 'vitest';
import '@/content';
import { PEOPLE } from '@/content/people/starters';
import type { Resident } from '@/core/types';
import { hairs } from '@/data/defs';
import { Barber, hairStyles } from './geom/barber';
import { skinRgb } from './geom/buf';
import { headSurf } from './geom/head';
import { buildPerson, CHAIR, LIMIT } from './geom/person';
import { measure } from './geom/rig';

/** Braids and locs may use more, because every one is a rope. */
const most = (id: string) => (/braids|corn|locs|plait|crown/.test(id) ? 4500 : 3500);
const WHO = ['pip', 'mara', 'oda'];
const shapes = (id: string) => { const s = hairs.get(id).sliders ?? []; return [0, 1, null].map((v) => Object.fromEntries(s.map((x) => [x.id, v ?? x.def]))); };
const all = hairs.all(), hair = all.filter((h) => h.kind === 'hair'), beards = all.filter((h) => h.kind === 'beard');
const wearing = (who: string, id: string, shape: Record<string, number> = {}): Resident => { const r = structuredClone(PEOPLE[who]), look = { ...structuredClone(hairs.get(id).look), shape }; if (hairs.get(id).kind === 'beard') r.beard = { def: id, look }; else r.hair = { def: id, look }; return r; };

describe('hair', () => {
  it('has something for everyone', () => { expect(hair.length).toBeGreaterThanOrEqual(22); expect(beards.length).toBeGreaterThanOrEqual(6); for (const h of all) { expect(hairStyles.has(h.id), h.id).toBe(true); expect(h.sliders?.length ?? 0).toBeLessThanOrEqual(3); expect(h.sliders?.length ?? 0).toBeGreaterThan(0); } });
  it('keeps every style light, whole and near its head, at both ends of every slider', () => {
    for (const h of all) for (const who of WHO) {
      const r = PEOPLE[who], head = headSurf(r.body, measure(r.body));
      for (const shape of shapes(h.id)) {
        const b = new Barber(head, { ...h.look, shape }, {}, skinRgb(r.body.skin), 0, null); hairStyles.get(h.id).grow(b);
        const bufs = [b.straight, b.curly, b.plaited], n = bufs.reduce((s, x) => s + x.tris.length / 3, 0); expect(n, `${h.id} on ${who}`).toBeLessThanOrEqual(most(h.id));
        const far = Math.max(0, ...bufs.flatMap((x) => x.verts.map((v) => Math.hypot(...v.p.map((p, i) => p - head.place([0, 12, 0])[i]))))); expect(far, `${h.id} on ${who}`).toBeLessThan(0.45); expect(bufs.every((x) => x.verts.every((v) => v.p.every(Number.isFinite) && v.c.every((c) => c >= 0 && c <= 1.01)))).toBe(true);
      }
    }
  }, 60000);
  it('fits a whole person, with a hat on and with none', () => {
    for (const [i, h] of all.entries()) { const who = WHO[i % 3], r = wearing(who, h.id, shapes(h.id)[1]); if (i % 2) r.outfits.everyday!.hat = { def: 'hat-beanie', look: hairs.get('hair-bob').look };
      const b = buildPerson(r); expect(b.parts.reduce((n, p) => n + p.geometry.index!.count / 3, 0), h.id).toBeLessThanOrEqual(LIMIT + (r.aids.length ? CHAIR : 0) + 50);
      for (const p of b.parts) for (const n of ['position', 'normal', 'uv', 'color'] as const) expect(Array.from(p.geometry.attributes[n].array).every(Number.isFinite), `${h.id} ${p.key} ${n}`).toBe(true); }
  }, 60000);
  it('grows the same hair twice', () => { for (const id of ['hair-box-braids', 'hair-pixie', 'hair-curls-shoulder']) { const [a, b] = [0, 1].map(() => buildPerson(wearing('mara', id)).parts.filter((p) => /hair|curl|plait/.test(p.key)).map((p) => Array.from(p.geometry.attributes.position.array.slice(0, 900)))); expect(a).toEqual(b); } });
  it('shows the third colour wherever it is offered', () => {
    for (const h of all) { if (new Set(h.parts).size < 3) continue; const r = PEOPLE.mara, grow = (c: string) => { const b = new Barber(headSurf(r.body, measure(r.body)), { ...h.look, c: [h.look.c[0], h.look.c[1], c] }, Object.fromEntries((h.sliders ?? []).map((s) => [s.id, s.def])), [0.5, 0.4, 0.3], 0, null); hairStyles.get(h.id).grow(b); return JSON.stringify([b.straight, b.curly, b.plaited].map((x) => x.verts.map((v) => v.c))); }; expect(grow('red') === grow('teal'), h.id).toBe(false); }
  });
});

describe('hair from the inside', () => {
  it('is drawn from both sides, so no daylight shows between big curls and the far temple', async () => {
    const { DoubleSide } = await import('three'), { peopleMaterial } = await import('./materials'); for (const s of ['hair', 'curl'] as const) expect(peopleMaterial(s).side, s).toBe(DoubleSide);
  });
});
