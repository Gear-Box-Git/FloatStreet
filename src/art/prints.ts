import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, type Texture } from 'three';
import { prints as registry } from '@/data/defs';
import { hexOf } from '@/data/palette';

/**
 * A print is a drawing in two inks on a 256 px square that tiles: red = the print colour,
 * green = a pale wash of the cloth colour. Players' own drawings go through the same door.
 */
export interface PrintArt { id: string; /** Metres per repeat. */ repeat: number; draw(c: CanvasRenderingContext2D, size: number): void }
const art = new Map<string, PrintArt>();
export function addPrintArt(name: string, a: PrintArt, locked?: string): void { registry.add({ id: a.id, name, locked }); art.set(a.id, a); }

export const INK = '#f00', WASH = '#0f0';
const cache = new Map<string, { mask: Texture; repeat: number }>();
export function printMask(id: string): { mask: Texture; repeat: number } {
  let hit = cache.get(id);
  if (hit) return hit;
  const a = art.get(id);
  if (!a || typeof document === 'undefined') {
    hit = { mask: new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1), repeat: 1 }; hit.mask.needsUpdate = true;
  } else {
    const t = new CanvasTexture(paint(a, 256));
    t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4;
    hit = { mask: t, repeat: a.repeat };
  }
  cache.set(id, hit);
  return hit;
}
/** Forget a cached print after the player redraws it. */
export const dropPrint = (id: string) => { cache.get(id)?.mask.dispose(); cache.delete(id); };

function paint(a: PrintArt, size: number): HTMLCanvasElement {
  const el = document.createElement('canvas'); el.width = el.height = size;
  const c = el.getContext('2d')!; c.fillStyle = '#000'; c.fillRect(0, 0, size, size);
  c.save(); a.draw(c, size); c.restore();
  return el;
}

/** Swatch image in real colours. */
export function printImage(id: string, ground: string, ink: string, size = 96): string {
  const el = document.createElement('canvas'); el.width = el.height = size;
  const c = el.getContext('2d')!, g = rgb(ground), k = rgb(ink), a = art.get(id);
  c.fillStyle = hexOf(ground); c.fillRect(0, 0, size, size);
  if (a) {
    const src = paint(a, size).getContext('2d')!.getImageData(0, 0, size, size), d = src.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, w = d[i + 1] / 255;
      for (let j = 0; j < 3; j++) { const base = g[j] + (255 - g[j]) * 0.45 * w; d[i + j] = base + (k[j] - base) * r; }
    }
    c.putImageData(src, 0, 0);
  }
  return el.toDataURL();
}
const rgb = (c: string) => { const h = hexOf(c); return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); };
/**
 * Prints players drew themselves. They live in the save, not the registry, so a drawing never makes
 * two copies of the game look different to each other. One character for each square, row by row from the
 * top: 0, A or . is bare cloth, 2 or C is the pale wash, anything else is ink.
 */
const drawn = new Map<string, string>();
export function drawPrints(saved: Readonly<Record<string, { size: number; data: string }>>): string[] {
  const changed: string[] = [];
  for (const [id, { size, data }] of Object.entries(saved)) {
    if (drawn.get(id) === data || registry.has(id) || size < 1 || data.length < size) continue;
    drawn.set(id, data); changed.push(id); dropPrint(id);
    art.set(id, { id, repeat: 0.3, draw(c, px) { const s = px / size; for (let i = 0; i < Math.min(data.length, size * size); i++) { const q = data[i]; if ('0A. '.includes(q)) continue; c.fillStyle = q === '2' || q === 'C' ? WASH : INK; c.fillRect((i % size) * s, Math.floor(i / size) * s, s + 0.5, s + 0.5); } } });
  }
  return changed;
}
