/**
 * Sheets for checking clothes and hair by eye, in the dressing room's light.
 *   /lab.html?rack=top-hoodie,top-vest            each piece on mara, front and back
 *     &on=mara,theo,oda,pip   other people instead   &size=big|small   body extremes
 *     &s=length:1   sliders   &with=legs-jeans,shoes-boots   what else they wear   &print=stripe   &anim=walk&t=1.3
 *   /lab.html?heads=hair-bob,hair-buzz            each style from the front, the side and behind
 *     &on=... &c=hairblond  hair colour   &hat=hat-beanie,hat-crown   &s=length:1
 *   /lab.html?wear=mara:coat-wrap+dress-party,pip:top-kurta+legs-shalwar   whole outfits, one after another
 *     &anim=walk|sit&t=1.3   &size=big   &chair   everyone in a wheelchair   &turns=20,200   &hair=hair-bob
 * A row holds &cols= people (default 8). &turn=30 turns everyone.
 */
import { Color, DirectionalLight, HemisphereLight } from 'three';
import { addLabView } from '@/app/labViews';
import { PEOPLE } from '@/content/people/starters';
import type { Body, Resident } from '@/core/types';
import { aids, cloneLook, clothing, hairs } from '@/data/defs';
import { Person } from '../view';

const list = (q: URLSearchParams, k: string, d = ''): string[] => (q.get(k) ?? d).split(',').filter(Boolean);
const SIZES: Record<string, Partial<Body>> = {
  big: { weight: 1, muscle: 1, height: 1, shoulders: 1, hips: 1, chest: 1 }, small: { weight: 0, muscle: 0, height: 0, shoulders: 0, hips: 0, chest: 0 },
};
function light(env: Parameters<Parameters<typeof addLabView>[1]>[2]): void {
  env.renderer.toneMappingExposure = 1.0; env.scene.traverse((o) => { if ('isLight' in o) o.visible = false; }); env.scene.environmentIntensity = 0.3; env.scene.background = new Color('#7fa5a4');
  const sun = new DirectionalLight('#fff0dc', 2.3), rim = new DirectionalLight('#cfe6ff', 0.9); sun.position.set(-2.6, 4.2, 4.6); rim.position.set(3, 2.6, -1);
  env.scene.add(sun, rim, new HemisphereLight('#e2f1f6', '#b99a78', 0.65));
}
function subject(id: string, q: URLSearchParams): Resident {
  const r = structuredClone(PEOPLE[id] ?? PEOPLE.mara); Object.assign(r.body, SIZES[q.get('size') ?? '']); return r;
}
const shapes = (q: URLSearchParams): Record<string, number> => Object.fromEntries(list(q, 's').map((p) => { const [k, v] = p.split(':'); return [k, +v]; }));
const rad = (deg: number): number => (deg * Math.PI) / 180;

addLabView('rack', (into, q, env) => {
  light(env); const cols = Number(q.get('cols') ?? 8), on = list(q, 'on', 'mara'), turn = rad(Number(q.get('turn') ?? 14)), all: Person[] = [];
  const spots = list(q, 'rack').flatMap((id) => on.flatMap((who) => [0, Math.PI].map((back) => ({ id, who, back }))));
  spots.forEach(({ id, who, back }, i) => {
    const r = subject(who, q), d = clothing.get(id), base = r.outfits.everyday!; 
    for (const w of list(q, 'with')) { const x = clothing.get(w); base[x.layer] = { def: w, look: cloneLook(x.look) }; }
    for (const l of d.hides ?? []) delete base[l]; if (d.layer === 'top' || d.layer === 'legs') { delete base.dress; delete base.coat; base.legs ??= { def: 'legs-jeans', look: cloneLook(clothing.get('legs-jeans').look) }; base.top ??= { def: 'top-tee', look: cloneLook(clothing.get('top-tee').look) }; }
    const look = cloneLook(d.look); Object.assign(look.shape, shapes(q)); if (q.has('print')) look.print = q.get('print'); if (q.has('c')) look.c = q.get('c')!.split(',') as typeof look.c; base[d.layer] = { def: id, look };
    if (q.has('nohat')) delete base.hat;
    const p = new Person(env.art, r); p.play(q.get('anim') ?? 'idle', 0); if (q.get('anim') === 'walk') p.setSpeed(1.2); p.root.position.set((i % cols) * 0.95, -Math.floor(i / cols) * 2.15, 0); p.root.rotation.y = back + turn; into.add(p.root); all.push(p);
  });
  const n = Math.min(cols, spots.length), rows = Math.ceil(spots.length / cols); q.set('at', `${((n - 1) * 0.95) / 2},${0.92 - ((rows - 1) * 2.15) / 2},0`); q.set('yaw', '0'); q.set('pitch', q.get('pitch') ?? '3'); q.set('nofloor', '');
  if (!q.has('dist')) q.set('dist', String(Math.max(rows * 2.2, (n * 0.98 * innerHeight) / innerWidth) / 2 / Math.tan(rad(14)) + 0.3));
  return (dt) => all.forEach((p) => p.update(dt));
});

