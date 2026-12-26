import { BufferAttribute, BufferGeometry, Color, DataArrayTexture, Euler, Group, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Quaternion, RepeatWrapping, RGFormat, ShaderMaterial, SRGBColorSpace, UnsignedByteType, Vector3 } from 'three';
import { printMask } from '@/art/prints';
import type { Look } from '@/core/types';
import { hexOf } from '@/data/palette';
import { untoned } from '@/world/tone';
import { lanternShapes, type LanternDef } from './contracts';
import { fold, measure } from './paperwork';

/**
 * Every lantern on the screen, drawn with one material and one draw call for each shape in use.
 * Colours, sliders and print travel with each lantern, so a harbour of forty costs seven draws.
 */
const ROLE = { paper: 0, trim: 1, frame: 2 } as const, MOST = 64, LAYERS = 48, SIZE = 128;

/** One picture per print, stacked, so lanterns with different prints can share a draw. */
class Papers {
  private data = new Uint8Array(SIZE * SIZE * 2 * LAYERS); private at = new Map<string, number>(); private repeats = new Float32Array(LAYERS).fill(0.3);
  readonly texture = new DataArrayTexture(this.data, SIZE, SIZE, LAYERS);
  constructor() { const t = this.texture; t.format = RGFormat; t.type = UnsignedByteType; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; }
  /** Its place in the stack and metres per repeat. A print this device does not know shows as plain paper. */
  layer(id: string | null): [number, number] {
    if (!id || typeof document === 'undefined') return [-1, 1];
    let n = this.at.get(id);
    if (n === undefined) {
      const { mask, repeat } = printMask(id), img = mask.image as HTMLCanvasElement | { data?: unknown };
      if (!(img instanceof HTMLCanvasElement) || this.at.size >= LAYERS) n = -1;
      else {
        n = this.at.size; const el = document.createElement('canvas'); el.width = el.height = SIZE; const c = el.getContext('2d', { willReadFrequently: true })!; c.drawImage(img, 0, 0, SIZE, SIZE);
        // Canvas rows run down the page and prints are read upwards.
        const px = c.getImageData(0, 0, SIZE, SIZE).data, from = n * SIZE * SIZE * 2;
        for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const i = (y * SIZE + x) * 4, o = from + ((SIZE - 1 - y) * SIZE + x) * 2; this.data[o] = px[i]; this.data[o + 1] = px[i + 1]; }
        this.repeats[n] = repeat; this.texture.needsUpdate = true;
      }
      if (n >= 0) this.at.set(id, n); else return [-1, 1];
    }
    return [n, this.repeats[n]];
  }
  forget(id: string): void { if (this.at.has(id)) { this.at.clear(); } }
}

