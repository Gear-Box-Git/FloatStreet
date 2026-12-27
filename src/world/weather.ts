/** Rain, splashes, wet planks and lightning. Falling things are moved by the graphics chip, so a downpour costs three or four draws. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, CustomBlending, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4, type IUniform, type Object3D, type Texture } from 'three';
import { roomRect } from '@/build/layout';
import { DECK_H } from '@/build/contracts';
import type { House } from '@/core/types';
import { rng } from '@/core/util';
import type { Weather } from '@/sim/weather';
import { WALKWAYS } from './berths';
import type { Quality } from './contracts';
import type { Daylight } from './daylight';
import { EYE_ONLY } from './layers';
import { SKY_GLSL, skyUniforms } from './sky';
import { untoned } from './tone';

/* ---------- Light ---------- */
const grey = (hex: string) => untoned(hex, 1.22);
/** What cloud turns each colour into, by day and in the small hours, for a soft wet day and for a storm. */
const CLOUDED = {
  zenith: { rain: grey('#93a3ad'), storm: grey('#56636f'), night: grey('#14182a') }, horizon: { rain: grey('#c4ced1'), storm: grey('#8d9aa0'), night: grey('#2a2c40') }, glow: { rain: grey('#ccd3d3'), storm: grey('#97a19f'), night: grey('#33324a') },
  hillNear: { rain: grey('#849a98'), storm: grey('#4f6369'), night: grey('#0b0f22') }, hillFar: { rain: grey('#a9b7ba'), storm: grey('#75858c'), night: grey('#1a1d34') },
  deep: { rain: grey('#23586c'), storm: grey('#1c4351'), night: grey('#050a18') }, shallow: { rain: grey('#34707f'), storm: grey('#2c5a66'), night: grey('#0a1828') },
};
const SKY = { rain: new Color('#c9d6df'), storm: new Color('#a3b3c2') }, GROUND = new Color('#7d8488');
const mixed = new Color();
/** Draws the cloud over. Lamps and windows come on by themselves when it gets dark enough, storm or no. */
export function overcast(d: Daylight, w: Weather, flash = 0): Daylight {
  const k = w.cloud, n = d.night, s = Math.min(1, w.wind * 1.1) * k;
  if (k > 0.001) {
    for (const [name, c] of Object.entries(CLOUDED) as [keyof typeof CLOUDED, { rain: Color; storm: Color; night: Color }][]) d[name].lerp(mixed.copy(c.rain).lerp(c.storm, s).lerp(c.night, n), k * 0.88);
    d.sky.lerp(mixed.copy(SKY.rain).lerp(SKY.storm, s), k * 0.8 * (1 - n)); d.ground.lerp(GROUND, k * 0.6 * (1 - n));
    d.sunPower *= 1 - (0.78 + 0.16 * s) * k; d.fill *= 1 + (0.75 - 0.6 * s) * k * (1 - n); d.env *= 1 - 0.12 * k;
    d.night = Math.max(n, k * (0.16 + 0.44 * s));
  }
  if (flash > 0) { d.fill += flash * (1.1 + 0.5 * n); d.sky.lerp(mixed.set('#dfe6ff'), flash * 0.7); mixed.set('#c9d4f5').multiplyScalar(0.35 * flash); d.zenith.add(mixed); d.horizon.add(mixed); }
  return d;
}

/* ---------- Falling ---------- */
const MOST = { low: 1100, medium: 2100, high: 3200 } as const, SPLASHES = { low: 200, medium: 420, high: 700 } as const, MAX_DRY = 16;
const FALL = 11;
const DRY_GLSL = /* glsl */`uniform vec4 uDry[${MAX_DRY}];
bool dry(vec2 p) { for (int i = 0; i < ${MAX_DRY}; i++) { vec4 r = uDry[i]; if (p.x > r.x && p.y > r.y && p.x < r.z && p.y < r.w) return true; } return false; }`;

/** Steps that never bunch up, so the rain has no bald patches. */
const SPREAD = [0.8191725134, 0.6710436067, 0.5497004779];
/** One quad drawn many times, each with four random numbers of its own. */
function many(n: number, salt: number): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry(), r = rng(salt);
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 === 3 ? r() : (0.5 + SPREAD[i % 4] * ((i >> 2) + 1) + r() * 0.02) % 1)), 4)); g.instanceCount = n;
  return g;
}

