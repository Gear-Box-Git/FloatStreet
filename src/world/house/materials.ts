import { AdditiveBlending, DoubleSide, Material, MeshDepthMaterial, MeshLambertMaterial, MeshStandardMaterial, ShaderMaterial, type WebGLProgramParametersWithUniforms } from 'three';
import type { ArtService, Surface } from '@/art/contracts';
import { nightUniform } from '@/art/materials';
import { WALL_H } from '@/build/contracts';
import { bakeFinish, finishOf, PANE, PLAIN } from './finishes';

/**
 * Walls sink on the graphics chip. Every wall vertex knows which group of walls it belongs to, and
 * one small array says how high each group stands, so turning the camera never rebuilds a mesh.
 *   cut = (group, floor height, vanish height, rides)
 * A piece vanishes once its wall is lower than the vanish height, and caps ride on top of the wall.
 */
export const SLOTS = 10;
export const FULL = 1000;
export interface CutUniforms { cuts: { value: number[] }; warm: { value: number } }
export const newCuts = (): CutUniforms => ({ cuts: { value: Array.from({ length: SLOTS }, () => FULL) }, warm: { value: 0 } });

/** The same sum the shader does, for picking. Null when the point has vanished. */
export function cutY(y: number, cuts: number[], slot: number, base: number, foot: number, rides: number): number | null {
  const limit = cuts[slot];
  if (limit <= foot) return null;
  if (rides > 0.5) return y - Math.max(0, WALL_H - limit);
  return Math.min(y, base + limit);
}

const CUT_PARS = `
attribute vec4 cut;
uniform float cuts[${SLOTS}];
vec3 cutWall(vec3 p) {
  float limit = cuts[int(cut.x + 0.5)];
  if (limit <= cut.z) return vec3(0.0, cut.y, 0.0);
  if (cut.w > 0.5) p.y -= max(0.0, ${WALL_H.toFixed(3)} - limit); else p.y = min(p.y, cut.y + limit);
  return p;
}`;
const CUT_BEGIN = 'vec3 transformed = cutWall(position);';
type Shader = WebGLProgramParametersWithUniforms;
const swap = (s: string, chunk: string, by: string) => s.replace(`#include <${chunk}>`, by);

/** Lamplight that fills open rooms after dark, stronger near the ceiling lamps than on the boards. */
const warmPars = 'uniform float houseWarm; uniform float houseNight;';
const warmLight = '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.64, 0.34) * houseWarm * houseNight;';

function inside(sh: Shader, u: CutUniforms, cut: boolean): void {
  if (cut) {
    sh.uniforms.cuts = u.cuts;
    sh.vertexShader = swap(swap(sh.vertexShader, 'common', `#include <common>\n${CUT_PARS}`), 'begin_vertex', CUT_BEGIN);
  }
  sh.uniforms.houseWarm = u.warm; sh.uniforms.houseNight = nightUniform;
  sh.fragmentShader = swap(swap(sh.fragmentShader, 'common', `#include <common>\n${warmPars}`), 'emissivemap_fragment', warmLight);
}

/** Wants vInk, vPane, vColor and houseNight; leaves the light in `paneLight`. */
export const PANE_COLOUR = `
  // vInk.x: 1 = seen from outdoors, 0 = from the room. vInk.y: this window's own brightness after dark.
  vec3 paneView = normalize(vViewPosition);
  vec3 paneUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  vec3 paneRay = reflect(-paneView, normalize(vNormal));
  float paneRise = dot(paneRay, paneUp);
  float paneEdge = pow(1.0 - clamp(dot(normalize(vNormal), paneView), 0.0, 1.0), 3.0);
  vec3 paneSky = paneRise > 0.0 ? mix(vec3(0.62, 0.76, 0.84), vec3(0.24, 0.46, 0.68), min(1.0, paneRise * 1.6)) : mix(vec3(0.42, 0.60, 0.68), vec3(0.03, 0.17, 0.25), min(1.0, -paneRise * 2.5));
  // Two soft diagonal streaks say "glass" even when there is nothing much to reflect.
  float paneStreak = fract((vPane.x + vPane.y * 0.55) * 0.9 + vInk.y);
  float paneSheen = smoothstep(0.30, 0.34, paneStreak) - smoothstep(0.50, 0.54, paneStreak) + smoothstep(0.58, 0.61, paneStreak) - smoothstep(0.65, 0.68, paneStreak);
  vec3 paneOut = vColor.rgb * 0.8 + paneSky * (0.05 + 0.045 * paneSheen + 0.8 * paneEdge);
  vec3 paneIn = mix(vec3(0.66, 0.79, 0.87), vColor.rgb, 0.04);
  vec3 paneGlow = mix(vec3(1.0, 0.56, 0.22), vec3(1.0, 0.74, 0.42), clamp(vPane.y, 0.0, 1.0)) * (0.85 + 0.35 * vInk.y);
  vec3 paneDark = vec3(0.012, 0.02, 0.05) + paneSky * 0.03;
  vec3 paneLight = mix(mix(paneIn * 0.92, paneOut * 0.55, vInk.x), mix(paneDark, paneGlow * 4.2, vInk.x), houseNight);
  diffuseColor.rgb = mix(vec3(0.05), paneOut * 0.4, vInk.x) * (1.0 - houseNight * 0.8);`;

