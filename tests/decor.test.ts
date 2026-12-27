import { Box3 } from 'three';
import { describe, expect, it } from 'vitest';
import { newGame } from '@/app/newGame';
import { createArt } from '@/art';
import { itemDrawers } from '@/art/contracts';
import { ANIMS } from '@/characters/contracts';
import '@/content';
import { cloneLook, items, prints, rooms, type ItemDef } from '@/data/defs';
import { hexOf, PALETTE } from '@/data/palette';
import type { Look } from '@/core/types';

const art = createArt(), defs = items.all();
/** Most pieces stay under 3000. The leafy ones and the piled shelves may go a little over. */
const ROOMY: Record<string, number> = { 'planter-box': 3800, bookshelf: 3400, 'tree-pot': 3600, 'potting-table': 3200, 'bed-poster': 4000, 'cube-shelves': 3200 };
const measure = (d: ItemDef, l: Look) => {
  const { parts } = art.drawItem(d.id, l), box = new Box3(); let triangles = 0;
  for (const p of parts) {
    triangles += p.geometry.attributes.position.count / 3;
    for (const [name, a] of Object.entries(p.geometry.attributes)) expect(a.array.every(Number.isFinite), `${d.id} ${p.surface} ${name}`).toBe(true);
    p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox!);
  }
  return { box, triangles };
};
const ends = (d: ItemDef): Record<string, number>[] => [{}, ...(d.sliders ?? []).flatMap((s) => [0, 1].map((v) => ({ [s.id]: v }))), Object.fromEntries((d.sliders ?? []).map((s) => [s.id, 0])), Object.fromEntries((d.sliders ?? []).map((s) => [s.id, 1]))];

describe('decor', () => {
  it('has a drawer for every item and an item for every drawer', () => {
    expect(itemDrawers.all().map((d) => d.id).sort()).toEqual(defs.map((d) => d.id).sort());
  });
  it('has everything the starter rooms and rafts ask for', () => {
    const wanted = [...rooms.all().flatMap((r) => r.furniture.map((f) => f.def)), ...Object.values(newGame().houses).flatMap((h) => Object.values(h.items).map((i) => i.def))];
    expect(wanted.filter((id) => !items.has(id))).toEqual([]);
    // Clutter must rest exactly on what is under it.
    for (const r of rooms.all()) for (const f of r.furniture) if (f.on !== undefined) expect(Math.abs((f.y ?? 0) - items.get(r.furniture[f.on].def).top!), `${r.id} ${f.def}`).toBeLessThan(0.01);
  });
  it.each(defs.map((d) => [d.id, d] as const))('%s fits its footprint at every slider end, within budget', (_, d) => {
    for (const shape of ends(d)) {
      const { box, triangles } = measure(d, { ...cloneLook(d.look), shape }), size = d.sizeFor?.(shape) ?? d.size, at = `${d.id} ${JSON.stringify(shape)}`, slack = 0.05;
      const real = { w: box.max.x - box.min.x, d: box.max.z - box.min.z, h: box.max.y };
      expect(real.w, `${at} width`).toBeLessThan(size.w + slack); expect(real.w, `${at} width`).toBeGreaterThan(size.w * 0.8 - 0.02);
      expect(real.d, `${at} depth`).toBeLessThan(size.d + slack); expect(real.d, `${at} depth`).toBeGreaterThan(size.d * 0.7 - 0.02);
      expect(real.h, `${at} height`).toBeLessThan(size.h + slack * 1.4); expect(real.h, `${at} height`).toBeGreaterThan(size.h * 0.85 - 0.03);
      expect(box.min.y, `${at} floor`).toBeGreaterThan(-0.01);
      expect(Math.abs(box.min.x + box.max.x) / 2, `${at} centre`).toBeLessThan(0.06);
      if (d.mount === 'wall') expect(box.min.z, `${at} back`).toBeGreaterThan(-0.005); else expect(Math.abs(box.min.z + box.max.z) / 2, `${at} centre z`).toBeLessThan(0.06);
      expect(triangles, `${at} triangles`).toBeLessThan(ROOMY[d.id] ?? 3000);
    }
    expect(d.size).toEqual(d.sizeFor?.({}) ?? d.size);
  });
  it('gives every item three named parts, all of which change it, and one to three real sliders', () => {
    for (const d of defs) {
      expect(new Set(d.parts).size, d.id).toBe(3);
      expect(d.sliders!.length, d.id).toBeGreaterThan(0); expect(d.sliders!.length, d.id).toBeLessThan(4);
      const paint = (l: Look) => art.drawItem(d.id, l).parts.map((p) => ['color', 'ink'].map((n) => Array.from(p.geometry.attributes[n]?.array ?? []).reduce((s, v, i) => s + v * ((i % 7) + 1), 0)).join()).join('|');
      const shapes = (l: Look) => art.drawItem(d.id, l).parts.map((p) => Array.from(p.geometry.attributes.position.array).reduce((s, v, i) => s + v * ((i % 11) + 1), 0).toFixed(4)).join('|');
      const full: Look = { ...cloneLook(d.look), print: d.printable ? 'dots' : null, shape: Object.fromEntries(d.sliders!.map((s) => [s.id, 0.9])) }, base = paint(full);
      for (const slot of [0, 1, 2]) { const l = cloneLook(full); l.c[slot] = '#12ab34'; expect(paint(l), `${d.id} ${d.parts[slot]}`).not.toBe(base); }
      for (const s of d.sliders!) expect(shapes({ ...full, shape: { [s.id]: 0 } }), `${d.id} ${s.name}`).not.toBe(shapes({ ...full, shape: { [s.id]: 1 } }));
    }
  }, 60_000);
  it('uses real animations and spots a person can stand in', () => {
    for (const d of defs) for (const u of d.uses ?? []) {
      expect(ANIMS as readonly string[], `${d.id} ${u.id}`).toContain(u.anim); expect(u.label).toMatch(/^[A-Z]/); expect(u.minutes).toBeGreaterThan(0);
      const { w, d: deep } = d.size, clear = Math.max(Math.abs(u.spot.x) - w / 2, Math.abs(u.spot.z) - (d.mount === 'wall' ? 0 : deep / 2));
      if (u.spot.y === undefined) expect(clear, `${d.id} ${u.id} stands inside it`).toBeGreaterThan(0.1);
    }
  });
  it('knows every colour it asks for', () => {
    expect(PALETTE.length).toBe(40);
    for (const d of defs) for (const c of d.look.c) expect(hexOf(c), `${d.id} ${c}`).not.toBe('#ff00ff');
    for (const id of ['stripe', 'stripe-pin', 'dots', 'floral', 'check']) expect(prints.has(id), id).toBe(true);
    expect(prints.all().filter((p) => !p.locked).length).toBe(24);
  });
});
