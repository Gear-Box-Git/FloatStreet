import { DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, Vector2, type Material, type Texture } from 'three';
import type { Surface } from './contracts';
import { bake, type SurfaceFn } from './textures';
import { printMask } from './prints';

interface Recipe {
  /** Metres that one texture repeat covers (u, v). */
  tile: [number, number]; rough: number; metal?: number; bump?: number; size?: number; fn?: SurfaceFn;
  /** Brightens the whole surface, so a tint map can go above the picked colour as well as below. */
  gain?: number;
  /** Colour of the lines between tiles or bricks. The same whatever the tile colour, which keeps them crisp. */
  grout?: string;
  /** 0..1: how far to weather the picked colour towards grey. White stays white, orange oak becomes deck. */
  mute?: number;
  physical?: boolean; tweak?: (m: MeshPhysicalMaterial) => void;
}
const edge = (t: number, w: number) => Math.min(1, Math.min(t, 1 - t) / w);
const step = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

const RECIPES: Record<Surface, Recipe> = {
  paint: { tile: [1.2, 1.2], rough: 0.68, bump: 0.18, size: 128, fn: (u, v, n) => ({ tint: 0.99 + 0.01 * n.fbm(u, v, 6, 6, 2), height: n.fbm(u, v, 24, 24, 2) * 0.3 }) },
  wood: { tile: [1.4, 0.5], rough: 0.5, bump: 0.5, size: 256, gain: 1.16, fn: (u, v, n) => {
    const bend = n.at(u, v, 2, 3) * 0.09, w = (v + bend) % 1, fine = n.fbm(u, w, 3, 56, 2), broad = n.fbm(u, w, 2, 9, 2, 4), t = 0.86 + 0.16 * (fine - 0.5) + 0.2 * (broad - 0.5);
    return { tint: [t + 0.02, t, t - 0.02], height: fine * 0.5, rough: 0.88 + 0.12 * fine }; } },
  // Boards 15 cm wide and about 1.2 m long, each its own shade. A little less orange than furniture so pieces stand out against the floor.
  plank: { tile: [3.6, 1.2], rough: 0.6, bump: 1.1, size: 512, gain: 1.3, mute: 0.16, fn: (u, v, n) => {
    const row = Math.floor(v * 8), fv = v * 8 - row, uu = (u + n.cell(row, 3)) % 1, col = Math.floor(uu * 3), fu = uu * 3 - col;
    const tone = n.cell(row, col, 5), warm = n.cell(row, col, 8) - 0.5, shift = (u + tone * 0.71) % 1;
    const streak = n.fbm(shift, v, 5, 72, 2), figure = n.fbm(shift, v, 3, 20, 2, 5), seam = Math.min(step(edge(fv, 0.5), 0.012, 0.05), step(edge(fu, 0.5), 0.002, 0.0065));
    const t = (0.8 + 0.13 * (tone - 0.5) + 0.2 * (streak - 0.5) + 0.2 * (figure - 0.5)) * (0.45 + 0.55 * seam);
    return { tint: [t * (0.985 + 0.05 * warm), t * 1.03, t * (0.985 - 0.07 * warm)], height: seam * 0.7 + streak * 0.16, rough: 0.84 + 0.16 * streak }; } },
  // Threads are only just there: strong ones turn to moire as soon as the camera pulls back.
  fabric: { tile: [0.32, 0.32], rough: 0.94, bump: 0.7, size: 128, gain: 1.06, fn: (u, v, n) => {
    const w = 0.5 + 0.25 * Math.sin(u * 28 * Math.PI * 2) * Math.sin(v * 28 * Math.PI * 2), soft = n.fbm(u, v, 7, 7, 3);
    return { tint: 0.94 + 0.04 * w + 0.025 * (soft - 0.5), height: w * 0.45 + soft * 0.5 }; } },
  brick: { tile: [1, 0.6], rough: 0.7, bump: 1.6, size: 256, gain: 1.08, grout: '#f1eee6', fn: (u, v, n) => {
    const row = Math.floor(v * 6), fv = v * 6 - row, uu = (u * 4 + (row % 2) * 0.5) % 4, col = Math.floor(uu), fu = uu - col;
    const m = Math.min(Math.min(fv, 1 - fv) * 0.1, Math.min(fu, 1 - fu) * 0.25), face = step(m, 0.0028, 0.0052), t = n.cell(row, col, 9);
    return { tint: 0.9 + 0.1 * t + 0.05 * (n.fbm(u, v, 16, 12, 2) - 0.5), height: face * (0.7 + 0.12 * n.fbm(u, v, 24, 20, 2)), grout: 1 - face, rough: 0.85 + 0.15 * face }; } },
  tile: { tile: [1.2, 1.2], rough: 0.2, bump: 1.1, size: 256, grout: '#b7bfc1', fn: (u, v, n) => {
    const row = Math.floor(v * 4), col = Math.floor(u * 4), fv = v * 4 - row, fu = u * 4 - col, m = Math.min(fv, 1 - fv, fu, 1 - fu) * 0.3, face = step(m, 0.0024, 0.0058);
    return { tint: 0.955 + 0.045 * n.cell(row, col), height: face, grout: 1 - face, rough: 1.2 - 0.2 * face }; } },
  siding: { tile: [2.4, 1.6], rough: 0.62, bump: 2.2, size: 256, gain: 1.05, fn: (u, v, n) => {
    const row = v * 10, f = row - Math.floor(row), lip = step(f, 0, 0.09);
    return { tint: (0.955 + 0.045 * n.fbm(u, v, 4, 40, 2)) * (0.66 + 0.34 * lip), height: lip * (1 - 0.6 * f) * 0.8 }; } },
  shingle: { tile: [1.6, 1.6], rough: 0.86, bump: 1.8, size: 256, gain: 1.1, fn: (u, v, n) => {
    const row = Math.floor(v * 10), fv = v * 10 - row, uu = u * 8 + (row % 2) * 0.5, col = Math.floor(uu) % 8, fu = uu - Math.floor(uu);
    const m = Math.min(step(fv, 0, 0.12), edge(fu, 0.05)), t = 0.82 + 0.16 * n.cell(row, col, 2);
    return { tint: t * (0.58 + 0.42 * m), height: m * (1 - fv * 0.5) + 0.12 * n.fbm(u, v, 32, 32, 2) }; } },
  metal: { tile: [1, 1], rough: 0.36, metal: 0.35 },
  chrome: { tile: [1, 1], rough: 0.16, metal: 0.95 },
  ceramic: { tile: [1, 1], rough: 0.14 },
  plastic: { tile: [1, 1], rough: 0.36 },
  rubber: { tile: [1, 1], rough: 0.85 },
  glass: { tile: [1, 1], rough: 0.06, tweak: (m) => { m.transparent = true; m.opacity = 0.32; m.depthWrite = false; } },
  leaf: { tile: [0.4, 0.4], rough: 0.42, bump: 0.35, size: 128, fn: (u, v, n) => ({ tint: 0.93 + 0.07 * n.fbm(u, v, 5, 5, 2), height: n.fbm(u, v, 9, 9, 2) }), tweak: (m) => { m.side = DoubleSide; } },
  glow: { tile: [1, 1], rough: 0.9 },
  screen: { tile: [1, 1], rough: 0.12 },
  paper: { tile: [0.6, 0.6], rough: 0.9 },
  water: { tile: [1, 1], rough: 0.05, tweak: (m) => { m.transparent = true; m.opacity = 0.8; } },
  skin: { tile: [0.3, 0.3], rough: 0.58, physical: true, tweak: (m) => { m.sheen = 0.25; m.sheenRoughness = 0.6; } },
  hair: { tile: [0.12, 0.3], rough: 0.55, bump: 1.2, size: 128, fn: (u, v, n) => ({ tint: 0.75 + 0.25 * n.fbm(u, v, 32, 3, 3), height: n.fbm(u, v, 48, 2, 2) }) },
};

