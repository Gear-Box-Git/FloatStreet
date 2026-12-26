import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, NoColorSpace, SRGBColorSpace, type Texture } from 'three';
import { hash, rng } from '@/core/util';

/**
 * Every texture in the game is made here from arithmetic, so there is nothing to license and
 * almost nothing to download. A surface is a function from (u, v) in 0..1 to tint and height;
 * the tint multiplies the vertex colour and the height becomes a normal map. All of them tile.
 */
export interface Texel {
  /** Grey, or red, green and blue when the surface shifts hue. */
  tint: number | [number, number, number];
  height: number; rough?: number;
  /** 1 where mortar or grout shows instead of the surface's own colour. */
  grout?: number;
}
export type SurfaceFn = (u: number, v: number, n: Noise) => Texel;

export class Noise {
  private grid: Float32Array;
  constructor(seed: number) { const r = rng(seed); this.grid = Float32Array.from({ length: 65536 }, r); }
  /** Smooth tiling noise, `fx` and `fy` whole numbers of features across the tile. `u` and `v` must be in 0..1. */
  at(u: number, v: number, fx: number, fy = fx, salt = 0): number {
    const x = u * fx, y = v * fy, x0 = Math.floor(x), y0 = Math.floor(y), x1 = x0 + 1 >= fx ? 0 : x0 + 1, y1 = y0 + 1 >= fy ? 0 : y0 + 1;
    const sx = smooth(x - x0), sy = smooth(y - y0), g = this.grid, j0 = y0 * 7919 + salt * 977, j1 = y1 * 7919 + salt * 977;
    const a = g[(x0 * 131 + j0) & 65535], b = g[(x1 * 131 + j0) & 65535], c = g[(x0 * 131 + j1) & 65535], d = g[(x1 * 131 + j1) & 65535];
    return a + (b - a) * sx + (c - a + (a - b - c + d) * sx) * sy;
  }
  fbm(u: number, v: number, fx: number, fy = fx, octaves = 4, salt = 0): number {
    let sum = 0, amp = 0.5, total = 0;
    for (let i = 0; i < octaves; i++) { sum += amp * this.at(u, v, fx << i, fy << i, salt + i); total += amp; amp *= 0.5; }
    return sum / total;
  }
  cell(i: number, j: number, salt = 0): number { return this.grid[(i * 131 + j * 7919 + salt * 977) & 65535]; }
}
const byte = (v: number) => Math.max(0, Math.min(255, v * 255));
const smooth = (t: number) => t * t * (3 - 2 * t);

export function bake(name: string, size: number, strength: number, fn: SurfaceFn): { map: Texture; normal: Texture; rough: Texture } {
  const n = new Noise(hash(name));
  const h = new Float32Array(size * size), map = new Uint8Array(size * size * 4), nrm = new Uint8Array(size * size * 4), rgh = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, t = fn((x + 0.5) / size, (y + 0.5) / size, n);
    h[i] = t.height;
    const grey = typeof t.tint === 'number', k = i * 4;
    for (let j = 0; j < 3; j++) map[k + j] = byte(grey ? t.tint as number : (t.tint as number[])[j]);
    map[k + 3] = 255 - byte(t.grout ?? 0);
    rgh[k] = rgh[k + 1] = rgh[k + 2] = byte(t.rough ?? 1); rgh[k + 3] = 255;
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const dx = (h[y * size + ((x + 1) % size)] - h[y * size + ((x + size - 1) % size)]) * strength;
    const dy = (h[((y + 1) % size) * size + x] - h[((y + size - 1) % size) * size + x]) * strength;
    const l = 1 / Math.sqrt(dx * dx + dy * dy + 1), k = i * 4;
    nrm[k] = (-dx * l * 0.5 + 0.5) * 255; nrm[k + 1] = (-dy * l * 0.5 + 0.5) * 255; nrm[k + 2] = (l * 0.5 + 0.5) * 255; nrm[k + 3] = 255;
  }
  const make = (d: Uint8Array, srgb: boolean) => {
    const t = new DataTexture(d as Uint8Array<ArrayBuffer>, size, size, RGBAFormat);
    t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4; t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; t.needsUpdate = true;
    return t;
  };
  return { map: make(map, true), normal: make(nrm, false), rough: make(rgh, false) };
}
