import { Color, DataTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PerspectiveCamera, Plane, PlaneGeometry, RepeatWrapping, RGBAFormat, ShaderMaterial, UniformsLib, UniformsUtils, Vector3, Vector4, WebGLRenderTarget, type Scene, type WebGLRenderer } from 'three';
import { rng } from '@/core/util';
import type { Quality } from './contracts';
import type { Daylight } from './daylight';
import { EYE_ONLY, MIRROR_ONLY } from './layers';
import { SEA_RADIUS, SKY_GLSL, skyUniforms } from './sky';

/** Most hulls the water shades and mirrors one by one: the nearest ones, when there are more. */
export const MAX_HULLS = 8;
const MAX_WALKS = 5;
/** Above this the water has no mirror. */
const MAP_HEIGHT = 85;

/**
 * One tile of water: slopes in red and green, height in blue, and thin wandering lines of light in
 * alpha. Built from waves with whole-number frequencies, so it repeats without a seam.
 */
function rippleTile(size = 256): DataTexture {
  const r = rng(71), waves: { kx: number; ky: number; a: number; p: number }[] = [];
  for (let i = 0; i < 46; i++) {
    const k = 3 + 26 * r() ** 1.5, bend = (r() + r() - 1) * 1.05;   // mostly travelling along z, so crests lie across the view
    const kx = Math.round(Math.sin(bend) * k), ky = Math.round(Math.cos(bend) * k) || 1;
    waves.push({ kx, ky, a: 1 / Math.hypot(kx, ky) ** 1.15, p: Math.floor(r() * size) });
  }
  const wave = Float32Array.from({ length: size }, (_, i) => Math.sin(i / size * Math.PI * 2)), h = new Float32Array(size * size), lines = new Float32Array(size * size);
  // Lines of light: where two slow warped fields agree.
  const slow = (salt: number) => { const q = rng(salt); return Array.from({ length: 9 }, () => ({ kx: Math.round((q() - 0.5) * 14), ky: Math.round((q() - 0.5) * 8), p: Math.floor(q() * size) })); };
  const A = slow(5), B = slow(9);
  const sum = (list: { kx: number; ky: number; p: number }[], x: number, y: number) => { let s = 0; for (const w of list) s += wave[((w.kx * x + w.ky * y + w.p) % size + size) % size]; return s; };
  let top = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let s = 0;
    for (const w of waves) { const v = wave[((w.kx * x + w.ky * y + w.p) % size + size) % size]; s += w.a * (1 - 1.7 * Math.abs(v) ** 1.3 * (v > 0 ? 0.55 : 1) + v * 0.45); }
    const i = y * size + x; h[i] = s; top = Math.max(top, Math.abs(s));
    lines[i] = Math.max(0, 1 - Math.abs(sum(A, x, y) - sum(B, x, y)) / 0.75);
  }
  let mean = 0; for (const v of h) mean += v / h.length;
  let spread = 0; for (const v of h) spread += (v - mean) ** 2 / h.length;
  const px = new Uint8Array(size * size * 4), sd = Math.sqrt(spread), byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)] / sd;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    px.set([byte(0.5 + (at(x + 1, y) - at(x - 1, y)) * 0.42), byte(0.5 + (at(x, y + 1) - at(x, y - 1)) * 0.42), byte(0.5 + (h[i] - mean) / sd * 0.17), byte(lines[i] ** 2)], i * 4);
  }
  const t = new DataTexture(px, size, size, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

const VERTEX = /* glsl */`
#include <common>
#include <shadowmap_pars_vertex>
uniform mat4 uMirror; varying vec3 vWorld; varying vec4 vMirror;
void main() {
  vec3 objectNormal = vec3(0.0, 1.0, 0.0), transformedNormal = normalize(normalMatrix * objectNormal), transformed = position;
  vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);
  vWorld = worldPosition.xyz; vMirror = uMirror * worldPosition;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
  #include <shadowmap_vertex>
}`;

const FRAGMENT = /* glsl */`
#include <common>
#include <packing>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${SKY_GLSL}
uniform sampler2D uRipple, uMirrorMap; uniform vec3 uDeep, uShallow, uLamp, uShore; uniform float uTime, uSunPower, uRain, uWind, uRainTime;
uniform vec4 uHulls[${MAX_HULLS}]; uniform vec4 uHullTint[${MAX_HULLS}]; uniform vec4 uWalks[${MAX_WALKS}];
varying vec3 vWorld; varying vec4 vMirror;

float boxDistance(vec2 p, vec4 r) { vec2 d = abs(p - r.xy) - r.zw; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }

float hash(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/** Rings where drops land: which way the water tips (xy), and how bright the rim is. One ring at a time in each square. */
vec3 rings(vec2 p, float size, float salt) {
  vec2 cell = floor(p / size), at = p / size - cell; float life = uRainTime * 1.5 + hash(cell + salt) * 7.0, n = floor(life), age = fract(life);
  if (hash(cell * 1.7 + n + salt) > 0.35 + 0.65 * uRain) return vec3(0.0);
  vec2 off = at - (0.32 + 0.36 * vec2(hash(cell + n * 3.1 + salt), hash(cell.yx + n * 1.3 + salt))); float r = length(off), band = (r - age * 0.31) * 26.0;
  float k = exp(-band * band * 0.5) * (1.0 - age) * smoothstep(0.0, 0.1, age);
  return vec3(off / max(r, 0.01) * k, k);
}

void main() {
  vec3 toEye = cameraPosition - vWorld; float dist = length(toEye); vec3 V = toEye / dist; vec2 p = vWorld.xz;

  // Three sizes of ripple drifting at their own pace. Close to, the water is nearly smooth; further
  // off the small ripples gather into fine strokes.
  vec2 drift = vec2(0.012, 0.03) * uTime;
  vec4 a = texture2D(uRipple, p * vec2(0.1, 0.17) + drift);
  vec4 b = texture2D(uRipple, p * vec2(0.24, 0.4) - drift.yx * vec2(1.3, -1.1));
  vec4 broad = texture2D(uRipple, p * vec2(0.021, 0.034) + drift * 0.25);
  float far = smoothstep(14.0, 60.0, dist);
  vec2 slope = (a.rg - 0.5) * mix(0.42, 1.0, far) + (b.rg - 0.5) * mix(0.12, 0.7, far) + (broad.rg - 0.5) * 0.55;
  slope *= 1.0 + 0.85 * uWind;
  vec3 rain = vec3(0.0);
  if (uRain > 0.01 && dist < 75.0) { rain = (rings(p, 0.62, 1.0) + rings(p + 0.31, 0.47, 5.0)) * uRain * smoothstep(75.0, 25.0, dist); slope += rain.xy * 0.5; }
  float height = (a.b - 0.5) * 0.9 + (b.b - 0.5) * 0.4 + (broad.b - 0.5) * 0.7;
  float calm = 0.9 + 0.7 * (broad.b - 0.5);
  vec3 N = normalize(vec3(-slope.x * 0.62 * calm, 1.0, -slope.y * 0.62 * calm));

  float hull = 1e3, side = 1e3;
  for (int i = 0; i < ${MAX_HULLS}; i++) hull = min(hull, boxDistance(p, uHulls[i]));
  for (int i = 0; i < ${MAX_WALKS}; i++) side = min(side, boxDistance(p, uWalks[i]));

  float facing = max(dot(N, V), 0.0), flatFacing = max(V.y, 0.02);
  float fresnel = 0.012 + 0.988 * pow(1.0 - facing, 5.0);
  float shade = getShadowMask();

  // The body of the water: deep teal, bluer with distance, lighter where a ripple lifts.
  float lift = clamp(0.5 + height * 0.8, 0.0, 1.0), bay = exp(-max(min(hull, side + 1.0), 0.0) * 0.16);
  vec3 body = mix(uDeep, uShallow, clamp(0.55 * (1.0 - far) + 0.5 * bay + (lift - 0.5) * 0.5, 0.0, 1.0));
  // Seen from high up, as on the harbour map, you look into it rather than across it: clear and bright round the jetties.
  float above = smoothstep(0.66, 0.84, V.y);
  body = mix(body, uShallow * mix(vec3(0.95, 1.22, 1.12), vec3(1.0), uNight) * (0.92 + 0.3 * (lift - 0.5)), above * (0.3 + 0.62 * exp(-max(side - 3.0, 0.0) * 0.055)));
  body *= mix(0.6, 1.0, shade);
  body *= 1.0 - 0.3 * exp(-max(hull, 0.0) * 2.2) - 0.25 * exp(-max(side, 0.0) * 1.1);

  // Mirror. Ripples stretch what they reflect along the line of sight, hence the wobbling columns.
  vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.015; R = normalize(R);
  vec3 sky = skyColour(R);
  // Ripples facing us low over the sea mirror the wooded shore, not the bright edge of the sky.
  sky = mix(uShore, sky, 0.25 + 0.75 * smoothstep(0.04, 0.5, R.y));
  // After dark the sea keeps the sky to itself, so lit windows and lanterns lie on nearly black water.
  sky *= mix(1.0, 0.17, smoothstep(0.5, 0.9, uNight));
  vec3 mirror = sky; float seen = 0.0;
#if MIRROR == 2
  vec2 uv = vMirror.xy / vMirror.w, push = vec2(slope.x * 0.03, slope.y * 0.1) * clamp(26.0 / dist, 0.3, 1.5) * mix(1.6, 0.8, flatFacing);
  vec4 m = texture2D(uMirrorMap, uv + push) * 0.65 + texture2D(uMirrorMap, uv + push * 1.35) * 0.35;
  // Now and then a ripple tips far enough to show the sky instead, breaking pictures into bands.
  m *= 1.0 - 0.75 * smoothstep(0.52, 0.72, 0.5 + slope.y * 0.75 + height * 0.2) * smoothstep(0.75, 0.35, flatFacing);
  m.a *= step(cameraPosition.y, ${MAP_HEIGHT.toFixed(1)});
  m *= 1.0 - 0.45 * uRain;
  seen = m.a; mirror = mix(sky, m.rgb / max(m.a, 0.02), m.a);
#elif MIRROR == 1
  // No second drawing of the scene: bounce the ray off a coloured box where each house stands.
  vec3 Q = normalize(vec3(R.x + slope.x * 0.3, R.y, R.z)), inv = 1.0 / (Q + vec3(1e-5)); float best = 1e3;
  for (int i = 0; i < ${MAX_HULLS}; i++) {
    vec4 h = uHulls[i]; float tall = uHullTint[i].a;
    vec3 t0 = (vec3(h.x - h.z, 0.0, h.y - h.w) - vWorld) * inv, t1 = (vec3(h.x + h.z, tall, h.y + h.w) - vWorld) * inv;
    vec3 lo = min(t0, t1), hi = max(t0, t1); float inT = max(max(lo.x, lo.y), lo.z), outT = min(min(hi.x, hi.y), hi.z);
    if (outT > max(inT, 0.0) && inT < best) {
      best = max(inT, 0.0); float y = best * Q.y; vec3 at = vWorld + Q * best;
      vec3 wall = y < 0.62 ? vec3(0.012, 0.03, 0.07) : uHullTint[i].rgb * (0.35 + 0.65 * uSunPower);
      float pane = step(0.55, fract((at.x + at.z) * 0.34)) * step(1.5, y) * step(fract(y * 0.36), 0.62);
      mirror = mix(wall, uLamp, pane * uNight); seen = 0.6;
    }
  }
#endif
  // Pictures of water show more mirror than physics allows; so does this.
  float polish = clamp(fresnel * 1.2 + seen * (0.085 + 0.42 * pow(1.0 - flatFacing, 2.0)), 0.0, 0.62 + 0.25 * seen);
  polish = mix(polish, min(1.0, polish * 1.5 + 0.05), uNight);
  vec3 colour = mix(body, mirror, polish);
  // Sky caught on the backs of distant ripples draws the fine pale strokes.
  colour += sky * smoothstep(0.55, 1.15, 0.5 + slope.y * 0.9 + height * 0.3) * far * 0.22 * pow(1.0 - flatFacing, 1.5) * mix(1.0, 0.4, uNight) * mix(0.5, 1.0, shade);
#if MIRROR == 1
  // Wandering threads of light beside hulls stand in for the reflections of rails and posts.
  vec2 warp = slope * 0.05;
  float thread = texture2D(uRipple, p * vec2(0.3, 0.12) + warp + vec2(uTime * 0.006, uTime * 0.011)).a * texture2D(uRipple, p * vec2(0.17, 0.09) - warp + vec2(0.31, -uTime * 0.008)).b * 2.0;
  colour += mix(uSunCol * 0.14, uLamp * 0.04, uNight) * thread * thread * exp(-max(hull - 0.3, 0.0) * 0.45) * smoothstep(0.0, 0.7, hull) * mix(0.25, 1.0, shade);
#endif
  // A thin bright line where water meets a hull.
  colour += sky * (1.0 - smoothstep(0.02, 0.09, abs(hull - 0.03 - height * 0.05))) * 0.08;

  colour += sky * rain.z * 0.16;
  // In a blow the crests break, a little, away from the shelter of the hulls.
  if (uWind > 0.3) {
    float crest = texture2D(uRipple, p * vec2(0.07, 0.15) + drift * 1.6).b * 0.6 + a.b * 0.4, torn = texture2D(uRipple, p * vec2(0.9, 1.4) - drift * 2.0).b;
    colour = mix(colour, uHorizon * 0.95, smoothstep(0.66, 0.80, crest + (torn - 0.5) * 0.22) * smoothstep(0.3, 1.0, uWind) * smoothstep(0.6, 4.0, min(hull, side)) * 0.5);
  }

  // Sun or moon on the ripples.
  vec3 H = normalize(uSunDir + V);
  colour += uSunCol * uSunPower * shade * pow(max(dot(N, H), 0.0), 420.0) * mix(1.1, 3.0, uNight);

  // Haze joins the sea to the foot of the hills.
  colour = mix(colour, mix(uShore, uHorizon, 0.35), smoothstep(110.0, 640.0, dist) * 0.8 * (1.0 - above));
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export interface Hull { x0: number; z0: number; x1: number; z1: number; tint: Color; tall: number }

export class Water {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  private target: WebGLRenderTarget | null = null; private eye = new PerspectiveCamera(); private scale = 0.5;

  constructor(walks: { x0: number; z0: number; x1: number; z1: number }[]) {
    const uniforms = {
      ...UniformsUtils.clone(UniformsLib.lights), ...skyUniforms, uRipple: { value: rippleTile() }, uMirrorMap: { value: null }, uMirror: { value: new Matrix4() },
      uDeep: { value: new Color() }, uShallow: { value: new Color() }, uShore: { value: new Color() }, uLamp: { value: new Color('#ffce8a').multiplyScalar(2.2) }, uTime: { value: 0 }, uRainTime: { value: 0 }, uRain: { value: 0 }, uWind: { value: 0 }, uSunPower: { value: 1 },
      uHulls: { value: Array.from({ length: MAX_HULLS }, () => new Vector4(0, 1e5, 1, 1)) }, uHullTint: { value: Array.from({ length: MAX_HULLS }, () => new Vector4()) },
      uWalks: { value: Array.from({ length: MAX_WALKS }, (_, i) => { const w = walks[i]; return w ? new Vector4((w.x0 + w.x1) / 2, (w.z0 + w.z1) / 2, (w.x1 - w.x0) / 2, (w.z1 - w.z0) / 2) : new Vector4(0, 1e5, 1, 1); }) },
    };
    const material = new ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, lights: true, defines: { MIRROR: 0 } });
    this.mesh = new Mesh(new PlaneGeometry(SEA_RADIUS * 2, SEA_RADIUS * 2).rotateX(-Math.PI / 2), material);
    this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.userData.pick = { kind: 'water' };
    this.mesh.layers.set(EYE_ONLY); this.eye.layers.enable(MIRROR_ONLY);
  }

  setQuality(q: Quality): void {
    const mode = q === 'low' ? 1 : 2, m = this.mesh.material;
    if (m.defines.MIRROR !== mode) { m.defines.MIRROR = mode; m.needsUpdate = true; }
    this.scale = q === 'high' ? 0.5 : 0.3;
    if (mode === 1) { this.target?.dispose(); this.target = null; }
  }
  private hulls: Hull[] = []; private shown = '';
  setHulls(hulls: Hull[]): void { this.hulls = hulls; this.shown = ''; }
  /** Keep the uniforms to the hulls nearest to where the camera looks. */
  private pickHulls(camera: PerspectiveCamera): void {
    const e = camera.matrixWorld.elements, t = Math.min(90, e[13] / Math.max(0.12, e[9])), x = e[12] - e[8] * t, z = e[14] - e[10] * t, key = `${Math.round(x / 6)},${Math.round(z / 6)}`;
    if (key === this.shown) return;
    this.shown = key;
    const far = (h: Hull) => Math.hypot((h.x0 + h.x1) / 2 - x, (h.z0 + h.z1) / 2 - z), list = this.hulls.length > MAX_HULLS ? [...this.hulls].sort((a, b) => far(a) - far(b)) : this.hulls;
    const u = this.mesh.material.uniforms;
    for (let i = 0; i < MAX_HULLS; i++) {
      const h = list[i];
      if (h) { u.uHulls.value[i].set((h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2, (h.x1 - h.x0) / 2, (h.z1 - h.z0) / 2); u.uHullTint.value[i].set(h.tint.r, h.tint.g, h.tint.b, h.tall); }
      else { u.uHulls.value[i].set(0, 1e5, 1, 1); u.uHullTint.value[i].set(0, 0, 0, 0); }
    }
  }
  set(d: Daylight): void { const u = this.mesh.material.uniforms; u.uDeep.value.copy(d.deep); u.uShallow.value.copy(d.shallow); u.uShore.value.copy(d.hillNear).lerp(d.hillFar, 0.5); u.uSunPower.value = Math.min(1, d.sunPower / 4); }
  weather(rain: number, wind: number): void { const u = this.mesh.material.uniforms; u.uRain.value = rain; u.uWind.value = wind; }
  advance(dt: number): void { const u = this.mesh.material.uniforms; u.uTime.value = (u.uTime.value + dt * (1 + 1.1 * u.uWind.value)) % 3600; u.uRainTime.value = (u.uRainTime.value + dt) % 600; }

  /** Draw the scene upside down into a small picture. The first picture taken in a frame also redraws the shadows, if they are due. */
  reflect(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, width: number, height: number): void {
    this.pickHulls(camera);
    if (this.mesh.material.defines.MIRROR !== 2) return;
    // From map height the water shows its own colour, so there is nothing to draw twice.
    if (camera.position.y > MAP_HEIGHT) return;
    const w = Math.max(16, Math.round(width * this.scale)), h = Math.max(16, Math.round(height * this.scale));
    if (!this.target) { this.target = new WebGLRenderTarget(w, h, { type: HalfFloatType, samples: this.scale === 0.5 ? 4 : 0 }); this.mesh.material.uniforms.uMirrorMap.value = this.target.texture; }
    else if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    const eye = this.eye;
    // Mirror the camera in the plane y = 0. Flipping the picture's x as well keeps triangles facing the right way.
    eye.matrixAutoUpdate = false; eye.matrixWorldAutoUpdate = false;
    eye.matrixWorld.copy(FLIP).multiply(camera.matrixWorld).multiply(FLIP_X); eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    eye.projectionMatrix.copy(camera.projectionMatrix);
    // The lens may be shifted sideways by the panels; mirror that too.
    eye.projectionMatrix.elements[8] *= -1;
    this.mesh.material.uniforms.uMirror.value.copy(HALF).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    clipBelow(eye, 0.02);
    const alpha = renderer.getClearAlpha(); renderer.getClearColor(kept); renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(this.target); renderer.clear(); renderer.render(scene, eye);
    renderer.setRenderTarget(null); renderer.setClearColor(kept, alpha);
  }
  dispose(): void { this.target?.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
const kept = new Color(), FLIP = new Matrix4().makeScale(1, -1, 1), FLIP_X = new Matrix4().makeScale(-1, 1, 1);
const HALF = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const plane = new Plane(), clip = new Vector4(), q = new Vector4();
/** Tilt the near plane onto the water so hulls below the surface are not reflected (Lengyel's trick). */
function clipBelow(cam: PerspectiveCamera, y: number): void {
  plane.setFromNormalAndCoplanarPoint(new Vector3(0, 1, 0), new Vector3(0, y, 0)).applyMatrix4(cam.matrixWorldInverse);
  clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
  const e = cam.projectionMatrix.elements;
  q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
  clip.multiplyScalar(2 / clip.dot(q));
  e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}
