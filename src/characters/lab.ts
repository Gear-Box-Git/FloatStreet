import { Group, Mesh, Vector3, type WebGLRenderer } from 'three';
import { addLabView } from '@/app/labViews';
import type { Surface } from '@/art/contracts';
import type { Resident } from '@/core/types';
import { PEOPLE } from '@/content/people/starters';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { ANIMS, type Mood } from './contracts';
import { buildPerson } from './geom/person';
import { peopleMaterial, type PeopleSurface } from './materials';
import { dressingScene } from './dressing';
import { Person } from './view';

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

/** The lab's light is set for furniture. This is nearer to a bright day on deck. */
const daylight = (renderer: WebGLRenderer) => { renderer.toneMappingExposure = 0.92; };
/** ?person=mara&anim=wave&mood=happy&t=1.2 or &anim=all for everyone doing everything. */
addLabView('person', (into, q, env) => {
  daylight(env.renderer); const ids = (q.get('person') || 'mara').split(','), anims = q.get('anim') === 'all' ? [...ANIMS] : (q.get('anim') ?? 'idle').split(','), gap = Number(q.get('gap') ?? 1.1), n = Math.max(ids.length, anims.length), cols = Number(q.get('cols') ?? n);
  const all = Array.from({ length: n }, (_, i) => {
    const v = new Person(env.art, labPerson(ids[i % ids.length], q)), a = anims[i % anims.length], row = Math.floor(i / cols); v.root.position.set(((i % cols) - (Math.min(n, cols) - 1) / 2) * gap, a.startsWith('sit') ? 0.45 : a === 'sleep' ? 0.5 : 0, -row * 1.7);
    if (q.has('seated')) { v.setSeated(true); v.root.position.y = 0.45; } v.play(a, 0); v.setMood((q.get('mood') ?? 'neutral') as Mood); v.setTalking(a.startsWith('talk') || q.has('talk')); v.setSpeed(a === 'walk' ? Number(q.get('speed') ?? 1.2) : Number(q.get('speed') ?? 0)); if (q.has('look')) v.lookAt(new Vector3(...q.get('look')!.split(',').map(Number))); if (q.has('simple')) v.setDetail(1); into.add(v.root); return v;
  });
  return (dt) => all.forEach((v) => v.update(dt));
});

/** ?crew: everyone in a row on a wooden floor against a teal wall. */
const CREW: [string, string, string][] = [['theo', 'wave', 'happy'], ['noor', 'listen', 'happy'], ['finn', 'idle', 'happy'], ['mara', 'pose', 'happy'], ['oda', 'idle', 'happy'], ['ellis', 'idle', 'neutral'], ['wren', 'pose', 'neutral'], ['pip', 'wave', 'happy']];
addLabView('crew', (into, q, env) => {
  daylight(env.renderer); const k = env.art.kit(look('white'));
  k.box([14, 5, 0.1], [0, 2.5, -1.3], { surface: 'paint', colour: '#86a9a8', round: 0 }).box([14, 0.17, 0.03], [0, 0.085, -1.235], { surface: 'paint', colour: 'white', round: 0.008 }).box([14, 0.06, 6], [0, -0.03, 1.6], { surface: 'plank', colour: '#b98a5e', round: 0 }); into.add(env.art.toObject(k.finish().parts));
  const all = CREW.map(([id, a, m], i) => { const v = new Person(env.art, labPerson(id, q)); v.root.position.x = (i - 3.5) * 1.02; v.root.rotation.y = (3.5 - i) * 0.05; v.play(a, 0); v.setMood(m as Mood); into.add(v.root); return v; });
  return (dt) => all.forEach((v) => v.update(dt));
});
/** ?dressing=mara: the dressing room from the front. */
addLabView('dressing', (into, q, env) => {
  env.renderer.toneMappingExposure = 1.0; env.scene.traverse((o) => { if ('isLight' in o) o.visible = false; }); env.scene.environmentIntensity = 0.42;
  const room = dressingScene(env.art), v = new Person(env.art, labPerson(q.get('dressing') || 'mara', q)); v.root.rotation.y = Number(q.get('turn') ?? 0.18); v.root.position.y = 0.022; v.setMood('happy'); v.play(q.get('anim') ?? 'pose', 0);
  const m = v.reflection(); m.matrixAutoUpdate = false; m.matrix.makeScale(1, 1, -1).setPosition(0, 0, -2.9); room.add(v.root, m); into.add(room); return (dt) => v.update(dt);
});