function finishMaterial(id: string, u: CutUniforms | null, cut: boolean): Material {
  const f = finishOf(id), m = new MeshStandardMaterial({ vertexColors: true, roughness: f.rough, metalness: f.metal ?? 0 });
  m.name = `house ${id}`;
  if (f.fn) { const b = bakeFinish(f); m.map = b.map; m.normalMap = b.normal; m.roughnessMap = b.rough; }
  if (id === PANE) m.envMapIntensity = 0.7;
  const kind = id === PANE ? 'pane' : id === PLAIN ? 'plain' : 'map';
  m.customProgramCacheKey = () => `house ${kind} ${u ? 'in' : 'out'} ${cut}`;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = swap(sh.vertexShader, 'common', '#include <common>\nattribute vec3 ink; varying vec3 vInk; varying vec2 vPane;');
    sh.fragmentShader = swap(sh.fragmentShader, 'common', '#include <common>\nvarying vec3 vInk; varying vec2 vPane;');
    if (u) inside(sh, u, cut); else if (kind === 'pane') { sh.uniforms.houseNight = nightUniform; sh.fragmentShader = swap(sh.fragmentShader, 'common', '#include <common>\nuniform float houseNight;'); }
    sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvInk = ink; vPane = uv;');
    // Slide the texture with the wall so it is trimmed, not squashed.
    if (cut && kind === 'map') sh.vertexShader = sh.vertexShader.replace(CUT_BEGIN, `${CUT_BEGIN}
      if (cut.w < 0.5 && abs(normal.y) < 0.5) { float drop = (position.y - transformed.y) * mapTransform[1][1]; vMapUv.y -= drop; vNormalMapUv.y -= drop; vRoughnessMapUv.y -= drop; }`);
    if (kind === 'map') sh.fragmentShader = swap(sh.fragmentShader, 'color_fragment', 'diffuseColor.rgb *= mix(vColor.rgb, vInk, diffuseColor.a); diffuseColor.a = 1.0;');
    if (kind === 'plain') sh.fragmentShader = sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vInk.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vInk.x;');
    if (kind === 'pane') sh.fragmentShader = swap(sh.fragmentShader, 'color_fragment', PANE_COLOUR).replace(u ? warmLight : '#include <emissivemap_fragment>', 'totalEmissiveRadiance += paneLight;');
  };
  return m;
}

/** An art material with the wall and lamplight tricks added. The shared original is left alone. */
function artVariant(base: Material, u: CutUniforms, cut: boolean): Material {
  const m = base.clone();
  const key = base.customProgramCacheKey();
  m.customProgramCacheKey = () => `${key} house ${cut}`;
  m.onBeforeCompile = (sh, r) => { base.onBeforeCompile(sh, r); inside(sh, u, cut);
    // Wallpaper is trimmed as its wall sinks, like the finishes above.
    if (cut) sh.vertexShader = sh.vertexShader.replace('vPrintUv = uv;', 'vPrintUv = uv; if (cut.w < 0.5 && abs(normal.y) < 0.5) vPrintUv.y -= position.y - transformed.y;'); };
  return m;
}

/**
 * Soft shade painted over floors and walls: contact shadows under furniture and the darkening where
 * surfaces meet. Each quad carries its own rounded box, and the shade fades away from it.
 */
function shadeMaterial(u: CutUniforms | null): Material {
  return new ShaderMaterial({
    name: 'house shade', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { cuts: u?.cuts ?? { value: [] } },
    vertexShader: `${u ? CUT_PARS : ''} attribute vec4 box; attribute vec2 soft; varying vec4 vBox; varying vec2 vSoft;
      void main() { vBox = box; vSoft = soft; vec3 p = ${u ? 'cutWall(position)' : 'position'}; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying vec4 vBox; varying vec2 vSoft;
      void main() {
        vec2 q = abs(vBox.xy) - vBox.zw; float r = vSoft.x * 0.5;
        float d = length(max(q + r, 0.0)) + min(max(q.x, q.y) + r, 0.0) - r;
        float k = clamp(1.0 - (d + r * 0.6) / (vSoft.x + r * 0.6), 0.0, 1.0);
        gl_FragColor = vec4(0.03, 0.035, 0.06, vSoft.y * k * k * (3.0 - 2.0 * k));
      }`,
  });
}

