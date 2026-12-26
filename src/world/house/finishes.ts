import type { Texture } from 'three';
import { bake, type Noise } from '@/art/textures';

/**
 * Surfaces for walls, floors, decks, siding and roofs. Same idea as the art surfaces, with one more
 * channel: `ink` picks out mortar, grout, stripes and so on, and takes its own colour from the mesh.
 * Kept in the map's alpha, so a finish costs no extra texture reads.
 */
export interface Texel { tint: number; height?: number; rough?: number; ink?: number }
export interface Finish {
  id: string;
  /** Metres covered by one repeat, along u and v. */
  tile: [number, number];
  rough: number; metal?: number; bump?: number; size?: number;
  fn?: (u: number, v: number, n: Noise) => Texel;
}
const finishes = new Map<string, Finish>();
export function addFinish(...list: Finish[]): void { for (const f of list) finishes.set(f.id, f); }
export function finishOf(id: string): Finish {
  const f = finishes.get(id);
  if (!f) throw new Error(`No finish "${id}"`);
  return f;
}

const baked = new Map<string, { map: Texture; normal: Texture; rough: Texture }>();
export function bakeFinish(f: Finish): { map: Texture; normal: Texture; rough: Texture } {
  let b = baked.get(f.id);
  if (b) return b;
  const size = f.size ?? 256, ink = new Uint8Array(size * size);
  let i = 0;
  b = bake(f.id, size, f.bump ?? 1, (u, v, n) => {
    const t = f.fn!(u, v, n);
    ink[i++] = Math.round(Math.min(1, Math.max(0, t.ink ?? 0)) * 255);
    return { tint: t.tint, height: t.height ?? 0, rough: t.rough };
  });
  const data = (b.map.image as unknown as { data: Uint8Array }).data;
  for (let p = 0; p < ink.length; p++) data[p * 4 + 3] = ink[p];
  for (const t of [b.map, b.normal, b.rough]) t.repeat.set(1 / f.tile[0], 1 / f.tile[1]);
  baked.set(f.id, b);
  return b;
}

/* ---------- Helpers for writing finishes ---------- */
/** 0 in the joint, 1 on the piece. `w` is the joint half width as a share of the piece. */
export const joint = (t: number, w: number): number => Math.min(1, Math.min(t, 1 - t) / w);
export const smooth = (a: number, b: number, t: number): number => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Boards running along u: `rows` across the tile, `cols` lengths along it, staggered. */
export function boards(u: number, v: number, n: Noise, rows: number, cols: number, o: { gap: number; end: number; vary: number; grain: number; dark?: number }): Texel {
  const row = Math.floor(v * rows), fv = v * rows - row, uu = (u + n.cell(row, 3)) % 1, col = Math.floor(uu * cols), fu = uu * cols - col;
  const tone = n.cell(row, col, 5);
  const wave = n.fbm((u + tone) % 1, v, 3, rows, 2, 7) - 0.5;
  const fine = n.fbm((u + tone * 0.7) % 1, (v + wave * 0.05 + 1) % 1, 3, rows * 9, 3, col);
  const streak = n.fbm((u + tone) % 1, (v + wave * 0.03 + 1) % 1, 2, rows * 24, 2, 11);
  const gap = Math.min(joint(fv, o.gap), joint(fu, o.end));
  const grain = (fine - 0.5) * o.grain + (streak - 0.5) * o.grain * 0.7;
  return { tint: (0.9 + o.vary * (tone - 0.5) + grain) * ((o.dark ?? 0.42) + (1 - (o.dark ?? 0.42)) * gap), height: gap * 0.8 + fine * 0.16, rough: 0.82 + 0.18 * fine, ink: 0.55 * n.cell(col, row, 8) * gap };
}

/** Solid paint, metal and timber trim. The mesh says how shiny it is, so all trim draws in one go. */
export const PLAIN = 'plain';
/** Window glass: sky outside by day, lamplight by night. */
export const PANE = 'pane';
addFinish({ id: PLAIN, tile: [1, 1], rough: 1 }, { id: PANE, tile: [1, 1], rough: 0.08 });
