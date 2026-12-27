import { DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshLambertMaterial, MeshStandardMaterial, RepeatWrapping, RGBAFormat, SRGBColorSpace, Vector2, type Material } from 'three';
import { rng } from '@/core/util';

/**
 * The surfaces only people have. Cloth comes from the art kit; skin, eyes and hair live here because
 * they need things furniture does not: light that glows through skin, calm eyes and strands.
 */
export type PeopleSurface = 'skin' | 'eyes' | 'hair' | 'curl' | 'plait';
const made = new Map<string, Material>();

export function peopleMaterial(s: PeopleSurface): Material {
  const hit = made.get(s); if (hit) return hit;
  const m = new MeshStandardMaterial({ vertexColors: true, name: `people-${s}` });
  if (s === 'skin') { m.roughness = 0.56; m.envMapIntensity = 0.75; glow(m, [0.22, 0.12, 0.08]); }
  if (s === 'eyes') { m.roughness = 0.22; m.envMapIntensity = 0.35; }
  if (s === 'hair') { m.roughness = 0.58; m.envMapIntensity = 0.4; m.normalMap = strands(); m.normalScale = new Vector2(0.34, 0.34); m.side = DoubleSide; glow(m, [0.15, 0.12, 0.1]); }
  if (s === 'curl') { m.roughness = 0.75; m.envMapIntensity = 0.45; m.normalMap = coils(); m.normalScale = new Vector2(1.1, 1.1); m.side = DoubleSide; glow(m, [0.18, 0.14, 0.12]); }
  if (s === 'plait') { const t = braiding(); m.roughness = 0.62; m.envMapIntensity = 0.4; m.normalMap = t.normal; m.map = t.shade; m.normalScale = new Vector2(1, 1); glow(m, [0.16, 0.13, 0.11]); }
  made.set(s, m);
  return m;
}
/** For the simple body, which is only ever small, reflected or a shadow. */
let far: Material | null = null;
export const farMaterial = (): Material => (far ??= new MeshLambertMaterial({ vertexColors: true, name: 'people-far' }));
/** Let light wrap past the edge of shadow, more red than blue, the way it does through skin. */
function glow(m: MeshStandardMaterial, w: [number, number, number]): void {
  m.customProgramCacheKey = () => `glow${w}`;
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      void RE_Direct_Soft( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
        RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
        float n = dot( geometryNormal, directLight.direction ); vec3 w = vec3( ${w.map((x) => x.toFixed(3)).join(', ')} );
        vec3 extra = max( ( vec3( n ) + w ) / ( 1.0 + w ), 0.0 ) - max( n, 0.0 );
        reflectedLight.directDiffuse += max( extra, 0.0 ) * directLight.color * BRDF_Lambert( material.diffuseColor );
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Soft`);
  };
}

/** Turn a height function on a tiling square into a normal map. */
function bumps(size: number, strength: number, h: (u: number, v: number) => number): DataTexture {
  const a = new Float32Array(size * size), d = new Uint8Array(size * size * 4), at = (x: number, y: number) => a[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) a[y * size + x] = h((x + 0.5) / size, (y + 0.5) / size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, l = 127.5 / Math.hypot(dx, dy, 1);
    d.set([127.5 - dx * l, 127.5 - dy * l, 127.5 + l, 255], (y * size + x) * 4);
  }
  const t = new DataTexture(d, size, size, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
/** Fine strands running along v. One repeat is 4 cm across and 30 cm along. */
function strands(): DataTexture {
  const r = rng(7), waves = Array.from({ length: 26 }, () => ({ f: 3 + Math.floor(r() * 30), p: r() * 6.28, b: Math.floor(r() * 3), a: 0.4 + r() * 0.6 }));
  const t = bumps(128, 1.5, (u, v) => waves.reduce((s, w) => s + (w.a / Math.sqrt(w.f)) * Math.sin(w.f * 6.2832 * u + w.p + w.b * Math.sin(6.2832 * v + w.p)), 0) * 0.45);
  t.repeat.set(1 / 0.04, 1 / 0.3); return t;
}
/** Tight coils: rings of all sizes laid over each other. One repeat is 5 cm. */
function coils(): DataTexture {
  const r = rng(11), rings = Array.from({ length: 130 }, () => ({ x: r(), y: r(), r: 0.035 + r() * 0.06, k: r() }));
  const wrap = (d: number) => Math.abs(d - Math.round(d));
  const t = bumps(128, 1.7, (u, v) => {
    let h = 0; for (const c of rings) { const d = Math.hypot(wrap(u - c.x), wrap(v - c.y)), e = Math.abs(d - c.r) / 0.02; if (e < 1) h = Math.max(h, (1 - e * e) * (0.5 + 0.5 * c.k)); if (d < c.r * 0.5) h = Math.max(h, 0.12); } return h;
  });
  t.repeat.set(1 / 0.052, 1 / 0.052); return t;
}
/** A fine braid seen from outside: strands slope in to a middle seam, half a step apart. One repeat is one braid across and two strands along. */
function braiding(): { normal: DataTexture; shade: DataTexture } {
  const N = 64, h = (u: number, v: number) => {
    const left = u < 0.5, x = left ? u * 2 : 2 - u * 2, k = (((v * 2 + (left ? 0 : 0.5) - x * 0.62) % 1) + 1) % 1, body = Math.sin(Math.PI * k) ** 0.6 * Math.sin(Math.PI * Math.min(1, 0.12 + x * 0.8)) ** 0.5; return body + 0.06 * Math.sin(k * 25);
  };
  const normal = bumps(N, 1.5, h), d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = 110 + 145 * Math.min(1, h((x + 0.5) / N, (y + 0.5) / N) * 1.15); d.set([s, s, s, 255], (y * N + x) * 4); }
  const shade = new DataTexture(d, N, N, RGBAFormat); shade.wrapS = shade.wrapT = RepeatWrapping; shade.magFilter = LinearFilter; shade.minFilter = LinearMipmapLinearFilter; shade.generateMipmaps = true; shade.anisotropy = 4; shade.colorSpace = SRGBColorSpace; shade.needsUpdate = true;
  return { normal, shade };
}
