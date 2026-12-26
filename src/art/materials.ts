import { DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, Vector2, type Material, type Texture } from 'three';
import type { Surface } from './contracts';
import { bake, type SurfaceFn } from './textures';
import { printMask } from './prints';

interface Recipe { tile: [number, number]; rough: number; metal?: number; bump?: number; size?: number; fn?: SurfaceFn; tweak?: (m: MeshPhysicalMaterial) => void }
const edge = (t: number, w: number) => Math.min(1, Math.min(t, 1 - t) / w);

/** `tile` is the size in metres that one texture repeat covers (u, v). */
const RECIPES: Record<Surface, Recipe> = {
  paint: { tile: [1.2, 1.2], rough: 0.72, bump: 0.35, size: 128, fn: (u, v, n) => ({ tint: 0.965 + 0.035 * n.fbm(u, v, 6), height: n.fbm(u, v, 24, 24, 2) * 0.3 }) },
  wood: { tile: [1.4, 0.5], rough: 0.55, bump: 1.0, size: 256, fn: (u, v, n) => {
    const warp = n.fbm(u, v, 3, 4, 3) * 0.5; const g = n.fbm(u, (v + warp * 0.12) % 1, 3, 48, 3); const rings = 0.5 + 0.5 * Math.sin((v * 9 + warp * 3) * Math.PI * 2);
    return { tint: 0.74 + 0.2 * g + 0.08 * rings, height: g * 0.5, rough: 0.9 + 0.1 * g }; } },
  plank: { tile: [3.6, 1.2], rough: 0.62, bump: 1.8, size: 512, fn: (u, v, n) => {
    const row = Math.floor(v * 8), fv = v * 8 - row, off = n.cell(row, 3), uu = (u + off) % 1, col = Math.floor(uu * 3), fu = uu * 3 - col;
    const tone = n.cell(row, col, 5), g = n.fbm((u + tone) % 1, v, 4, 64, 3), gap = Math.min(edge(fv, 0.045), edge(fu, 0.006));
    return { tint: (0.66 + 0.24 * tone + 0.2 * (g - 0.5)) * (0.45 + 0.55 * gap), height: gap * 0.8 + g * 0.18, rough: 0.85 + 0.15 * g }; } },
  fabric: { tile: [0.24, 0.24], rough: 0.95, bump: 1.4, size: 128, fn: (u, v, n) => {
    const a = Math.sin(u * 32 * Math.PI * 2), b = Math.sin(v * 32 * Math.PI * 2), w = 0.5 + 0.25 * a * b;
    return { tint: 0.9 + 0.08 * w + 0.03 * n.fbm(u, v, 8), height: w * 0.5 + 0.25 * n.fbm(u, v, 12) }; } },
  brick: { tile: [0.96, 0.6], rough: 0.88, bump: 2.4, size: 256, fn: (u, v, n) => {
    const row = Math.floor(v * 8), fv = v * 8 - row, uu = (u * 4 + (row % 2) * 0.5) % 4, col = Math.floor(uu), fu = uu - col;
    const m = Math.min(edge(fv, 0.13), edge(fu, 0.05)), inside = m > 0.75 ? 1 : 0, t = n.cell(row, col, 9);
    return { tint: inside ? 0.78 + 0.2 * t + 0.08 * (n.fbm(u, v, 16) - 0.5) : 1.35 * 0.74, height: inside ? 0.8 + 0.2 * n.fbm(u, v, 24) : 0.2 }; } },
  tile: { tile: [1.2, 1.2], rough: 0.22, bump: 1.6, size: 256, fn: (u, v, n) => {
    const row = Math.floor(v * 4), col = Math.floor(u * 4), m = Math.min(edge(v * 4 - row, 0.03), edge(u * 4 - col, 0.03));
    return { tint: (0.95 + 0.05 * n.cell(row, col)) * (0.82 + 0.18 * m), height: Math.min(1, m * 1.4), rough: m < 0.7 ? 3 : 1 }; } },
  siding: { tile: [2.4, 1.6], rough: 0.68, bump: 3.0, size: 256, fn: (u, v, n) => {
    const row = v * 10, f = row - Math.floor(row), lip = f < 0.1 ? f / 0.1 : 1;
    return { tint: (0.95 + 0.05 * n.fbm(u, v, 4, 40, 2)) * (0.72 + 0.28 * lip), height: lip * (1 - 0.6 * f) * 0.8 }; } },
  shingle: { tile: [1.6, 1.6], rough: 0.9, bump: 2.6, size: 256, fn: (u, v, n) => {
    const row = Math.floor(v * 10), fv = v * 10 - row, uu = u * 8 + (row % 2) * 0.5, col = Math.floor(uu) % 8, fu = uu - Math.floor(uu);
    const m = Math.min(Math.min(1, fv / 0.1), edge(fu, 0.05));
    return { tint: (0.76 + 0.24 * n.cell(row, col, 2)) * (0.6 + 0.4 * m), height: m * (1 - fv * 0.5) + 0.15 * n.fbm(u, v, 32) }; } },
  metal: { tile: [1, 1], rough: 0.42, metal: 0.7 },
  chrome: { tile: [1, 1], rough: 0.14, metal: 1 },
  ceramic: { tile: [1, 1], rough: 0.16, tweak: (m) => { m.clearcoat = 0.6; m.clearcoatRoughness = 0.1; } },
  plastic: { tile: [1, 1], rough: 0.38 },
  rubber: { tile: [1, 1], rough: 0.85 },
  glass: { tile: [1, 1], rough: 0.06, tweak: (m) => { m.transparent = true; m.opacity = 0.32; m.depthWrite = false; } },
  leaf: { tile: [0.5, 0.5], rough: 0.5, bump: 0.8, size: 128, fn: (u, v, n) => ({ tint: 0.82 + 0.18 * n.fbm(u, v, 6), height: n.fbm(u, v, 12) }), tweak: (m) => { m.side = DoubleSide; } },
  glow: { tile: [1, 1], rough: 0.9, tweak: (m) => { m.emissive.set('#fff1d0'); m.emissiveIntensity = 0.25; } },
  screen: { tile: [1, 1], rough: 0.12 },
  paper: { tile: [0.6, 0.6], rough: 0.9 },
  water: { tile: [1, 1], rough: 0.05, tweak: (m) => { m.transparent = true; m.opacity = 0.8; } },
  skin: { tile: [0.3, 0.3], rough: 0.58, tweak: (m) => { m.sheen = 0.25; m.sheenRoughness = 0.6; } },
  hair: { tile: [0.12, 0.3], rough: 0.55, bump: 1.2, size: 128, fn: (u, v, n) => ({ tint: 0.75 + 0.25 * n.fbm(u, v, 32, 3, 3), height: n.fbm(u, v, 48, 2, 2) }) },
};

