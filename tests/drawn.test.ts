import { describe, expect, it } from 'vitest';
import { createGame } from '@/app/createGame';
import { newGame } from '@/app/newGame';
import { createArt } from '@/art';
import { pack, Sheet, SIDE, smooth, unpack } from '@/art/drawn/bitmap';
import { LENT, MOST, ownPrintIds } from '@/art/drawn/commands';
import { STAMPS } from '@/art/drawn/stamps';
import { setDrawn, stamped } from '@/art/prints';
import '@/content';
import '@/net/commands';
import { cloneLook, items, printColours, prints } from '@/data/defs';
import { hexOf, look } from '@/data/palette';
import { prints as checkPrints } from '@/net/check';
import { readable } from '@/ui/lib/customise';
import { rng } from '@/core/util';
import { Color } from 'three';

const print = (px: Uint8Array) => ({ size: SIDE, data: pack(px), name: 'Gulls at tea', repeat: 0.3, drop: 0, by: 'Mara' });
describe('drawn prints', () => {
  it('packs and unpacks without losing a dot', () => {
    const rand = rng(4), noise = Uint8Array.from({ length: SIDE * SIDE }, () => Math.floor(rand() * 3)), runs = new Uint8Array(SIDE * SIDE);
    for (let i = 0; i < runs.length;) { const n = Math.floor(rand() ** 4 * 6000) + 1; runs.fill(Math.floor(rand() * 3), i, i + n); i += n; }
    for (const px of [noise, runs, new Uint8Array(SIDE * SIDE), new Uint8Array(SIDE * SIDE).fill(2)]) expect(unpack({ size: SIDE, data: pack(px) })).toEqual(px);
    expect(pack(noise).length).toBeLessThan(70_000); expect(pack(new Uint8Array(SIDE * SIDE)).length).toBeLessThan(20);
  });
  it('makes something of any rubbish it is sent', () => {
    for (const p of [{ size: 8, data: 'AAAA' }, { size: 1e9, data: '' }, { size: NaN, data: '!!😀' }, { size: 128, data: '_'.repeat(50) }]) { const px = unpack(p); expect(px.length).toBe(SIDE * SIDE); expect(px.every((v) => v < 3)).toBe(true); }
  });
  it('carries a line over every edge, in rows or staggered', () => {
    const s = new Sheet(); s.line([SIDE + 10, 40], 4, [SIDE + 10, 40], 4, 1);
    expect(s.px[40 * SIDE + 10]).toBe(1);
    const d = new Sheet(); d.drop = true; d.line([SIDE + 10, 40], 4, [SIDE + 10, 40], 4, 1);
    expect(d.px[(40 + SIDE / 2) * SIDE + 10]).toBe(1); expect(d.px[40 * SIDE + 10]).toBe(0);
    const up = new Sheet(); up.line([20, -5], 3, [20, -5], 3, 2); expect(up.px[(SIDE - 5) * SIDE + 20]).toBe(2);
  });
  it('keeps the mirrors true', () => {
    for (const m of ['sides', 'four', 'spin'] as const) {
      const s = new Sheet(); s.mirror = m; s.line([20, 30], 3, [50, 44], 5, 1); s.stamp(STAMPS.find((p) => p.id === 'leaf')!.outlines, [40, 90], 13, 0.6, 1);
      const at = (x: number, y: number) => s.px[y * SIDE + x]; let off = 0;
      for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) if (at(x, y) !== (m === 'spin' ? at(SIDE - 1 - y, x) : at(SIDE - 1 - x, y))) off++;
      expect(off, m).toBeLessThan(12);
    }
  });
  it('fills up to a line and no further, and over the seams', () => {
    const s = new Sheet(); for (const x of [30, 90]) s.line([x, -20], 2, [x, SIDE + 20], 2, 1);
    s.fill([60, 60], 2); expect(s.px[10 * SIDE + 60]).toBe(2); expect(s.px[10 * SIDE + 10]).toBe(0);
    s.fill([5, 5], 2); expect(s.px[5 * SIDE + 120]).toBe(2);
  });
  it('has stamps that mark a fair patch and stay in their box', () => {
    for (const p of STAMPS) {
      const s = new Sheet(); s.stamp(p.outlines, [64, 64], 34, 0, 1); const n = s.px.reduce((a, v) => a + v, 0);
      expect(n, p.id).toBeGreaterThan(250); expect(p.outlines.flat().every(([x, y]) => Math.abs(x) <= 1 && Math.abs(y) <= 1), p.id).toBe(true);
    }
  });
  it('rounds off without moving or losing anything', () => {
    const s = new Sheet(); s.line([0, 64], 6, [0, 64], 6, 1); const { ink, wash, size } = smooth(s.px, 2);
    expect(size).toBe(256); expect(ink[128 * 256]).toBe(255); expect(ink[128 * 256 + 255]).toBe(255); expect(wash.some(Boolean)).toBe(false);
  });

  it('saves, undoes, and leaves nothing wearing a print that is thrown away', async () => {
    const g = await createGame(newGame(), []), s = new Sheet(); s.line([5, 5], 3, [80, 80], 3, 1); const id = 'drawn-1';
    expect(g.store.dispatch('print.save', { id: 'dots', print: print(s.px) }).ok).toBe(false);
    expect(g.store.dispatch('print.save', { id, print: print(s.px) }, { merge: 'm' }).ok).toBe(true);
    const h = g.store.state.houses.home, item = Object.values(h.items).find((i) => i.def === 'sofa-three')!;
    g.store.dispatch('sim.write', { apply: (d) => { d.houses.home.items[item.id].look.print = id; Object.values(d.houses.home.rooms)[0].wall.print = id; d.residents.mara.outfits.everyday = { top: { def: 'top-tee', look: look('sun', 'red', 'red', id) } }; d.recipes.r = { id: 'r', name: 'R', maker: '', createdDay: 0, look: look('sun', 'red', 'red', id) }; } });
    expect(g.store.dispatch('print.remove', { id }).ok).toBe(true);
    expect(JSON.stringify(g.store.state)).not.toContain(id);
    g.store.undo(); expect(g.store.state.prints[id].name).toBe('Gulls at tea'); expect(g.store.state.houses.home.items[item.id].look.print).toBe(id); expect(g.store.state.recipes.r.look.print).toBe(id);
  });
  it('gives a redraw a new name and hands it everything of ours that wore the old one', async () => {
    const g = await createGame(newGame(), []), st = g.store, blank = new Uint8Array(SIDE * SIDE), item = Object.values(st.state.houses.home.items).find((i) => i.def === 'sofa-three')!;
    const wear = (id: string, guest = false) => st.dispatch('sim.write', { apply: (d) => {
      d.houses.home.items[item.id].look.print = id; d.recipes.r = { id: 'r', name: 'R', maker: '', createdDay: 0, look: look('sun', 'red', 'red', id) };
      if (guest) d.houses['ann~home'] = { ...structuredClone(newGame().houses.home), id: 'ann~home', owner: 'guest', items: { a: { ...structuredClone(newGame().houses.home.items[item.id]), id: 'a', look: look('sun', 'red', 'red', id) } } };
    } });
    st.dispatch('print.save', { id: 'drawn-a', print: print(blank) }); wear('drawn-a');
    expect(st.dispatch('print.save', { id: 'drawn-b', print: { ...print(blank), name: 'Again' }, from: 'drawn-a' }).ok).toBe(true);
    expect(Object.keys(st.state.prints)).toEqual(['drawn-b']); expect(st.state.houses.home.items[item.id].look.print).toBe('drawn-b'); expect(st.state.recipes.r.look.print).toBe('drawn-b');
    st.undo(); expect(Object.keys(st.state.prints)).toEqual(['drawn-a']); expect(st.state.houses.home.items[item.id].look.print).toBe('drawn-a');
    // A visitor's house wears it too: theirs stays as it was, on their account, and out of our drawer.
    wear('drawn-a', true); st.dispatch('print.save', { id: 'drawn-c', print: print(blank), from: 'drawn-a' });
    expect(st.state.houses['ann~home'].items.a.look.print).toBe('drawn-a'); expect(st.state.prints['drawn-a']).toBeDefined(); expect(ownPrintIds(st.state)).toEqual(['drawn-c']);
    st.dispatch('net.guest.gone', { friend: 'ann' }); expect(Object.keys(st.state.prints)).toEqual(['drawn-c']);
  });
  it('has room for a full drawer of ours whatever friends bring, and shrugs off a badly made print', async () => {
    const g = await createGame(newGame(), []), st = g.store, p = print(new Uint8Array(SIDE * SIDE));
    st.dispatch('sim.write', { apply: (d) => { for (let i = 0; i < MOST; i++) { d.prints[`drawn-f${i}`] = p; d.facts[`${LENT}drawn-f${i}`] = 'ann'; } } });
    for (let i = 0; i < MOST; i++) expect(st.dispatch('print.save', { id: `drawn-${i}`, print: p }).ok).toBe(true);
    expect(st.dispatch('print.save', { id: 'drawn-more', print: p }).ok).toBe(false); expect(st.dispatch('print.save', { id: 'drawn-again', print: p, from: 'drawn-0' }).ok).toBe(true);
    expect(st.dispatch('print.save', { id: 'drawn-odd', from: 'drawn-1', print: { ...p, name: 7, repeat: 'wide' } as never }).ok).toBe(true); expect(st.state.prints['drawn-odd']).toMatchObject({ name: 'My print', repeat: 0.3 });
    const { by: _by, ...bare } = p;
    expect(checkPrints({ 'drawn-1': p })).toBe(true); expect(checkPrints({ 'drawn-1': bare })).toBe(true); expect(checkPrints({ 'drawn-1': { ...p, name: 7 } })).toBe(false); expect(checkPrints({ 'drawn-1': { ...p, repeat: 1e9 } })).toBe(false); expect(checkPrints({ '~draft': p })).toBe(false);
  });
  it('gives a print that would not show a colour that does', () => {
    const d = items.get('curtains'), l = look('coral', 'coral', 'ink', 'dots'), r = readable(d, l);
    expect(r.c[1]).not.toBe('coral'); expect(r.c[0]).toBe('coral'); expect(readable(d, look('white', 'navy', 'ink', 'dots')).c[1]).toBe('navy');
  });
  it('stays out of the registry, never replaces a print of ours, and tells pictures to be drawn again', () => {
    const p = print(new Uint8Array(SIDE * SIDE)), key = '{"print":"drawn-9"}', before = prints.all().length;
    expect(stamped(key)).toBe(key); setDrawn('drawn-9', p); const one = stamped(key); setDrawn('drawn-9', { ...p }); expect(stamped(key)).not.toBe(one); expect(one).not.toBe(key);
    setDrawn('dots', p); expect(stamped('{"print":"dots"}')).toBe('{"print":"dots"}'); expect(prints.all().length).toBe(before); setDrawn('drawn-9', null);
  });
  it('shows every swatch on the colour that is really under the print', () => {
    const art = createArt();
    for (const d of items.all().filter((d) => d.printable)) {
      const l = { ...cloneLook(d.look), c: ['#ff0000', '#00ff00', '#0000ff'] as [string, string, string], print: 'dots' }, { ground, ink } = printColours(d, l), n = { yes: 0, no: 0 };
      expect(ink, d.id).not.toBe(ground);
      // Shading moves a colour lighter or darker but never changes which of red, green and blue leads. The fixed paper is near white.
      const lead = (r: number, g: number, b: number) => { const hi = Math.max(r, g, b); return r + g + b - hi > hi * 1.4 ? 'paper' : hi === r ? 'r' : hi === g ? 'g' : 'b'; }, c = new Color(hexOf(ground)), want = lead(c.r, c.g, c.b);
      for (const p of art.drawItem(d.id, l).parts) if (p.print) { const a = p.geometry.attributes.color.array; for (let i = 0; i < a.length; i += 3) n[lead(a[i], a[i + 1], a[i + 2]) === want ? 'yes' : 'no']++; }
      expect(n.yes, d.id).toBeGreaterThan(n.no);
    }
  });
});
