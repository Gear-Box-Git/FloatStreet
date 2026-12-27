/**
 * How a coat lies on the cat. Each point of the skin carries its three colours and how deep it is
 * inside each marking, and the shader finds the edges, so stripes stay crisp on a coarse skin and
 * every cat shares one material.
 */
import { BufferAttribute, BufferGeometry, Color, MeshStandardMaterial, Sphere, Vector3 } from 'three';
import { furOf, type FurDef } from '@/content/cats/coats';
import type { Look } from '@/core/types';
import { hexOf } from '@/data/palette';
import { catSkin, collarSkin, EYE, type Part, type Skin, type V } from './body';

const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Smooth noise in space, 0..1. */
function noise(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k);
  const r = (a: number, b: number, c: number) => { const h = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return h - Math.floor(h); }, mix = (a: number, b: number, t: number) => a + (b - a) * t;
  return mix(mix(mix(r(i, j, k), r(i + 1, j, k), u), mix(r(i, j + 1, k), r(i + 1, j + 1, k), u), v), mix(mix(r(i, j, k + 1), r(i + 1, j, k + 1), u), mix(r(i, j + 1, k + 1), r(i + 1, j + 1, k + 1), u), v), w);
}

/** Depth inside the first and second marking (over 1 = well inside, under -1 = well outside), and stripes: where along them, how strong. */
interface Mark { a: number; b: number; phase: number; band: number }
const NONE = -3;
function markAt(pattern: FurDef['pattern'], part: Part, [px, y, z]: V): Mark {
  const x = Math.abs(px), m: Mark = { a: NONE, b: NONE, phase: 0, band: 0 }, far = (cx: number, cy: number, cz: number) => Math.hypot(x - cx, y - cy, z - cz);
  const head = part === 'head' || part === 'muzzle', body = part === 'trunk', limb = part === 'arm' || part === 'leg' || part === 'paw', tail = part === 'tail';
  const muzzle = (0.038 - far(0.012, 0.312, 0.302)) / 0.007, belly = body ? (0.17 - y + (z > 0.1 ? 0.05 : 0)) / 0.009 : NONE, bib = body && z > 0.06 ? (0.062 - Math.hypot(x, (y - 0.215) * 0.7, (z - 0.175) * 1.1)) / 0.009 : NONE;
  const sock = (h: number) => (limb ? (h - y) / 0.006 : NONE), tip = (from: number) => (tail ? (-z - from) / 0.01 : NONE), wob = noise(px * 28 + 9, y * 28, z * 28) - 0.5;
  switch (pattern) {
    case 'plain': m.a = Math.max(muzzle, bib * 0.6 - 0.4, belly * 0.6) * 0.7; m.b = body || head ? (y - (head ? 0.4 : 0.262)) / 0.03 - 0.6 : NONE; break;
    case 'tabby': {
      m.b = Math.max(muzzle, belly, bib, sock(0.03), far(0.0375, 0.352, 0.3) < 0.034 ? (0.034 - far(0.036, 0.35, 0.3)) / 0.006 - 1 : NONE);
      if (body) { m.phase = (z + (y - 0.2) * 0.3) * TAU / 0.054 + wob * 1.6; m.band = clamp((y - 0.168) / 0.03) * clamp((0.17 - z) / 0.03); m.a = y > 0.25 && z < 0.12 ? (0.013 - x) / 0.005 : NONE; }
      if (head) {
        // The letter on every tabby's forehead, then lines back from the eyes.
        const top = clamp((y - 0.388) / 0.014) * clamp((z - 0.13) / 0.03), side = clamp((x - 0.066) / 0.014) * clamp((0.385 - y) / 0.02);
        if (top >= side) { m.phase = x * TAU / 0.027 + Math.PI / 2; m.band = top; } else { m.phase = (y + (z - 0.25) * 0.35) * TAU / 0.034; m.band = side; }
      }
      if (limb) { m.phase = y * TAU / 0.038 + wob; m.band = clamp((y - 0.045) / 0.02) * clamp((0.2 - y) / 0.03) * 0.95; }
      if (tail) { m.phase = z * TAU / 0.056; m.band = clamp((-z - 0.2) / 0.03); m.a = tip(0.455); }
      break;
    }
    case 'bicolour': {
      const blaze = head && z > 0.2 ? (0.007 + clamp((0.4 - y) / 0.08) * 0.02 - x) / 0.004 : NONE;
      m.a = Math.max(muzzle + 0.8, blaze, belly - 0.4, bib + 0.6, sock(part === 'leg' || (part === 'paw' && z < 0) ? 0.078 : 0.055) + wob * 1.5, tip(0.47)); break;
    }
    case 'tortie': {
      const n = noise(px * 17 + 3.1, y * 17 + 1.7, z * 15 + 8.2) * 0.7 + noise(px * 41, y * 41 + 5, z * 41) * 0.3, c = noise(px * 23 + 31, y * 23 + 7, z * 21 + 2);
      // One half of the face is always the other colour.
      m.a = (n - 0.5) * 34 + (head && z > 0.17 ? (px > 0 ? 2.4 : -1.6) * clamp((z - 0.17) / 0.03) : 0); m.b = Math.max((c - 0.7) * 34, muzzle - 0.6, px * z > 0 ? sock(0.034) : NONE); break;
    }
    case 'points': {
      m.a = head ? (0.062 - far(0.0, 0.33, 0.304)) / 0.018 : limb ? (0.085 - y) / 0.028 : tail ? (-z - 0.225) / 0.035 : NONE;
      m.b = body ? (y - 0.235) / 0.035 : NONE; break;
    }
    case 'socks': m.a = Math.max(sock(part === 'leg' || (part === 'paw' && z < 0) ? 0.08 : 0.058) + wob * 1.5, tip(0.44)); m.b = Math.max(muzzle, bib - 0.2); break;
  }
  return m;
}