const baked = new Map<Surface, ReturnType<typeof bake>>();
const made = new Map<string, Material>();
/** 0 by day, 1 at night. Everything with the `glow` surface brightens with it; the world sets it from the clock. */
export const nightUniform = { value: 0 };

const textures = (surface: Surface, r: Recipe) => {
  let b = baked.get(surface);
  if (!b) baked.set(surface, (b = bake(surface, r.size ?? 256, r.bump ?? 1, r.fn!)));
  return b;
};
/** Make every texture now, so the first look at a new room never hitches. */
export function bakeSurfaces(): void { for (const [s, r] of Object.entries(RECIPES)) if (r.fn) textures(s as Surface, r); }

export function surfaceMaterial(surface: Surface, print: string | null = null): Material {
  const key = `${surface}|${print ?? ''}`;
  const hit = made.get(key);
  if (hit) return hit;
  const r = RECIPES[surface];
  const m = r.physical ? new MeshPhysicalMaterial() : (new MeshStandardMaterial() as MeshPhysicalMaterial);
  m.name = key; m.vertexColors = true; m.roughness = r.rough; m.metalness = r.metal ?? 0;
  if (r.gain) m.color.setScalar(r.gain);
  if (r.fn) {
    const b = textures(surface, r);
    for (const t of [b.map, b.normal, b.rough] as Texture[]) t.repeat.set(1 / r.tile[0], 1 / r.tile[1]);
    m.map = b.map; m.normalMap = b.normal; m.roughnessMap = b.rough; m.normalScale = new Vector2(1, 1);
  }
  r.tweak?.(m);
  extend(m, { print, grout: r.grout, mute: r.mute, glow: surface === 'glow' });
  made.set(key, m);
  return m;
}