const VERTEX = /* glsl */`
attribute vec2 role; attribute vec3 iPaper, iInk, iFrame; attribute vec4 iShape; attribute vec3 iMore;
uniform float uTime;
varying vec3 vPaper, vInk, vFrame, vN, vV; varying vec2 vRole, vCloth; varying vec4 vLight; flat varying float vLayer;
void main() {
  float a = iShape.z * position.y * iShape.y, c = cos(a), s = sin(a);
  mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  vec3 p = turn * (position * vec3(iShape.x, iShape.y, iShape.x)), n = normalize(turn * (normal / vec3(iShape.x, iShape.y, iShape.x)));
  vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * n); vV = cameraPosition - w.xyz;
  vPaper = iPaper; vInk = iInk; vFrame = iFrame; vRole = role; vLayer = iMore.x; vCloth = uv * vec2(iShape.x, iShape.y) / iMore.y;
  // A flame is never quite still, and no two keep time.
  float k = dot(instanceMatrix[3].xz, vec2(3.7, 7.3));
  float flick = 1.0 + 0.05 * sin(uTime * 7.3 + k) * sin(uTime * 2.9 + k * 2.0) + 0.03 * sin(uTime * 13.0 + k * 3.0);
  vLight = vec4(mix(vec3(0.95, 0.95, 1.0), vec3(1.0, 0.74, 0.44), iShape.w), iMore.z * flick);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAGMENT = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uPrints; uniform vec3 uAir; uniform float uBright;
varying vec3 vPaper, vInk, vFrame, vN, vV; varying vec2 vRole, vCloth; varying vec4 vLight; flat varying float vLayer;
void main() {
  vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), V = normalize(vV);
  float face = abs(dot(N, V)), up = 0.55 + 0.55 * max(dot(N, vec3(-0.35, 0.75, 0.56)), 0.0);
  vec3 colour;
  if (vRole.x > 1.5) {
    // Split cane and card: solid, with a little of the flame caught along it.
    colour = vFrame * (uAir * up + vLight.rgb * vLight.a * (0.1 + 0.16 * max(-N.y, 0.0))) + vLight.rgb * vLight.a * 0.008 * (0.4 + face);
  } else {
    vec3 sheet = vPaper; float glow = 1.0;
    if (vRole.x > 0.5) { sheet = mix(vInk, vPaper, 0.1); glow = 0.92; }
    else if (vLayer > -0.5) { vec2 m = texture(uPrints, vec3(vCloth, vLayer)).rg; sheet = mix(mix(vPaper, vPaper * 1.5 + 0.12, m.g), vInk, m.r); }
    // Brightest where the flame stands behind the paper, fading towards the top and the edges.
    float h = vRole.y - 0.36, heat = (0.42 + 0.58 * exp(-h * h * 5.0)) * (0.62 + 0.38 * face * face), lum = dot(sheet, vec3(0.3, 0.6, 0.1));
    // The sheet's colour already says how it looks lit. The flame behind it lifts the middle and lets the edges go.
    vec3 lit = sheet * (0.45 + 1.15 * heat) + vLight.rgb * heat * heat * heat * 0.3 * lum;
    colour = sheet * uAir * up * mix(0.7, 0.2, min(vLight.a, 1.0)) + lit * vLight.a * glow * uBright;
  }
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

interface Skin { style: string; paper: Color; ink: Color; frame: Color; shape: [number, number, number, number]; print: string | null }
const skins = new WeakMap<Look, Skin>(), colour = (c: string) => new Color(hexOf(c));
const skinOf = (style: string, l: Look): Skin => {
  let s = skins.get(l);
  if (!s || s.style !== style) { const m = measure(l); skins.set(l, (s = { style, paper: glowing(l.c[0], m.glow), ink: glowing(l.c[1], m.glow * 0.8), frame: colour(l.c[2]), shape: [m.w, m.h, m.twist, m.glow], print: l.print })); }
  return s;
};
/**
 * How a sheet looks with a flame behind it: its own colour, a little cleaner and lighter, tipped towards moonlight or amber.
 * Worked out as it should appear on screen, because film tone would wash every bright colour towards white.
 */
function glowing(c: string, amber: number): Color {
  const h = { h: 0, s: 0, l: 0 }; tint.set(hexOf(c)).getHSL(h, SRGBColorSpace); tint.setHSL(h.h, Math.min(1, h.s * 1.18 + (h.s > 0.12 ? 0.08 : 0)), 0.2 + h.l * 0.74, SRGBColorSpace);
  const p = tint.getHex(SRGBColorSpace), k = amber, by = [1, 0.985 - 0.11 * k, 1.02 - 0.36 * k], ch = [p >> 16, (p >> 8) & 255, p & 255].map((v, i) => Math.round(Math.min(250, v * by[i])));
  return untoned(`#${ch.map((v) => v.toString(16).padStart(2, '0')).join('')}`, 1.28);
}
/** What a lantern throws on the water and the planks around it. */
export const shineOf = (style: string, l: Look): Color => { const s = skinOf(style, l), k = s.shape[3]; return tint.setRGB(1, 0.92 - 0.2 * k, 0.86 - 0.42 * k).multiply(white.set(hexOf(l.c[0])).lerp(ONE, 0.35)); };
const tint = new Color(), white = new Color(), ONE = new Color('#ffffff');

export interface Pose { x: number; y: number; z: number; turn: number; /** Leaning, for the hands and the swell. */ rx?: number; rz?: number; scale?: number; /** 0 = unlit, 1 = as usual. */ lit: number }
interface Batch { mesh: InstancedMesh<BufferGeometry, ShaderMaterial>; more: InstancedBufferAttribute; attrs: InstancedBufferAttribute[]; /** What was last written in each place. */ was: (Skin | null)[] }