/** What the water and the sun see instead of the real thing: colour and form, no textures. */
function standInMaterial(lit: boolean, u: CutUniforms | null): Material {
  const m = new MeshLambertMaterial({ vertexColors: true, name: 'stand-in', side: DoubleSide }); // leaves are single sheets
  m.customProgramCacheKey = () => `stand-in ${lit} ${!!u}`;
  m.onBeforeCompile = (sh) => {
    if (u) { sh.uniforms.cuts = u.cuts; sh.vertexShader = swap(swap(sh.vertexShader, 'common', `#include <common>\n${CUT_PARS}`), 'begin_vertex', CUT_BEGIN); }
    if (!lit) return;
    sh.uniforms.houseNight = nightUniform;
    sh.fragmentShader = swap(swap(sh.fragmentShader, 'common', '#include <common>\nuniform float houseNight;'), 'emissivemap_fragment', 'totalEmissiveRadiance += vec3(1.3, 0.78, 0.33) * houseNight;');
  };
  return m;
}

/** Mesh keys: `h:<finish>`, `a:<surface>|<print>`, `stand-in`, `stand-in lit`, `shade` or `halo`. */
export const SHADE = 'shade', HALO = 'halo', STAND_IN = 'stand-in';
const plainFor = (key: string, u: CutUniforms | null): Material => (key.startsWith(STAND_IN) ? standInMaterial(key !== STAND_IN, u) : finishMaterial(key.slice(2), u, false));
/**
 * The bloom round a lit lamp and the pool it throws, which come up with the dusk. Real lights are too
 * dear to give every lamp one. `box` is the place in the glow, its size and its strength; `soft.x` is
 * 1 for a pool lying on a floor or wall and 0 for a bloom that always faces the eye.
 */
function haloMaterial(u: CutUniforms | null): Material {
  return new ShaderMaterial({
    name: 'house halo', transparent: true, depthWrite: false, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    uniforms: { cuts: u?.cuts ?? { value: [] }, houseNight: nightUniform },
    vertexShader: `${u ? CUT_PARS : ''} attribute vec4 box; attribute vec2 soft; uniform float houseNight; varying vec2 vAt; varying vec3 vGlow; varying float vPool;
      void main() { vAt = box.xy; vPool = soft.x; vGlow = color * box.w * houseNight;
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        // Brought a little towards the eye, so the shade does not cut the bloom in half.
        if (soft.x < 0.5) { p.xyz -= normalize(p.xyz) * 0.16; p.xy += box.xy * box.z; }
        gl_Position = projectionMatrix * p;
        ${u ? 'if (houseNight < 0.02 || cuts[int(cut.x + 0.5)] <= cut.z) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);' : 'if (houseNight < 0.02) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);'} }`,
    fragmentShader: `varying vec2 vAt; varying vec3 vGlow; varying float vPool;
      void main() { float k = max(0.0, 1.0 - length(vAt)); gl_FragColor = vec4(vGlow * mix(k * k * k, k * k, vPool), 1.0); }`,
    vertexColors: true,
  });
}

const outdoors = new Map<string, Material>();
export function outdoorMaterial(key: string, art: ArtService): Material {
  if (key.startsWith('a:')) return artMaterial(key, art);
  let m = outdoors.get(key);
  if (!m) outdoors.set(key, (m = key === SHADE ? shadeMaterial(null) : key === HALO ? haloMaterial(null) : plainFor(key, null)));
  return m;
}
function artMaterial(key: string, art: ArtService): Material {
  const [surface, print] = key.slice(2).split('|');
  return art.material(surface as Surface, print || null);
}

/** One opened house's own materials: they share textures and programs, and differ only in how far its walls are down. */
export class IndoorMaterials {
  readonly uniforms = newCuts();
  private made = new Map<string, { from: Material | null; m: Material }>();
  readonly depth: MeshDepthMaterial;
  constructor(private art: ArtService) {
    this.depth = new MeshDepthMaterial();
    this.depth.onBeforeCompile = (sh) => {
      sh.uniforms.cuts = this.uniforms.cuts;
      sh.vertexShader = swap(swap(sh.vertexShader, 'common', `#include <common>\n${CUT_PARS}`), 'begin_vertex', CUT_BEGIN);
    };
    this.depth.customProgramCacheKey = () => 'house depth';
  }
  get(key: string, cut: boolean): Material {
    const id = `${key}/${cut}`, from = key.startsWith('a:') ? artMaterial(key, this.art) : null, hit = this.made.get(id);
    if (hit && hit.from === from) return hit.m;
    hit?.m.dispose();
    const m = key === SHADE ? (cut ? shadeMaterial(this.uniforms) : outdoorMaterial(SHADE, this.art)) : key === HALO ? (cut ? haloMaterial(this.uniforms) : outdoorMaterial(HALO, this.art)) : key.startsWith(STAND_IN) ? (cut ? plainFor(key, this.uniforms) : outdoorMaterial(key, this.art)) : from ? artVariant(from, this.uniforms, cut) : finishMaterial(key.slice(2), this.uniforms, cut);
    this.made.set(id, { from, m });
    return m;
  }
  dispose(): void {
    for (const [id, { m }] of this.made) if (!/^(shade|halo|stand-in).*\/false$/.test(id)) m.dispose();
    this.depth.dispose(); this.made.clear();
  }
}
