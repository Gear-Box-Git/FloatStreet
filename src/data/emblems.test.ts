import { describe, expect, it } from 'vitest';
import { newGame } from '@/app/newGame';
import { look as goodLook } from '@/net/check';
import { exteriorTarget } from '@/ui/lib/targets';
import { EMBLEMS, emblemOf, emblemValue, withEmblem } from './emblems';

describe('pennants', () => {
  it('gives every house in the harbour one of its own', () => {
    const all = Object.values(newGame().houses); expect(all.length).toBeGreaterThanOrEqual(6);
    expect(new Set(all.map((h) => emblemOf(h).id)).size).toBe(all.length); expect(new Set(all.map((h) => h.exterior.flagLook.c.join())).size).toBe(all.length);
  });
  it('gives houses in an older save the same ones, and a friend’s house too', () => {
    const was = newGame().houses, old = structuredClone(was);
    for (const h of Object.values(old)) { h.exterior.flagLook.shape = {}; expect(emblemOf(h).id).toBe(emblemOf(was[h.id]).id); }
    expect(emblemOf({ ...old['wren-house'], id: 'ann~wren-house' }).id).toBe('moon'); expect(emblemOf({ ...old.home, id: 'somewhere-new' }).id).toBe('anchor');
  });
  it('keeps every emblem apart as a value friends’ games accept', () => {
    expect(new Set(EMBLEMS.map((e) => e.id)).size).toBe(EMBLEMS.length); expect(EMBLEMS.length).toBeLessThanOrEqual(21);
    const h = newGame().houses.home;
    for (const e of EMBLEMS) { const l = withEmblem(h.exterior.flagLook, e.id); expect(emblemOf({ ...h, exterior: { ...h.exterior, flagLook: l } }).id).toBe(e.id); expect(goodLook(l)).toBe(true); expect(emblemValue(e.id)).toBeLessThanOrEqual(1); }
  });
  it('is chosen from the building tray, keeps its colours when the emblem changes, and its emblem when the colours do', () => {
    const h = newGame().houses.home, t = exteriorTarget(h, 'flag'); expect(t.styles.length).toBe(EMBLEMS.length); expect(t.def.id).toBe('gull'); expect(t.def.printable).toBe(true);
    const a = t.restyle!('crab') as { args: { patch: { flagLook: typeof t.look } } }; expect(a.args.patch.flagLook).toMatchObject({ c: t.look.c, shape: { emblem: emblemValue('crab') } });
    const b = t.paint({ c: ['navy', 'sun', 'oak'], print: 'dots', shape: {} }) as typeof a; expect(b.args.patch.flagLook).toEqual({ c: ['navy', 'sun', 'oak'], print: 'dots', shape: { emblem: emblemValue('gull') } });
  });
});