/* ---------- Colours on skin ---------- */
const lin = (hex: string) => new Color(hexOf(hex));
const quad = (a: Float32Array, i: number, x: number, y: number, z: number, w: number) => { a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z; a[i * 4 + 3] = w; };
const trio = (a: Float32Array, i: number, c: Color, k = 1) => { a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; };
const BOUNDS = new Sphere(new Vector3(0, 0.2, 0), 0.72);
const shared = new Map<number, BufferAttribute[]>();

function dressed(skin: Skin, key: number): { g: BufferGeometry; n: number; c: Float32Array[]; mark: Float32Array; band: Float32Array } {
  const g = new BufferGeometry(), n = skin.part.length, c = [0, 1, 2].map(() => new Float32Array(n * 3)), mark = new Float32Array(n * 4), band = new Float32Array(n * 2);
  let a = shared.get(key);
  if (!a) shared.set(key, a = [new BufferAttribute(skin.position, 3), new BufferAttribute(skin.normal, 3), new BufferAttribute(skin.bone, 4), new BufferAttribute(skin.weight, 4), new BufferAttribute(new Uint16Array(skin.index), 1)]);
  g.setAttribute('position', a[0]); g.setAttribute('normal', a[1]); g.setAttribute('skinIndex', a[2]); g.setAttribute('skinWeight', a[3]); g.setIndex(a[4]);
  g.setAttribute('color', new BufferAttribute(c[0], 3)); g.setAttribute('tintA', new BufferAttribute(c[1], 3)); g.setAttribute('tintB', new BufferAttribute(c[2], 3)); g.setAttribute('mark', new BufferAttribute(mark, 4)); g.setAttribute('band', new BufferAttribute(band, 2));
  g.boundingSphere = BOUNDS;
  return { g, n, c, mark, band };
}
const coatsMade = new Map<string, BufferGeometry>();
export function coatGeometry(coat: string, level: 0 | 1): BufferGeometry {
  const key = `${coat}:${level}`, had = coatsMade.get(key);
  if (had) return had;
  const def = furOf(coat), skin = catSkin(level), { g, n, c, mark, band } = dressed(skin, level), [c0, c1, c2] = def.look.c.map(lin), pink = lin('#eaa9a6'), black = lin('#120f12'), iris = lin(def.eyes), nose = lin(def.nose), white = new Color(1, 1, 1);
  const dark = c0.getHSL({ h: 0, s: 0, l: 0 }).l < 0.2, inEar = pink.clone().lerp(c0, dark ? 0.5 : 0.15), line = c0.clone().multiplyScalar(0.3).lerp(black, 0.5), tmp = new Color();
  for (let i = 0; i < n; i++) {
    const p: V = [skin.position[i * 3], skin.position[i * 3 + 1], skin.position[i * 3 + 2]], ny = skin.normal[i * 3 + 1], part = skin.part[i], s = Math.sign(p[0]) || 1;
    let cs = [c0, c1, c2], m = { a: NONE, b: NONE, phase: 0, band: 0 }, gloss = 0, shade = 1;
    if (part === 'eye') {
      const f = (Math.sin(EYE.out) * s * skin.normal[i * 3] + Math.cos(EYE.out) * skin.normal[i * 3 + 2]), a = Math.acos(clamp(f, -1, 1));
      cs = [tmp.copy(iris).lerp(white, clamp(-ny * 0.5 + 0.02, 0, 0.3)).clone(), black, black]; m.a = (a - 0.95) / 0.05; gloss = 1;
    } else if (part === 'pupil') { cs = [black, black, black]; gloss = 1; } else if (part === 'glint') { cs = [white, white, white]; gloss = 0.5; }
    else if (part === 'earIn') { cs = [inEar, c1, c2]; shade = 0.72 + 0.28 * clamp((p[1] - 0.39) / 0.05); } else if (part === 'nose') { cs = [nose, nose, nose]; gloss = 0.35; }
    else if (part === 'mouth') cs = [line, line, line]; else if (part === 'whisker') cs = [lin(dark ? '#d8d6d4' : '#fbfaf6'), white, white];
    else if (part === 'lid') { m = markAt(def.pattern, 'head', [s * 0.04, 0.38, 0.29]); m.band = 0; shade = 0.94; }
    else if (part === 'earOut') { m = def.pattern === 'points' ? { a: 3, b: NONE, phase: 0, band: 0 } : def.pattern === 'tortie' ? { a: s > 0 ? 3 : NONE, b: NONE, phase: 0, band: 0 } : def.pattern === 'tabby' ? { a: (p[1] - 0.445) / 0.012, b: NONE, phase: 0, band: 0 } : m; }
    else { m = markAt(def.pattern, part, p); shade = 1 - 0.2 * Math.max(0, -ny) * clamp((0.3 - p[1]) / 0.1); }
    cs.forEach((q, k) => trio(c[k], i, q, shade));
    quad(mark, i, m.a, m.b, gloss, part === 'trunk' || part === 'head' || part === 'tail' || part === 'arm' || part === 'leg' ? 1 : 0); band[i * 2] = m.phase; band[i * 2 + 1] = m.band;
  }
  coatsMade.set(key, g);
  return g;
}
const collars = new Map<string, BufferGeometry>();
export function collarGeometry(look: Look): BufferGeometry {
  const key = look.c.join(), had = collars.get(key);
  if (had) return had;
  const skin = collarSkin(), { g, n, c, mark } = dressed(skin, 9), cols = [lin(look.c[0]), lin(look.c[1])];
  for (let i = 0; i < n; i++) { for (const k of [0, 1, 2]) trio(c[k], i, cols[skin.slot[i]]); quad(mark, i, NONE, NONE, skin.slot[i] ? 0.75 : 0.3, 0); }
  collars.set(key, g);
  if (collars.size > 24) { const [old, q] = collars.entries().next().value!; collars.delete(old); q.dispose(); }
  return g;
}

