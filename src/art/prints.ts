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