addLabView('heads', (into, q, env) => {
  light(env); const cols = Number(q.get('cols') ?? 9), on = list(q, 'on', 'mara'), all: Person[] = [], drop = 0.56;
  const spots = list(q, 'heads').flatMap((id, i) => (q.has('hat') ? list(q, 'hat') : ['']).flatMap((hat) => [20, 90, 180].map((a) => ({ id, a, hat, who: on[i % on.length] }))));
  spots.forEach(({ id, a, hat, who }, i) => {
    const r = subject(who, q), d = hairs.get(id), c = q.get('c') ?? r.hair.look.c[0], look = cloneLook(d.look); look.c = [c, c, look.c[2]]; Object.assign(look.shape, shapes(q)); delete r.outfits.everyday!.hat; r.aids = [];
    if (d.kind === 'beard') r.beard = { def: id, look }; else { r.hair = { def: id, look }; delete r.beard; }
    if (hat) r.outfits.everyday!.hat = { def: hat, look: cloneLook(clothing.get(hat).look) };
    // Everyone is hung by the crown so the heads line up, and each row stands in front of the one above.
    const p = new Person(env.art, r); p.root.position.set((i % cols) * 0.44, -Math.floor(i / cols) * drop - p.headHeight, Math.floor(i / cols) * 0.45); p.root.rotation.y = rad(a); into.add(p.root); all.push(p);
    p.root.traverse((o) => { o.frustumCulled = false; });
  });
  const n = Math.min(cols, spots.length), rows = Math.ceil(spots.length / cols), y = -0.17 - ((rows - 1) * drop) / 2; q.set('at', `${((n - 1) * 0.44) / 2},${y},0`); q.set('yaw', '0'); q.set('pitch', q.get('pitch') ?? '2'); q.set('nofloor', '');
  if (!q.has('dist')) q.set('dist', String(Math.max(rows * drop, (n * 0.45 * innerHeight) / innerWidth) / 2 / Math.tan(rad(14)) + 0.15));
  return (dt) => all.forEach((p) => p.update(dt));
});

addLabView('wear', (into, q, env) => {
  light(env); const cols = Number(q.get('cols') ?? 8), anim = q.get('anim') ?? 'idle', all: Person[] = [], spots = list(q, 'wear').flatMap((x) => list(q, 'turns', '20,200').map((a) => ({ x, a: rad(+a) })));
  spots.forEach(({ x, a }, i) => {
    const [who, what = ''] = x.split(':'), r = subject(who, q), o = (r.outfits.everyday = {} as NonNullable<Resident['outfits']['everyday']>); r.wearing = 'everyday'; for (const id of what.split(/[ +]/).filter(Boolean)) { const d = clothing.get(id); o[d.layer] = { def: id, look: cloneLook(d.look) }; Object.assign(o[d.layer]!.look.shape, shapes(q)); }
    if (q.has('hair')) r.hair = { def: q.get('hair')!, look: { ...cloneLook(hairs.get(q.get('hair')!).look), c: r.hair.look.c } }; r.aids = q.has('chair') ? [{ def: 'aid-wheelchair', look: cloneLook(aids.get('aid-wheelchair').look) }] : [];
    const p = new Person(env.art, r); if (anim.startsWith('sit')) p.setSeated(true, 0.45); p.play(anim, 0); if (anim === 'walk') p.setSpeed(1.2); for (let t = Number(q.get('t') ?? 1); t > 0; t -= 1 / 30) p.update(1 / 30);
    p.root.position.set((i % cols) * 0.95, -Math.floor(i / cols) * 2.0, 0); p.root.rotation.y = a; into.add(p.root); all.push(p);
  });
  const n = Math.min(cols, spots.length), rows = Math.ceil(spots.length / cols); q.set('at', `${((n - 1) * 0.95) / 2},${0.92 - ((rows - 1) * 2.0) / 2},0`); q.set('yaw', '0'); q.set('pitch', q.get('pitch') ?? '3'); q.set('nofloor', '');
  if (!q.has('dist')) q.set('dist', String(Math.max(rows * 2.05, (n * 0.98 * innerHeight) / innerWidth) / 2 / Math.tan(rad(14)) + 0.3));
});