let fur: MeshStandardMaterial | null = null;
export function furMaterial(): MeshStandardMaterial {
  if (fur) return fur;
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.7, name: 'cat-fur' });
  m.customProgramCacheKey = () => 'cat-fur';
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tintA; attribute vec3 tintB; attribute vec4 mark; attribute vec2 band; varying vec3 vTintA; varying vec3 vTintB; varying vec4 vMark; varying vec2 vBand; varying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTintA = tintA; vTintB = tintB; vMark = mark; vBand = band; vRest = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vTintA; varying vec3 vTintB; varying vec4 vMark; varying vec2 vBand; varying vec3 vRest;
      float catHash( vec3 p ) { p = fract( p * 0.3183 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
      float catNoise( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( mix( catHash( i ), catHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( catHash( i + vec3( 0, 1, 0 ) ), catHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( catHash( i + vec3( 0, 0, 1 ) ), catHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( catHash( i + vec3( 0, 1, 1 ) ), catHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { // Hairs cross every edge a little. They fade out before they could shimmer in the distance.
        float close = vMark.w * clamp( 1.0 - length( fwidth( vRest ) ) * 260.0, 0.0, 1.0 ), hair = catNoise( vRest * vec3( 620.0, 260.0, 260.0 ) ) - 0.5;
        float ragged = hair * 1.5 * close, bands = vBand.y > 0.01 ? ( sin( vBand.x + hair * close ) + 1.55 * vBand.y - 1.75 ) * 2.6 * vBand.y - ( 1.0 - vBand.y ) * 2.0 : -3.0;
        diffuseColor.rgb = mix( diffuseColor.rgb, vTintA, smoothstep( -1.0, 1.0, max( vMark.x, bands ) + ragged ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, vTintB, smoothstep( -1.0, 1.0, vMark.y + ragged ) );
        diffuseColor.rgb *= 1.0 + hair * 0.2 * close; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.12, vMark.z );')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float rim = pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 2.6 ) * ( 1.0 - step( 0.01, vMark.z ) ); diffuseColor.rgb = mix( diffuseColor.rgb, min( diffuseColor.rgb * 1.45 + 0.05, vec3( 1.0 ) ), rim * 0.75 ); }`);
  };
  return (fur = m);
}