export class Rain {
  readonly group = new Group();
  private uniforms: Record<string, IUniform>; private streaks: Mesh<InstancedBufferGeometry, ShaderMaterial>; private drops: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private wetGround: ShaderMaterial; private walks: Mesh; private decks = new Map<string, { mesh: Mesh; on: Object3D }>();
  private bolt = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: '#eef2ff', transparent: true, blending: AdditiveBlending, depthWrite: false, side: 2, toneMapped: false }));
  private wet = 0; private flashing = 0;

  constructor(water: Record<string, IUniform>) {
    this.uniforms = {
      uDry: { value: Array.from({ length: MAX_DRY }, () => new Vector4(0, 0, -1, -1)) }, uTime: { value: 0 }, uRain: { value: 0 }, uWet: { value: 0 }, uWindy: { value: 0 }, uCentre: { value: new Vector3() }, uSpan: { value: 30 }, uPixel: { value: 0.001 }, uTint: { value: new Color() },
      uHulls: water.uHulls, uWalks: water.uWalks, uRipple: water.uRipple as IUniform<Texture>, uRaft: { value: new Vector2() },
    };
    const flat = { transparent: true, depthWrite: false, uniforms: { ...this.uniforms, ...skyUniforms } };
    this.streaks = new Mesh(many(MOST.high, 17), new ShaderMaterial({ ...flat, side: 2,
      vertexShader: /* glsl */`attribute vec4 seed; uniform vec3 uCentre; uniform float uTime, uRain, uWindy, uSpan, uPixel; varying float vAcross, vAlpha; ${DRY_GLSL}
        void main() {
          vec3 size = vec3(uSpan, min(uSpan * 0.55, 15.0), uSpan), way = normalize(vec3(-0.10 - 0.30 * uWindy, -1.0, 0.05 + 0.10 * uWindy)); float quick = 0.85 + 0.3 * seed.w;
          // Drops belong to the harbour, not to the camera, so panning slides past them.
          vec3 k = fract(seed.xyz + way * uTime * ${FALL.toFixed(1)} * quick / size - uCentre / size), at = uCentre + (k - vec3(0.5, 0.0, 0.5)) * size;
          vec2 lands = at.xz + way.xz / -way.y * (at.y - ${(DECK_H + 0.5).toFixed(2)});
          vec3 toEye = cameraPosition - at; float far = length(toEye), wide = max(0.006, far * uPixel * 0.8);
          at += way * (position.y - 0.5) * (0.42 + 0.4 * seed.w) * (0.7 + uSpan / 90.0) + normalize(cross(way, toEye)) * position.x * wide;
          vAcross = position.x; vAlpha = smoothstep(4.0, 12.0, far) * (0.55 + 0.45 * seed.w) * smoothstep(0.0, 0.12, position.y + 0.12);
          gl_Position = seed.w * 0.98 > uRain || dry(lands) ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0);
        }`,
      fragmentShader: /* glsl */`uniform vec3 uTint; varying float vAcross, vAlpha;
        void main() { gl_FragColor = vec4(uTint, vAlpha * (1.0 - vAcross * vAcross) * 0.34);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.drops = new Mesh(many(SPLASHES.high, 23), new ShaderMaterial({ ...flat,
      vertexShader: /* glsl */`attribute vec4 seed; uniform vec3 uCentre; uniform float uTime, uRain, uSpan; uniform vec4 uHulls[8], uWalks[5]; varying vec2 vAt; varying float vAge; ${DRY_GLSL}
        float hash(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        bool within(vec2 p, vec4 r) { vec2 d = abs(p - r.xy) - r.zw; return max(d.x, d.y) < -0.06; }
        void main() {
          float life = uTime / (0.34 + 0.16 * seed.w) + seed.z, n = floor(life), span = min(uSpan, 32.0); vAge = fract(life);
          // Each splash comes down somewhere new every time. Only planks show them: the sea has its own rings.
          vec2 at = uCentre.xz + (vec2(hash(seed.xy * 91.0 + n * 0.37), hash(seed.yx * 57.0 + n * 0.61 + 7.0)) - 0.5) * span;
          bool planks = false; for (int i = 0; i < 8; i++) planks = planks || within(at, uHulls[i]); for (int i = 0; i < 5; i++) planks = planks || within(at, uWalks[i]);
          vAt = vec2(position.x, position.y * 2.0 - 1.0); vec2 p = at + vAt * (0.02 + 0.075 * vAge) * (0.7 + 0.6 * seed.w);
          gl_Position = !planks || seed.w > uRain || dry(at) ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p.x, ${(DECK_H + 0.03).toFixed(3)}, p.y, 1.0);
        }`,
      fragmentShader: /* glsl */`uniform vec3 uTint; varying vec2 vAt; varying float vAge;
        void main() { float r = length(vAt), ring = smoothstep(0.62, 0.82, r) * smoothstep(1.0, 0.88, r) + smoothstep(0.35, 0.0, r) * smoothstep(0.35, 0.0, vAge); gl_FragColor = vec4(uTint, ring * (1.0 - vAge) * 0.6);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: 2,
    }));
    // Wet planks: darker, with the sky lying in the low places.
    this.wetGround = new ShaderMaterial({ ...flat, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      vertexShader: 'varying vec3 vAt; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */`uniform sampler2D uRipple; uniform float uWet, uRain, uTime; varying vec3 vAt; ${SKY_GLSL} ${DRY_GLSL}
        void main() {
          if (dry(vAt.xz)) discard;
          float low = texture2D(uRipple, vAt.xz * vec2(0.035, 0.05)).b * 0.6 + texture2D(uRipple, vAt.zx * 0.11 + 0.3).b * 0.4, pool = smoothstep(0.42, 0.72, low);
          vec2 stir = (texture2D(uRipple, vAt.xz * 0.9 + uTime * vec2(0.13, 0.21)).rg - 0.5) * 0.10 * uRain;
          vec3 V = normalize(cameraPosition - vAt), N = normalize(vec3(stir.x, 1.0, stir.y)), R = reflect(-V, N); R.y = abs(R.y);
          float shine = min((0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 5.0)) * mix(0.7, 1.15, pool), 0.26);
          gl_FragColor = vec4(skyColour(R) * shine * uWet, uWet * mix(0.34, 0.40, pool));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.walks = new Mesh(new BufferGeometry(), this.wetGround); planks(this.walks.geometry, WALKWAYS.map((w) => [w.x0, w.z0, w.x1, w.z1]), DECK_H + 0.012);
    this.group.add(this.walks, this.streaks, this.drops, this.bolt);
    for (const m of [this.streaks, this.drops, this.bolt]) { m.frustumCulled = false; m.renderOrder = 6; }
    for (const m of [this.walks, this.streaks, this.drops, this.bolt]) { m.layers.set(EYE_ONLY); m.raycast = () => {}; m.visible = false; }
    this.walks.renderOrder = 3;
  }

  setQuality(q: Quality): void { this.streaks.geometry.instanceCount = MOST[q]; this.drops.geometry.instanceCount = SPLASHES[q]; }

  /** Where there is a roof that is not being drawn: the rooms of the house that stands open. */
  private shelter(open: { house: House; on: Object3D } | null): void {
    const list = this.uniforms.uDry.value as Vector4[], rooms = open ? Object.values(open.house.rooms) : [], e = open?.on.matrixWorld.elements;
    for (let i = 0; i < MAX_DRY; i++) {
      const q = rooms[i] && roomRect(rooms[i]);
      if (!q || !e) { list[i].set(0, 0, -1, -1); continue; }
      const xs = [q.x, q.x + q.w].flatMap((x) => [q.z, q.z + q.d].map((z) => e[0] * x + e[8] * z + e[12])), zs = [q.x, q.x + q.w].flatMap((x) => [q.z, q.z + q.d].map((z) => e[2] * x + e[10] * z + e[14]));
      list[i].set(Math.min(...xs) - 0.08, Math.min(...zs) - 0.08, Math.max(...xs) + 0.08, Math.max(...zs) + 0.08);
    }
  }
  /** Give every raft in the harbour a wet deck that rides with it. */
  private soak(houses: { house: House; on: Object3D }[]): void {
    const seen = new Set<string>();
    for (const { house, on } of houses) {
      seen.add(house.id); let d = this.decks.get(house.id);
      if (d && d.on !== on) { this.drain(house.id); d = undefined; }
      if (!d) { const mesh = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0.5), this.wetGround); mesh.layers.set(EYE_ONLY); mesh.raycast = () => {}; mesh.renderOrder = 3; mesh.position.y = 0.006; on.add(mesh); this.decks.set(house.id, (d = { mesh, on })); }
      d.mesh.scale.set(house.raft.w, 1, house.raft.d); d.mesh.visible = true;
    }
    for (const id of [...this.decks.keys()]) if (!seen.has(id)) this.drain(id);
  }
  private drain(id: string): void { const d = this.decks.get(id); if (d) { d.mesh.removeFromParent(); d.mesh.geometry.dispose(); this.decks.delete(id); } }

  /** Seconds of soft light. Slow to fade and never twice in a row, so it cannot flicker. */
  strike(far: number, yaw: number): void {
    this.flashing = Math.min(1, 1.15 - far / 5000);
    const r = Math.random, a = yaw + Math.PI + (r() - 0.5) * 1.1, reach = 430, side = [Math.cos(a), -Math.sin(a)], at: number[] = [], index: number[] = [];
    let off = 0;
    for (let i = 0, n = 30; i <= n; i++) {
      const y = 190 * (1 - i / n), wide = 0.75 * (1 - 0.6 * i / n); off += (r() - 0.5) * 13;
      for (const s of [-1, 1]) at.push(Math.sin(a) * reach + side[0] * (off + s * wide), y, Math.cos(a) * reach + side[1] * (off + s * wide));
      if (i) { const k = i * 2; index.push(k - 2, k - 1, k, k, k - 1, k + 1); }
    }
    const g = this.bolt.geometry; g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index);
  }
  get flash(): number { return this.flashing; }

  update(dt: number, w: Weather, d: Daylight, view: { x: number; z: number; distance: number; pixel: number }, houses: { house: House; on: Object3D }[], open: { house: House; on: Object3D } | null, frozen: boolean): void {
    const u = this.uniforms;
    // Wet in a few seconds, dry in a minute or two.
    this.wet = frozen ? Math.min(1, w.rain * 1.6) : w.rain > 0.05 ? Math.min(1, this.wet + dt * (0.05 + 0.2 * w.rain)) : Math.max(0, this.wet - dt * 0.012);
    this.flashing = this.flashing > 0.02 ? this.flashing * Math.exp(-dt * 4.5) : 0;
    const rain = w.rain > 0.02;
    this.streaks.visible = this.drops.visible = rain; this.walks.visible = this.wet > 0.01;
    this.bolt.visible = this.flashing > 0.35; this.bolt.material.opacity = this.flashing;
    if (this.wet > 0.01) { this.soak(houses); this.shelter(open); } else if (this.decks.size) for (const id of [...this.decks.keys()]) this.drain(id);
    if (!rain && this.wet <= 0.01) return;
    // Whole steps, so zooming does not stir the rain about.
    const span = [18, 26, 38, 56, 84].find((s) => s >= view.distance * 1.05) ?? 120;
    u.uTime.value = (u.uTime.value + dt) % 600; u.uRain.value = w.rain; u.uWindy.value = w.wind; u.uWet.value = this.wet; u.uSpan.value = span; u.uPixel.value = view.pixel; (u.uCentre.value as Vector3).set(view.x, 0, view.z);
    (u.uTint.value as Color).copy(d.horizon).lerp(d.sky, 0.3).multiplyScalar(1.25 + 0.6 * this.flashing);
  }
  dispose(): void { for (const id of [...this.decks.keys()]) this.drain(id); for (const m of [this.streaks, this.drops, this.walks, this.bolt]) { m.geometry.dispose(); m.material instanceof ShaderMaterial && m.material.dispose(); } this.bolt.material.dispose(); }
}
function planks(g: BufferGeometry, rects: number[][], y: number): void {
  const at: number[] = [], index: number[] = [];
  rects.forEach(([x0, z0, x1, z1], i) => { at.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1); index.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2); });
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index);
}