/** The few small things the stock material cannot do: prints, white grout, weathered boards and lamps that wake at dusk. */
function extend(m: MeshStandardMaterial, o: { print: string | null; grout?: string; mute?: number; glow: boolean }): void {
  if (!o.print && !o.grout && !o.mute && !o.glow) return;
  m.customProgramCacheKey = () => `fs:${o.print ? 'p' : ''}${o.grout ? `g${o.grout}` : ''}${o.mute ? `m${o.mute}` : ''}${o.glow ? 'n' : ''}`;
  m.onBeforeCompile = (sh) => {
    const add = (where: 'vertexShader' | 'fragmentShader', chunk: string, code: string) => { sh[where] = sh[where].replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`); };
    if (o.grout) {
      const c = [1, 3, 5].map((i) => (parseInt(o.grout!.slice(i, i + 2), 16) / 255) ** 2.2);
      // Map alpha marks the lines. Alpha goes back to 1 afterwards because the surface is solid.
      add('fragmentShader', 'color_fragment', `diffuseColor.rgb = mix(vec3(${c.map((v) => v.toFixed(4)).join(',')}), diffuseColor.rgb, sampledDiffuseColor.a); diffuseColor.a = 1.0;`);
    }
    if (o.mute) add('fragmentShader', 'color_fragment', `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), ${o.mute.toFixed(3)});`);
    if (o.print) {
      const { mask, repeat } = printMask(o.print);
      sh.uniforms.printMask = { value: mask }; sh.uniforms.printRepeat = { value: 1 / repeat };
      add('vertexShader', 'common', 'attribute vec3 ink; varying vec3 vInk; varying vec2 vPrintUv;');
      add('vertexShader', 'begin_vertex', 'vInk = ink; vPrintUv = uv;');
      add('fragmentShader', 'common', 'uniform sampler2D printMask; uniform float printRepeat; varying vec3 vInk; varying vec2 vPrintUv;');
      // Red is ink and green is a paler wash of the ground. Undo the ground colour, keep its texture, then lay the ink.
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `
        vec3 grain = diffuseColor.rgb;
        vec4 pm = texture2D(printMask, vPrintUv * printRepeat);
        diffuseColor.rgb = grain * mix(mix(vColor.rgb, min(vColor.rgb * 1.5 + 0.08, vec3(1.0)), pm.g), vInk, pm.r);`);
    }
    if (o.glow) {
      sh.uniforms.glowNight = nightUniform; // named apart: houses add their own `night` on top of these materials
      add('fragmentShader', 'common', 'uniform float glowNight;');
      add('fragmentShader', 'emissivemap_fragment', `totalEmissiveRadiance += ${o.print ? 'diffuseColor.rgb' : 'vColor.rgb'} * mix(vec3(0.12), vec3(1.9, 1.45, 0.95), glowNight);`);
    }
  };
}