export class Fleet {
  readonly group = new Group();
  private batches = new Map<string, Batch>(); private papers = new Papers();
  readonly material: ShaderMaterial;
  constructor(air = '#38315c', bright = 1.25) {
    this.material = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, side: 2, uniforms: { uTime: { value: 0 }, uPrints: { value: this.papers.texture }, uAir: { value: new Color(air) }, uBright: { value: bright } } });
    this.group.name = 'lanterns';
  }
  private batch(style: string): Batch {
    const def = lanternShapes.find(style) ?? lanternShapes.all()[0];
    let b = this.batches.get(def.id);
    if (b) return b;
    const attrs = [3, 3, 3, 4].map((n) => new InstancedBufferAttribute(new Float32Array(MOST * n), n)), more = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3), g = sheetsOf(def).clone();
    ['iPaper', 'iInk', 'iFrame', 'iShape'].forEach((name, i) => g.setAttribute(name, attrs[i])); g.setAttribute('iMore', more);
    const mesh = new InstancedMesh(g, this.material, MOST); mesh.frustumCulled = false; mesh.count = 0; mesh.raycast = () => {};
    this.group.add(mesh); this.batches.set(def.id, (b = { mesh, more, attrs, was: [] }));
    return b;
  }
  begin(time: number): void { this.material.uniforms.uTime.value = time; for (const b of this.batches.values()) b.mesh.count = 0; }
  put(style: string, l: Look, p: Pose): void {
    const b = this.batch(style), i = b.mesh.count, s = skinOf(style, l);
    if (i >= MOST) return;
    b.mesh.count = i + 1;
    b.mesh.setMatrixAt(i, m4.compose(at.set(p.x, p.y, p.z), q.setFromEuler(e.set(p.rx ?? 0, p.turn, p.rz ?? 0, 'YXZ')), size.setScalar(p.scale ?? 1)));
    if (b.was[i] !== s) {
      b.was[i] = s; [s.paper, s.ink, s.frame].forEach((c, k) => b.attrs[k].setXYZ(i, c.r, c.g, c.b)); b.attrs[3].setXYZW(i, ...s.shape); b.attrs.forEach((a) => { a.needsUpdate = true; });
      const [layer, repeat] = this.papers.layer(s.print); b.more.setXY(i, layer, repeat);
    }
    b.more.setZ(i, p.lit);
  }
  end(): void { for (const b of this.batches.values()) { b.mesh.visible = b.mesh.count > 0; if (b.mesh.count) { b.mesh.instanceMatrix.needsUpdate = true; b.more.needsUpdate = true; } } }
  /** A drawing was changed. */
  reprint(id: string): void { this.papers.forget(id); for (const b of this.batches.values()) b.was.length = 0; }
  dispose(): void { for (const b of this.batches.values()) { b.mesh.geometry.dispose(); b.mesh.dispose(); } this.papers.texture.dispose(); this.material.dispose(); this.group.removeFromParent(); }
}
const m4 = new Matrix4(), at = new Vector3(), q = new Quaternion(), e = new Euler(), size = new Vector3();

/** A shape as one piece, with what each part is made of and how high it stands. */
const folded = new Map<string, BufferGeometry>();
export function sheetsOf(def: LanternDef): BufferGeometry {
  let g = folded.get(def.id);
  if (g) return g;
  const sheets = fold(def), n = sheets.reduce((sum, s) => sum + s.geometry.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), R = new Float32Array(n * 2);
  let o = 0;
  for (const { role, geometry: s } of sheets) {
    const { position, normal, uv } = s.attributes; P.set(position.array as Float32Array, o * 3); N.set(normal.array as Float32Array, o * 3); U.set(uv.array as Float32Array, o * 2);
    for (let i = 0; i < position.count; i++) { R[(o + i) * 2] = ROLE[role]; R[(o + i) * 2 + 1] = position.getY(i) / def.tall; }
    o += position.count; s.dispose();
  }
  g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('uv', new BufferAttribute(U, 2)); g.setAttribute('role', new BufferAttribute(R, 2));
  folded.set(def.id, g);
  return g;
}
