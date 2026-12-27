/**
 * Close sheets for small things.
 *   /lab.html?shoes=shoes-boots,shoes-clogs   four angles of each pair   &on=mara &with=legs-shorts &s=height:1 &cols=8 &rowh=0.42
 *   /lab.html?hats=hat-beret,glasses-round    front, side and back of each hat, scarf or pair of glasses
 *     &on=mara,pip   people   &hair=hair-bob,hair-crop   one row each   &also=hat-beanie   worn as well   &angles=20,90,180 &tall=0.36
 */
import { Color, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { addLabView } from '@/app/labViews';
import { PEOPLE } from '@/content/people/starters';
import type { Body, Resident } from '@/core/types';
import { cloneLook, clothing, hairs } from '@/data/defs';
import { Person } from '../view';

const list = (q: URLSearchParams, k: string, d = ''): string[] => (q.get(k) ?? d).split(',').filter(Boolean), rad = (deg: number): number => (deg * Math.PI) / 180, BACK = '#7fa5a4';
const SIZES: Record<string, Partial<Body>> = { big: { weight: 1, muscle: 1, height: 1, shoulders: 1, hips: 1, chest: 1 }, small: { weight: 0, muscle: 0, height: 0, shoulders: 0, hips: 0, chest: 0 } };
type Env = Parameters<Parameters<typeof addLabView>[1]>[2];
function light(env: Env): void {
  env.renderer.toneMappingExposure = 1.0; env.scene.traverse((o) => { if ('isLight' in o) o.visible = false; }); env.scene.environmentIntensity = 0.3; env.scene.background = new Color(BACK);
  const sun = new DirectionalLight('#fff0dc', 2.3), rim = new DirectionalLight('#cfe6ff', 0.9); sun.position.set(-2.6, 4.2, 4.6); rim.position.set(3, 2.6, -1); env.scene.add(sun, rim, new HemisphereLight('#e2f1f6', '#b99a78', 0.65));
}
function dressed(who: string, q: URLSearchParams, ids: string[], base: string[]): Resident {
  const r = structuredClone(PEOPLE[who] ?? PEOPLE.mara); Object.assign(r.body, SIZES[q.get('size') ?? '']); const shape = Object.fromEntries(list(q, 's').map((p) => { const [k, v] = p.split(':'); return [k, +v]; }));
  for (const p of list(q, 'f')) { const [k, v] = p.split(':'); r.body.face[k] = +v; } for (const p of list(q, 'b')) { const [k, v] = p.split(':'); (r.body as unknown as Record<string, unknown>)[k] = Number.isNaN(+v) ? v : +v; }
  if (q.has('bald')) r.hair.def = 'hair-buzz';
  r.outfits.everyday = {}; r.aids = []; for (const id of [...base, ...ids]) { const d = clothing.get(id), look = cloneLook(d.look); if (ids.includes(id)) { Object.assign(look.shape, shape); if (q.has('print')) look.print = q.get('print'); if (q.has('c')) look.c = q.get('c')!.split(',') as typeof look.c; } r.outfits.everyday[d.layer] = { def: id, look }; }
  return r;
}
function sheet(into: Parameters<Parameters<typeof addLabView>[1]>[0], q: URLSearchParams, shots: { r: Resident; a: number }[], o: { cols: number; w: number; h: number; feet: boolean; pitch: string }): (dt: number) => void {
  const all: Person[] = [], n = Math.min(o.cols, shots.length), rows = Math.ceil(shots.length / o.cols), gap = o.feet ? 0.5 : 0.36, tilt = Math.tan(rad(Number(q.get('pitch') ?? o.pitch))) * gap; o.h += o.feet ? tilt : 0;
  shots.forEach(({ r, a }, i) => {
    const p = new Person(PEOPLE_ART!, r), row = Math.floor(i / o.cols); p.play(q.get('anim') ?? 'idle', 0); if (q.get('anim') === 'walk') p.setSpeed(1.2); p.root.position.set((i % o.cols) * o.w, -row * o.h - (o.feet ? 0 : p.headHeight), row * gap * (o.feet ? -1 : 1)); p.root.rotation.y = rad(a); into.add(p.root); all.push(p); p.root.traverse((x) => { x.frustumCulled = false; });
  });
  // A wall between rows hides the rest of the bodies behind.
  for (let row = 0; row < rows; row++) { const wall = new Mesh(new PlaneGeometry(40, 8), new MeshBasicMaterial({ color: BACK, toneMapped: false })); wall.position.set(0, o.feet ? -row * o.h + 4.0 - 0.06 : -row * o.h - o.h * 0.94 - 4, row * gap * (o.feet ? -1 : 1) + (o.feet ? -0.35 : 0.31)); into.add(wall); }
  q.set('at', `${((n - 1) * o.w) / 2},${o.feet ? -((rows - 1) * o.h) / 2 + o.h * 0.42 : -((rows - 1) * o.h) / 2 - o.h * 0.42},0`); q.set('yaw', '0'); q.set('pitch', q.get('pitch') ?? o.pitch); q.set('nofloor', '');
  if (!q.has('dist')) q.set('dist', String(Math.max(rows * o.h, (n * o.w * innerHeight) / innerWidth) / 2 / Math.tan(rad(14)) + 0.25 + (o.feet ? 0 : (rows - 1) * gap * 0.75))); return (dt) => all.forEach((p) => p.update(dt));
}
let PEOPLE_ART: Env['art'] | null = null;
addLabView('shoes', (into, q, env) => {
  light(env); PEOPLE_ART = env.art; const on = list(q, 'on', 'mara');
  return sheet(into, q, list(q, 'shoes').flatMap((id) => on.flatMap((who) => list(q, 'angles', '25,80,200').map((a) => ({ r: dressed(who, q, [id], list(q, 'with', 'legs-shorts')), a: +a })))), { cols: Number(q.get('cols') ?? 6), w: Number(q.get('w') ?? 0.5), h: Number(q.get('rowh') ?? 0.42), feet: true, pitch: '12' });
});
addLabView('hats', (into, q, env) => {
  light(env); PEOPLE_ART = env.art; const on = list(q, 'on', 'mara'), hair = list(q, 'hair');
  return sheet(into, q, list(q, 'hats').flatMap((id) => (hair.length ? hair : ['']).flatMap((h, i) => list(q, 'angles', '20,90,180').map((a) => { const r = dressed(on[i % on.length], q, [id], list(q, 'with', 'top-tee,legs-jeans').concat(list(q, 'also'))); if (h) r.hair = { def: h, look: { ...cloneLook(hairs.get(h).look), c: r.hair.look.c } }; return { r, a: +a }; }))), { cols: Number(q.get('cols') ?? 6), w: Number(q.get('w') ?? 0.42), h: Number(q.get('tall') ?? 0.42), feet: false, pitch: '4' });
});
