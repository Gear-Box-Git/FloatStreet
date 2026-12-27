import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, type Texture } from 'three';
import { prints as registry } from '@/data/defs';
import { hexOf } from '@/data/palette';
import { REPEAT, SIDE, smooth, unpack, type DrawnPrint } from './drawn/bitmap';

/**
 * A print is a drawing in two inks on a 256 px square that tiles: red = the print colour,
 * green = a pale wash of the cloth colour. Players' own drawings become the same thing (`setDrawn`).
 */
export interface PrintArt { id: string; /** Metres per repeat. */ repeat: number; draw(c: CanvasRenderingContext2D, size: number): void }
const art = new Map<string, PrintArt>();
export function addPrintArt(name: string, a: PrintArt, locked?: string): void { registry.add({ id: a.id, name, locked }); art.set(a.id, a); }

export const INK = '#f00', WASH = '#0f0';
/** Shared with the material, so a redrawn print changes everywhere at once with nothing rebuilt. */
interface Mask { mask: Texture; /** Repeats per metre. */ scale: { value: number } }
const cache = new Map<string, Mask>();
/** On the end of a print's id: one whole drawing per UV unit, for pictures and plates. */
export const FIT = '#';
export function printMask(id: string): Mask {
  if (id.endsWith(FIT)) { const own = id.slice(0, -1); return { mask: printMask(own).mask, scale: { value: registry.has(own) ? 1 : 0.5 } }; }
  let hit = cache.get(id);
  if (hit) return hit;
  if (typeof document === 'undefined') {
    const mask = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); mask.needsUpdate = true; hit = { mask, scale: { value: 1 } };
  } else {
    // Drawn prints pack four repeats into the picture, so they get a bigger one. One we have not met yet starts blank.
    const a = art.get(id), t = new CanvasTexture(paint(a ?? BLANK, !a || drawn.has(id) ? 512 : 256));
    t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4;
    hit = { mask: t, scale: { value: 1 / (a?.repeat ?? 1) } };
  }
  cache.set(id, hit);
  return hit;
}
const BLANK: PrintArt = { id: '', repeat: 1, draw() {} };

/* ---------- Prints the player drew ---------- */
const drawn = new Map<string, DrawnPrint>(), stamps = new Map<string, number>();
/** Add, change or (with null) forget a drawn print. Never touches the registry: friends compare registries to see that their games match. */
export function setDrawn(id: string, p: DrawnPrint | null): void {
  if (drawn.get(id) === p || (!p && !drawn.has(id))) return;
  // A drawing must never stand in for one of ours, whatever a friend's device calls it.
  if (registry.has(id)) return;
  stamps.set(id, (stamps.get(id) ?? 0) + 1);
  if (p) { drawn.set(id, p); art.set(id, drawnArt(id, p)); } else { drawn.delete(id); art.delete(id); }
  const live = cache.get(id), a = art.get(id);
  if (live && live.mask instanceof CanvasTexture) { live.mask.image = paint(a ?? BLANK, 512); live.scale.value = 1 / (a?.repeat ?? 1); live.mask.needsUpdate = true; }
}
/** Follow the save. */
export function syncDrawn(all: Record<string, DrawnPrint>): void {
  for (const id of [...drawn.keys()]) if (!id.startsWith('~') && !Object.hasOwn(all, id)) setDrawn(id, null);
  for (const [id, p] of Object.entries(all)) setDrawn(id, p);
}
/** A cache key for anything holding looks: the same words come out different once a print in them is redrawn. */
export function stamped(json: string): string {
  let out = json;
  if (stamps.size) for (const [, id] of json.matchAll(/"print":"([^"]+)"/g)) { const n = stamps.get(id); if (n) out += `|${id}@${n}`; }
  return out;
}
/** Two repeats each way in one picture, which is what lets a half-drop tile as a plain square. */
function drawnArt(id: string, p: DrawnPrint): PrintArt {
  let tile: HTMLCanvasElement | null = null;
  return { id, repeat: (p.repeat ?? REPEAT.usual) * 2, draw(c, size) {
    if (!tile) {
      const s = smooth(unpack(p), 2, !!p.drop), el = document.createElement('canvas'); el.width = el.height = s.size;
      const x = el.getContext('2d')!, img = x.createImageData(s.size, s.size);
      for (let i = 0; i < s.ink.length; i++) { img.data[i * 4] = s.ink[i]; img.data[i * 4 + 1] = s.wash[i]; img.data[i * 4 + 3] = 255; }
      x.putImageData(img, 0, 0); tile = el;
    }
    const h = size / 2;
    for (const col of [0, 1]) for (let row = -1; row < 2; row++) c.drawImage(tile, col * h, row * h + (col && p.drop ? h / 2 : 0), h, h);
  } };
}
/** One of our prints as dots, for a player who wants to start from it. */
export function dotsOf(id: string): Uint8Array {
  const p = drawn.get(id);
  if (p) return unpack(p);
  const px = new Uint8Array(SIDE * SIDE), a = art.get(id);
  if (!a) return px;
  const d = paint(a, SIDE).getContext('2d')!.getImageData(0, 0, SIDE, SIDE).data;
  for (let i = 0; i < px.length; i++) px[i] = d[i * 4] > 120 ? 1 : d[i * 4 + 1] > 120 ? 2 : 0;
  return px;
}
/** Metres across the whole picture of a print, which for a drawn one holds two repeats. */
export const spanOf = (id: string): number => art.get(id)?.repeat ?? 1;
export const repeatOf = (id: string): number => drawn.get(id)?.repeat ?? art.get(id)?.repeat ?? REPEAT.usual;

function paint(a: PrintArt, size: number): HTMLCanvasElement {
  const el = document.createElement('canvas'); el.width = el.height = size;
  const c = el.getContext('2d')!; c.fillStyle = '#000'; c.fillRect(0, 0, size, size);
  c.save(); a.draw(c, size); c.restore();
  return el;
}

const pictures = new Map<string, string>();
/** Swatch image in real colours. Kept, because a panel asks for two dozen every time a slider moves. */
export function printImage(id: string, ground: string, ink: string, size = 96): string {
  const key = `${id}@${stamps.get(id) ?? 0}|${ground}|${ink}|${size}`, had = pictures.get(key);
  if (had) return had;
  const url = printCanvas(id, ground, ink, size).toDataURL();
  pictures.set(key, url);
  if (pictures.size > 600) pictures.delete(pictures.keys().next().value!);
  return url;
}
/** One repeat in real colours, ready to be drawn onto something else. */
export function printCanvas(id: string, ground: string, ink: string, size: number): HTMLCanvasElement {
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
  return el;
}
const rgb = (c: string) => { const h = hexOf(c); return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); };
