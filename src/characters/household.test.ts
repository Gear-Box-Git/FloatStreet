import { beforeEach, describe, expect, it } from 'vitest';
import '@/content';
import { newGame } from '@/app/newGame';
import { Store } from '@/core/store';
import type { Resident } from '@/core/types';
import { rng } from '@/core/util';
import { aids, clothing, hairs, quirks, voices } from '@/data/defs';
import { someone } from '@/ui/lib/someone';
import { startOutfit } from '@/ui/lib/wardrobe';
import './commands';
import '@/sim/commands';
import { HOUSEFUL } from './contracts';

let store: Store;
const make = (seed: number, id = `p${seed}`): Resident => someone(store.state, 'home', id, rng(seed));
beforeEach(() => { store = new Store(newGame()); });

describe('somebody new', () => {
  it('is always somebody whole', () => {
    const seen = { child: 0, teen: 0, adult: 0, elder: 0 }, names = new Set<string>();
    for (let i = 1; i <= 200; i++) {
      const r = make(i), o = r.outfits.everyday!; seen[r.body.age]++; names.add(r.name);
      expect(new Set(r.quirks).size).toBe(3); expect(r.quirks.every((q) => quirks.has(q))).toBe(true); expect(voices.has(r.voice)).toBe(true);
      expect(!!o.dress || (!!o.top && !!o.legs)).toBe(true); expect(o.shoes).toBeTruthy();
      for (const [layer, p] of Object.entries(o)) { const d = clothing.get(p!.def); expect(d.layer).toBe(layer); expect(d.locked).toBeUndefined(); }
      expect(Object.values(o).filter((p) => p!.look.print).length).toBeLessThanOrEqual(1);
      expect(hairs.get(r.hair.def).kind).toBe('hair'); if (r.beard) expect(['adult', 'elder']).toContain(r.body.age);
      expect(r.aids.every((a) => aids.has(a.def))).toBe(true); expect(Object.values(r.body.face).every((v) => v > 0 && v < 1)).toBe(true);
    }
    expect(Object.values(seen).every((n) => n > 5)).toBe(true); expect(names.size).toBeGreaterThan(30); expect(names.has('Mara')).toBe(false);
  });
  it('moves in knowing the household, and can be taken back without a trace', () => {
    const before = JSON.stringify(store.state);
    expect(store.dispatch('resident.add', { resident: make(1) }).ok).toBe(true);
    expect(store.state.residents.p1.bonds.mara.met && store.state.residents.mara.bonds.p1.met).toBe(true); expect(store.state.residents.p1.bonds.oda).toBeUndefined();
    store.dispatch('player.active', { resident: 'p1' }); expect(store.dispatch('resident.remove', { resident: 'p1' }).ok).toBe(true); expect(JSON.stringify(store.state)).toBe(before);
  });
  it('needs room, a home of ours and three different quirks', () => {
    const add = (r: Resident) => store.dispatch('resident.add', { resident: r }).ok, ok = make(3);
    expect(add({ ...ok, home: 'oda-house' })).toBe(false); expect(add({ ...ok, quirks: ['bookish', 'bookish', 'host'] })).toBe(false); expect(add({ ...ok, name: ' ' })).toBe(false);
    let n = 2; for (let i = 10; add(make(i)); i++) n++; expect(n).toBe(HOUSEFUL);
  });
  it('never leaves a house empty', () => {
    expect(store.dispatch('resident.remove', { resident: 'ellis' }).ok).toBe(true); expect(store.dispatch('resident.remove', { resident: 'mara' }).ok).toBe(false); expect(store.dispatch('resident.remove', { resident: 'oda' }).ok).toBe(false);
  });
  it('takes a new head covering into every outfit, and leaves other hats alone', () => {
    const hijab = (c: string) => ({ def: 'hat-hijab', look: { c: [c, c, c] as [string, string, string], print: null, shape: {} } }), wear = (occasion: 'everyday' | 'sleep' | 'swim' | 'work' | 'cold', piece: ReturnType<typeof hijab> | null) => store.dispatch('resident.wear', { resident: 'p1', occasion, layer: 'hat', piece }), hat = (o: 'sleep' | 'swim' | 'cold') => store.state.residents.p1.outfits[o]?.hat;
    const r = make(1); delete r.outfits.everyday!.hat; r.outfits.sleep = startOutfit(r, 'sleep'); r.outfits.swim = startOutfit(r, 'swim'); store.dispatch('resident.add', { resident: r });
    wear('everyday', { ...hijab('sun'), def: 'hat-beanie' }); expect(hat('sleep')).toBeUndefined(); wear('everyday', hijab('teal')); expect([hat('sleep')?.def, hat('swim')?.look.c[0]]).toEqual(['hat-hijab', 'teal']);
    wear('sleep', null); wear('everyday', hijab('rose')); expect(hat('sleep')).toBeUndefined(); expect(hat('swim')?.look.c[0]).toBe('rose'); wear('everyday', null); expect(hat('swim')).toBeUndefined();
  });
  it('takes a head covering everywhere from any outfit, over an ordinary hat', () => {
    const piece = (def: string) => ({ def, look: { c: ['teal', 'teal', 'teal'] as [string, string, string], print: null, shape: {} } }), wear = (occasion: 'work' | 'sleep', def: string | null) => store.dispatch('resident.wear', { resident: 'p1', occasion, layer: 'hat', piece: def ? piece(def) : null });
    const r = make(1); delete r.outfits.everyday!.hat; for (const o of ['sleep', 'cold'] as const) r.outfits[o] = startOutfit(r, o); r.outfits.work = structuredClone(r.outfits.everyday!); store.dispatch('resident.add', { resident: r });
    const hats = () => ['everyday', 'sleep', 'cold', 'work'].map((o) => store.state.residents.p1.outfits[o as 'work']?.hat?.def); expect(hats()).toEqual([undefined, undefined, 'hat-bobble', undefined]);
    wear('work', 'hat-hijab'); expect(hats()).toEqual(Array(4).fill('hat-hijab')); wear('sleep', null); expect(hats()).toEqual(['hat-hijab', undefined, 'hat-hijab', 'hat-hijab']);
  });
  it('can be swapped for somebody else, outfits and all', () => {
    store.dispatch('resident.add', { resident: make(1) }); const them = make(2, 'p1');
    expect(store.dispatch('resident.outfits', { resident: 'p1', outfits: them.outfits }).ok).toBe(true); expect(store.state.residents.p1.outfits).toEqual(them.outfits);
    expect(store.dispatch('resident.outfits', { resident: 'p1', outfits: { everyday: { hat: them.outfits.everyday!.shoes } } }).ok).toBe(false);
  });
});
