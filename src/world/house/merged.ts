import { Color, DataArrayTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector4, type Material } from 'three';
import type { ArtService, Surface } from '@/art/contracts';
import { nightUniform } from '@/art/materials';
import { PANE, PLAIN } from './finishes';
import { outdoorMaterial, PANE_COLOUR } from './materials';

/**
 * One material for the whole outside of a house, and for everything else that stands about the
 * harbour. Each corner says which surface it is made of, and the textures sit in the layers of one
 * array, so a closed house is a single draw instead of twenty.
 */
const SIZE = 512, MAX = 20;
/** What the first few numbers of the `layer` attribute mean. Textures start at `FIRST`. */
export const LAYER = { plain: 0, pane: 1, glow: 2 } as const;
const FIRST = 3;

/** Arrays the graphics card has. Until then the whole thing goes over at once, and naming layers would leave the rest blank. */
const sent = new Set<DataArrayTexture>();
const array = (srgb: boolean) => {
  const t = new DataArrayTexture(new Uint8Array(SIZE * SIZE * 4 * MAX), SIZE, SIZE, MAX);
  t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.onUpdate = () => { sent.add(t); };
  return t;
};
let tint: DataArrayTexture | null = null, relief: DataArrayTexture | null = null;
/** Per texture: repeats per metre in u and v, how rough, how metal. Then how much it brightens its colour. */
const facts = Array.from({ length: MAX }, () => new Vector4(1, 1, 0.7, 0)), gains = new Array<number>(MAX).fill(1);
const known = new Map<string, number>();
type Pixels = { width: number; data: Uint8Array };

/** The layer for a mesh key such as `h:side-board` or `a:wood|`. Anything without a texture is plain. */
export function layerFor(key: string, art: ArtService): number {
  if (key === `h:${PLAIN}`) return LAYER.plain;
  if (key === `h:${PANE}`) return LAYER.pane;
  if (key.startsWith('a:glow')) return LAYER.glow;
  const hit = known.get(key);
  if (hit !== undefined) return hit;
  const m = (key.startsWith('a:') ? art.material(key.slice(2).split('|')[0] as Surface) : outdoorMaterial(key, art)) as MeshStandardMaterial;
  const at = [...known.values()].filter((v) => v >= FIRST).length;
  if (!m.map || !m.normalMap || !m.roughnessMap || at >= MAX) { if (at >= MAX) console.warn(`No room left to draw ${key} with its texture. Raise MAX in merged.ts.`); known.set(key, LAYER.plain); return LAYER.plain; }
  tint ??= array(true); relief ??= array(false);
  const [map, nrm, rgh] = [m.map, m.normalMap, m.roughnessMap].map((t) => t.image as unknown as Pixels), house = key.startsWith('h:');
  const a = tint.image.data as Uint8Array, b = relief.image.data as Uint8Array, base = at * SIZE * SIZE * 4;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const k = base + (y * SIZE + x) * 4, from = (p: Pixels) => (Math.floor((y * p.width) / SIZE) * p.width + Math.floor((x * p.width) / SIZE)) * 4;
    const p = from(map), q = from(nrm), r = from(rgh);
    a[k] = map.data[p]; a[k + 1] = map.data[p + 1]; a[k + 2] = map.data[p + 2];
    // House finishes keep ink in the alpha; art surfaces keep the opposite, where there is no grout.
    a[k + 3] = house ? map.data[p + 3] : 255 - map.data[p + 3];
    b[k] = nrm.data[q]; b[k + 1] = nrm.data[q + 1]; b[k + 2] = rgh.data[r + 1]; b[k + 3] = 255;
  }
  facts[at].set(m.map.repeat.x, m.map.repeat.y, m.roughness, m.metalness); gains[at] = m.color.r;
  for (const t of [tint, relief]) { if (sent.has(t)) t.addLayerUpdate(at); t.needsUpdate = true; }
  known.set(key, FIRST + at);
  return FIRST + at;
}

let made: Material | null = null;
export function mergedMaterial(): Material {
  if (made) return made;
  tint ??= array(true); relief ??= array(false);
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: DoubleSide, color: new Color(1, 1, 1) });
  m.name = 'house merged';
  m.customProgramCacheKey = () => 'house merged';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { mTint: { value: tint }, mRelief: { value: relief }, mFacts: { value: facts }, mGain: { value: gains }, houseNight: nightUniform });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 ink; attribute float layer; varying vec3 vInk; varying vec2 vPane; varying float vLayer;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvInk = ink; vPane = uv; vLayer = layer;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform highp sampler2DArray mTint; uniform highp sampler2DArray mRelief; uniform vec4 mFacts[${MAX}]; uniform float mGain[${MAX}]; uniform float houseNight;
        varying vec3 vInk; varying vec2 vPane; varying float vLayer;`)
      .replace('#include <color_fragment>', `
        int mLayer = int(vLayer + 0.5), mAt = max(mLayer - ${FIRST}, 0);
        bool mMapped = mLayer >= ${FIRST}, mPane = mLayer == ${LAYER.pane}, mGlow = mLayer == ${LAYER.glow};
        vec4 mFact = mFacts[mAt];
        vec2 mUv = vPane * mFact.xy;
        vec4 mT = texture(mTint, vec3(mUv, float(mAt))), mR = texture(mRelief, vec3(mUv, float(mAt)));
        vec3 paneLight = vec3(0.0);
        if (mMapped) diffuseColor.rgb = mT.rgb * mix(vColor.rgb, vInk, mT.a) * mGain[mAt];
        else if (mPane) { ${PANE_COLOUR.replace('vec3 paneLight =', 'paneLight =')}
          // Nobody in: the glass stays dark.
          if (vInk.y < 0.0) paneLight = mix(paneLight, paneDark, houseNight); }
        else diffuseColor.rgb *= vColor.rgb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mMapped ? mFact.z * mR.b : mPane ? 0.08 : mGlow ? 0.9 : vInk.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mMapped ? mFact.w : mPane || mGlow ? 0.0 : vInk.x;')
      .replace('#include <normal_fragment_maps>', `
        vec3 mQ0 = dFdx(-vViewPosition), mQ1 = dFdy(-vViewPosition); vec2 mS0 = dFdx(mUv), mS1 = dFdy(mUv);
        if (mMapped) {
          vec3 q1perp = cross(mQ1, normal), q0perp = cross(normal, mQ0);
          vec3 T = q1perp * mS0.x + q0perp * mS1.x, B = q1perp * mS0.y + q0perp * mS1.y;
          float det = max(dot(T, T), dot(B, B)), s = det == 0.0 ? 0.0 : inversesqrt(det);
          vec2 n2 = mR.xy * 2.0 - 1.0;
          normal = normalize(T * s * n2.x + B * s * n2.y + normal * sqrt(max(0.05, 1.0 - dot(n2, n2))));
        }`)
      .replace('#include <emissivemap_fragment>', 'if (mPane) totalEmissiveRadiance += paneLight; if (mGlow) totalEmissiveRadiance += vColor.rgb * mix(vec3(0.12), vec3(1.9, 1.45, 0.95), houseNight);');
  };
  return (made = m);
}
