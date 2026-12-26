import { Group, Mesh } from 'three';
import { addLabView } from '@/app/labViews';
import type { Surface } from '@/art/contracts';
import type { Resident } from '@/core/types';
import { PEOPLE } from '@/content/people/starters';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { buildPerson } from './geom/person';
import { peopleMaterial, type PeopleSurface } from './materials';

/** ?person=mara&b=weight:1&f=nose:1&wear=dress-tiered,shoes-loafers&s=length:1 */
export function labPerson(id: string, q: URLSearchParams): Resident {
  const r = structuredClone(PEOPLE[id] ?? PEOPLE.mara), pairs = (k: string) => (q.get(k) ?? '').split(',').filter(Boolean).map((p) => p.split(':') as [string, string]);
  for (const [k, v] of pairs('b')) (r.body as unknown as Record<string, unknown>)[k] = Number.isNaN(+v) ? v : +v;
  for (const [k, v] of pairs('f')) r.body.face[k] = +v;
  const shape = Object.fromEntries(pairs('s').map(([k, v]) => [k, +v]));
  if (q.has('wear')) { r.outfits.everyday = {}; for (const [w, c] of pairs('wear')) { const d = clothing.get(w); r.outfits.everyday[d.layer] = { def: w, look: { ...d.look, c: c ? (c.split('.') as [string, string, string]) : d.look.c, shape } }; } }
  else for (const p of Object.values(r.outfits.everyday!)) Object.assign(p.look.shape, shape);
  if (q.has('hair')) r.hair = { def: q.get('hair')!, look: { ...r.hair.look, shape } };
  if (q.has('beard')) r.beard = { def: q.get('beard')!, look: look('hairbrown') };
  return r;
}
addLabView('still', (into, q, env) => {
  (q.get('still') || 'mara').split(',').forEach((id, i, all) => {
    const t0 = performance.now(), b = buildPerson(labPerson(id, q)), g = new Group(); let tris = 0;
    for (const p of b.parts) { const [kind, name] = p.key.split(':'), [surf, print] = name.split('|'), n = p.geometry.index!.count / 3; tris += n; g.add(Object.assign(new Mesh(p.geometry, kind === 'people' ? peopleMaterial(name as PeopleSurface) : env.art.material(surf as Surface, print || null)), { castShadow: true, receiveShadow: true })); if (q.has('info')) console.log(p.key, n); }
    console.log(id, 'triangles', tris, 'ms', Math.round(performance.now() - t0)); g.position.x = (i - (all.length - 1) / 2) * 1.15; into.add(g);
  });
});
