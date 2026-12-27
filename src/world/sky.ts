import { BackSide, BufferAttribute, BufferGeometry, Color, Group, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3, type Texture, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import type { Daylight } from './daylight';
import { EYE_ONLY } from './layers';

/** Shared by the dome, the reflection map and the water, so all three agree about the sky. */
export const skyUniforms = {
  uZenith: { value: new Color() }, uHorizon: { value: new Color() }, uGlow: { value: new Color() },
  uSunDir: { value: new Vector3(0, 1, 0) }, uSunCol: { value: new Color() }, uNight: { value: 0 }, uCloud: { value: 0 },
};
export const SKY_GLSL = /* glsl */`
uniform vec3 uZenith, uHorizon, uGlow, uSunDir, uSunCol; uniform float uNight, uCloud;
vec3 skyColour(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uZenith, 1.0 - exp(-h * 3.4));
  // A band of warmth hugs the horizon on the sun's side.
  vec2 a = normalize(d.xz + 1e-4), b = normalize(uSunDir.xz + 1e-4);
  float side = 0.5 + 0.5 * dot(a, b);
  c = mix(c, uGlow, side * side * exp(-h * 5.0) * 0.55);
  return c + uGlow * pow(max(dot(d, uSunDir), 0.0), 24.0) * 0.22 * (1.0 - uNight * 0.6) * (1.0 - uCloud);
}`;
const HILL_RADIUS = 520;

/** Height of one row of hills at a bearing. Whole-number waves, so the ring closes. */
const RIDGES = [
  { r: HILL_RADIUS, lift: 26, seed: 1.7, waves: [[2, 15], [5, 13], [9, 4]], far: 1 },
  { r: HILL_RADIUS * 0.86, lift: 10, seed: 4.1, waves: [[3, 17], [4, 11], [11, 3]], far: 0.55 },
  { r: HILL_RADIUS * 0.72, lift: -3, seed: 0.4, waves: [[3, 13], [7, 8], [13, 2]], far: 0.12 },
];

export class Sky {
  readonly group = new Group();
  readonly dome: Mesh; readonly hills: Mesh; private hillUniforms = { uNear: { value: new Color() }, uFar: { value: new Color() }, uHaze: { value: new Color() }, uMist: { value: 0.32 } };
  private env: WebGLRenderTarget | null = null; private pmrem: PMREMGenerator; private envScene = new Scene();
  private bounce = new Color();

  constructor(renderer: WebGLRenderer) {
    this.pmrem = new PMREMGenerator(renderer);
    const vertexShader = 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }';
    this.dome = new Mesh(new SphereGeometry(900, 48, 24), new ShaderMaterial({
      side: BackSide, depthWrite: false, uniforms: skyUniforms, vertexShader,
      fragmentShader: `varying vec3 vDir; ${SKY_GLSL}
        float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(vec3(i, 1.0)), hash(vec3(i + vec2(1.0, 0.0), 1.0)), f.x), mix(hash(vec3(i + vec2(0.0, 1.0), 1.0)), hash(vec3(i + 1.0, 1.0)), f.x), f.y); }
        void main() {
          vec3 d = normalize(vDir), c = skyColour(d);
          // Heavy cloud, seen from underneath: bands that crowd together towards the hills.
          if (uCloud > 0.01) { vec2 q = d.xz / (max(d.y, 0.0) + 0.16) * vec2(1.1, 1.7); float n = soft(q) * 0.55 + soft(q * 2.1 + 5.0) * 0.3 + soft(q * 4.3 + 9.0) * 0.15; c *= mix(1.0, 0.72 + 0.56 * n, uCloud * smoothstep(-0.01, 0.12, d.y)); }
          float disc = dot(d, uSunDir);
          c += uSunCol * smoothstep(0.99955, 0.99975, disc) * mix(1.5, 4.0, uNight);
          // A few soft stars, one at most in each cell of the sky.
          vec3 q = d * 90.0, cell = floor(q); float s = hash(cell);
          if (s > 0.965) { float r = length(fract(q) - 0.5); c += vec3(0.9, 0.92, 1.0) * smoothstep(0.16, 0.0, r) * (s - 0.965) * 22.0 * smoothstep(0.8, 1.0, uNight) * (1.0 - uCloud) * smoothstep(0.04, 0.3, d.y); }
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.dome.renderOrder = -10; this.dome.frustumCulled = false;
    this.hills = this.ridges(); this.group.add(this.dome, this.hills); this.dome.layers.set(EYE_ONLY); this.hills.layers.set(EYE_ONLY);
    // The reflection map sees sky above and lit water below, which gives walls their cool bounce.
    const low = new Mesh(new SphereGeometry(40, 32, 16), new ShaderMaterial({
      side: BackSide, depthWrite: false, uniforms: { ...skyUniforms, uBounce: { value: this.bounce } }, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vDir; uniform vec3 uBounce; ${SKY_GLSL}
        void main() { vec3 d = normalize(vDir); vec3 c = mix(skyColour(d), uBounce, smoothstep(0.02, -0.12, d.y));
          c += uSunCol * pow(max(dot(d, uSunDir), 0.0), 300.0) * 3.0; gl_FragColor = vec4(c, 1.0); }`,
    }));
    this.envScene.add(low);
  }

  private ridges(): Mesh {
    const pos: number[] = [], tone: number[] = [], index: number[] = [], N = 240;
    RIDGES.forEach((row, k) => {
      const base = k * (N + 1) * 2;
      for (let i = 0; i <= N; i++) {
        const a = i / N * Math.PI * 2, y = Math.max(-2, row.lift + row.waves.reduce((s, [n, amp]) => s + amp * Math.sin(a * n + row.seed * n), 0));
        pos.push(Math.sin(a) * row.r, -2, Math.cos(a) * row.r, Math.sin(a) * row.r, y, Math.cos(a) * row.r);
        tone.push(row.far, 0, row.far, 1);
        if (i < N) { const j = base + i * 2; index.push(j, j + 1, j + 2, j + 2, j + 1, j + 3); }
      }
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('tone', new BufferAttribute(new Float32Array(tone), 2)); g.setIndex(index);
    const m = new Mesh(g, new ShaderMaterial({
      side: 2, uniforms: this.hillUniforms,
      vertexShader: 'attribute vec2 tone; varying vec2 vTone; varying float vY; void main() { vTone = tone; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uNear, uFar, uHaze; uniform float uMist; varying vec2 vTone; varying float vY;
        void main() { vec3 c = mix(uNear, uFar, vTone.x); c = mix(c, uHaze, uMist * exp(-max(vY, 0.0) * 0.09)); gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    m.frustumCulled = false; m.renderOrder = -9;
    return m;
  }

  set(d: Daylight, cloud = 0, mist = 0): void {
    const u = skyUniforms; u.uCloud.value = cloud;
    u.uZenith.value.copy(d.zenith); u.uHorizon.value.copy(d.horizon); u.uGlow.value.copy(d.glow); u.uSunDir.value.copy(d.sunDir); u.uNight.value = d.night;
    u.uSunCol.value.copy(d.sun).multiplyScalar(Math.min(1, d.sunPower) * (1 - 0.94 * cloud));
    this.hillUniforms.uNear.value.copy(d.hillNear); this.hillUniforms.uFar.value.copy(d.hillFar); this.hillUniforms.uHaze.value.copy(d.horizon); this.hillUniforms.uMist.value = 0.32 * (1 - 0.75 * d.night) + 0.5 * mist;
    this.bounce.copy(d.shallow).multiplyScalar(0.9); this.bounce.r = Math.max(0, this.bounce.r);
  }
  /** Redraw the reflection map. Takes a few milliseconds, so the caller spaces these out. */
  bakeEnvironment(): Texture {
    const next = this.pmrem.fromScene(this.envScene, 0, 0.1, 100);
    this.env?.dispose(); this.env = next;
    return next.texture;
  }
  dispose(): void { this.env?.dispose(); this.pmrem.dispose(); }
}

export const SEA_RADIUS = HILL_RADIUS * 1.5;
