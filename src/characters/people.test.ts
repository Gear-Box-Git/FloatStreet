import { Group, Quaternion, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import '@/content';
import { artSystem } from '@/art';
import { createGame } from '@/app/createGame';
import { newGame } from '@/app/newGame';
import { PEOPLE } from '@/content/people/starters';
import type { Resident } from '@/core/types';
import { clothing, hairs } from '@/data/defs';
import { ANIMS } from './contracts';
import { pose, strideLength, type Ctx } from './anim/clips';
import { Poser } from './anim/poser';
import { buildBody } from './geom/body';
import { buildHead, FACE_HANDLES } from './geom/head';
import { buildPerson, CHAIR, LIMIT, type Built } from './geom/person';
import { EYE, makeRig, measure } from './geom/rig';
import { charactersSystem } from './index';

const sound = (b: Built) => { for (const p of b.parts) for (const n of ['position', 'normal', 'skinWeight'] as const) expect(Array.from(p.geometry.attributes[n].array).every(Number.isFinite), `${p.key} ${n}`).toBe(true); };
const tris = (b: Built) => b.parts.reduce((n, p) => n + p.geometry.index!.count / 3, 0);
const edit = (id: string, f: (r: Resident) => void) => { const r = structuredClone(PEOPLE[id]); f(r); return r; };

describe('bodies and clothes', () => {
  for (const r of Object.values(PEOPLE)) it(`builds ${r.name} within budget`, () => {
    const b = buildPerson(r); sound(b); expect(b.parts.length).toBeLessThanOrEqual(6); expect(tris(b)).toBeLessThanOrEqual(LIMIT + (r.aids.length ? CHAIR : 0) + 50);
  });
  it('makes every garment and hairstyle on small and large people', () => {
    for (const b of [{ weight: 0, height: 0, muscle: 0, shoulders: 0, hips: 0, chest: 0 }, { weight: 1, height: 1, muscle: 1, shoulders: 1, hips: 1, chest: 1, age: 'elder' as const }]) {
      for (const [i, d] of clothing.all().entries()) sound(buildPerson(edit('mara', (r) => { Object.assign(r.body, b); r.outfits.everyday = { [d.layer]: { def: d.id, look: { ...d.look, shape: Object.fromEntries((d.sliders ?? []).map((s) => [s.id, i % 2])) } } }; })));
      for (const h of hairs.all()) sound(buildPerson(edit('mara', (r) => { Object.assign(r.body, b); if (h.kind === 'beard') r.beard = { def: h.id, look: h.look }; else r.hair = { def: h.id, look: h.look }; })));
    }
  }, 180000);
  it('survives clothes and hair it has never heard of', () => { sound(buildPerson(edit('mara', (r) => { r.hair.def = ''; r.outfits.everyday!.top!.def = 'top-gone'; }))); });
  it('moves the face when a handle is pulled', () => {
    const base = buildPerson(PEOPLE.mara).parts[0].geometry.attributes.position.array;
    for (const h of FACE_HANDLES) { const p = buildPerson(edit('mara', (r) => { r.body.face[h.id] = 1; })).parts[0].geometry.attributes.position.array; expect(p.length !== base.length || p.some((x, i) => Math.abs(x - base[i]) > 1e-3), h.id).toBe(true); }
  }, 30000);
});

describe('movement', () => {
  const m = measure(PEOPLE.mara.body), ctx = (o: Partial<Ctx>): Ctx => ({ m, t: 1, now: 1, seed: 0.3, speed: 0, way: 0, walk: 'walk-easy', posture: 'stand', seat: 0.45, cane: false, elder: false, child: false, ...o });
  it('has a finite pose for everything in every posture', () => {
    const p = new Poser(m, makeRig(m));
    for (const a of ANIMS) for (const posture of ['stand', 'sit', 'chair', 'lie'] as const) for (const t of [0, 0.7, 3.1]) { pose(p, a, ctx({ t, now: t, posture })); for (const q of p.q) expect(Number.isFinite(q.x + q.y + q.z + q.w), a).toBe(true); }
  });
  it('keeps the planted foot still while walking', () => {
    const at3 = new Vector3(), turn = new Quaternion(), p = new Poser(m, makeRig(m)), v = 1.2, at = (way: number) => { pose(p, 'walk', ctx({ speed: v, way })); p.world('footL', at3, turn); return at3.z + way; }, cycle = strideLength(m, v, false);
    // The left foot is flat on the ground around the middle of its half of the stride.
    const spots = Array.from({ length: 6 }, (_, i) => at(cycle * (0.9 + i * 0.03))); expect(Math.max(...spots) - Math.min(...spots)).toBeLessThan(0.03);
  });
});

describe('in the game', () => {
  const start = async () => { const game = await createGame(newGame(), [artSystem, charactersSystem]); return game; };
  it('dresses people, swaps dresses for tops and can undo', async () => {
    const g = await start(), top = g.store.state.residents.mara.outfits.everyday!.top!.def, dress = clothing.get('dress-tiered');
    expect(g.store.dispatch('resident.wear', { resident: 'mara', occasion: 'everyday', layer: 'dress', piece: { def: dress.id, look: dress.look } }).ok).toBe(true);
    expect(g.store.state.residents.mara.outfits.everyday!.top).toBeUndefined(); g.store.undo(); expect(g.store.state.residents.mara.outfits.everyday!.top!.def).toBe(top);
    expect(g.store.dispatch('resident.wear', { resident: 'mara', occasion: 'everyday', layer: 'hat', piece: { def: dress.id, look: dress.look } }).ok).toBe(false);
  });
  it('brings actors on stage, lets them go, and marks them for picking', async () => {
    const g = await start(), world = new Group(); g.services.provide('world', { add: (o: Group) => world.add(o), house: () => undefined } as never);
    g.actors.set('mara', { id: 'mara', house: null, x: 1, y: 0, z: 2, heading: 0, anim: 'idle', using: null, doing: '', speed: 0, held: null });
    charactersSystem.update!(0.016, g); const v = g.services.get('characters').view('mara')!; expect(v.root.userData.pick).toEqual({ kind: 'actor', id: 'mara' }); expect(v.root.position.x).toBe(1);
    v.root.updateMatrixWorld(true); const ray = new Raycaster(); ray.set(v.root.position.clone().set(1, 1, 5), v.root.position.clone().set(0, 0, -1)); expect(ray.intersectObject(world, true).length).toBeGreaterThan(0);
    g.actors.delete('mara'); charactersSystem.update!(0.016, g); expect(world.children.length).toBe(0);
  });
});

describe('eyes', () => {
  /** How far the skin stands in front of the eyeball at points across the eye, in head centimetres. Below nought the eye shows. */
  const cover = (body: Resident['body']): number => {
    const m = measure(body), h = buildHead(body, m, buildBody(m, makeRig(m)), { blinkL: 1, blinkR: 1 }, { base: [0.5, 0.4, 0.3], hair: [0, 0, 0], brow: [0, 0, 0] }), k = m.headH / 24, gap = (body.face.eyeGap * 2 - 1) * 0.28, r = EYE.r * 24;
    const at = h.p.map((p) => p.map((v, i) => (v - m.chin[i]) / k)), tri = h.faces.flatMap((f) => (f.length === 3 ? [f] : [[f[0], f[1], f[2]], [f[0], f[2], f[3]]])); let least = Infinity;
    for (const s of [1, -1]) for (let x = -0.7; x <= 0.71; x += 0.1) for (let y = -0.8; y <= 0.81; y += 0.05) {
      const px = s * (EYE.x * 24 + gap) + x * r, py = EYE.y * 24 + y * r, ball = r * r * (1 - x * x - y * y); if (ball <= 0) continue; let front = -Infinity;
      for (const [a, b, c] of tri) {
        const [ax, ay, az] = at[a], [bx, by, bz] = at[b], [cx, cy, cz] = at[c]; if (Math.min(az, bz, cz) < 0) continue; const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-9) continue;
        const u = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d, v = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d; if (u >= 0 && v >= 0 && u + v <= 1) front = Math.max(front, u * az + v * bz + (1 - u - v) * cz);
      }
      least = Math.min(least, front - (EYE.z * 24 + Math.sqrt(ball)));
    }
    return least;
  };
  it('close completely, whatever their size, slant and spacing', () => {
    for (const id of ['mara', 'pip', 'oda']) for (const v of [0, 0.5, 1]) { const b = structuredClone(PEOPLE[id].body); Object.assign(b.face, { eyeSize: v, eyeTilt: v, eyeGap: 1 - v }); expect(cover(b), `${id} ${v}`).toBeGreaterThan(-0.02); }
  }, 60000);
});