const baked = new Map<Surface, ReturnType<typeof bake>>();
const made = new Map<string, Material>();
/** Lamps and windows read this; the world sets it from the time of day. */
export const nightUniform = { value: 0 };

export function surfaceMaterial(surface: Surface, print: string | null = null): Material {
  const key = `${surface}|${print ?? ''}`;
  const hit = made.get(key);
  if (hit) return hit;
  const r = RECIPES[surface];
  const m = r.tweak ? new MeshPhysicalMaterial() : (new MeshStandardMaterial() as MeshPhysicalMaterial);
  m.name = key; m.vertexColors = true; m.roughness = r.rough; m.metalness = r.metal ?? 0;
  if (r.fn) {
    let b = baked.get(surface);
    if (!b) baked.set(surface, (b = bake(surface, r.size ?? 256, r.bump ?? 1, r.fn)));
    for (const t of [b.map, b.normal, b.rough] as Texture[]) t.repeat.set(1 / r.tile[0], 1 / r.tile[1]);
    m.map = b.map; m.normalMap = b.normal; m.roughnessMap = b.rough; m.normalScale = new Vector2(1, 1);
  }
  r.tweak?.(m);
  if (print) addPrint(m, print);
  made.set(key, m);
  return m;
}

/** Mixes the `ink` vertex colour over the base wherever the print mask says so. UVs are in metres. */
function addPrint(m: MeshStandardMaterial, print: string): void {
  const { mask, repeat } = printMask(print);
  m.customProgramCacheKey = () => 'print';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.printMask = { value: mask };
    sh.uniforms.printRepeat = { value: 1 / repeat };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 ink; varying vec3 vInk; varying vec2 vPrintUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInk = ink; vPrintUv = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D printMask; uniform float printRepeat; varying vec3 vInk; varying vec2 vPrintUv;')
      .replace('#include <color_fragment>', `
        vec3 grain = diffuseColor.rgb;
        vec4 pm = texture2D(printMask, vPrintUv * printRepeat);
        // r = ink, g = a lighter wash of the ground colour
        diffuseColor.rgb = grain * mix(mix(vColor.rgb, min(vColor.rgb * 1.5 + 0.08, vec3(1.0)), pm.g), vInk, pm.r);`);
  };
}
