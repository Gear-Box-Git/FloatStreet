import { BufferAttribute, Color, DoubleSide, Mesh, MeshStandardMaterial, PlaneGeometry, type BufferGeometry, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stamped } from '@/art/prints';
import type { FlagId, House } from '@/core/types';
import { roomRect } from '@/build/layout';
import { emblemOf } from '@/data/emblems';
import { hexOf } from '@/data/palette';
import { FEEL, tone, type Mesher } from './mesher';
import { PEN_H, pennantCloth, pennantShape } from './pennant';

/** What each mood looks like: cloth and mark. */
const FLAGS: Record<FlagId, [cloth: string, mark: string]> = { sun: ['sun', 'red'], heart: ['#f27ba0', 'white'], waves: ['#bcdcec', 'blue'], lightning: ['ink', 'sun'] };
const KINDS: FlagId[] = ['sun', 'heart', 'waves', 'lightning'];
export const FLAG_W = 1.65, FLAG_H = 1.1, POLE = 5.4;

/** On the right-hand edge, clear of rooms, steps and the gangway. */
export function flagSpot(house: House): { x: number; z: number } {
  const x = house.raft.w - 0.32, taken = Object.values(house.rooms).filter((r) => r.level === 0).map(roomRect);
  for (const z of [Math.round(house.raft.d * 0.42), 2, 1, 0.4, house.raft.d - 2.9]) if (!taken.some((r) => x > r.x - 0.2 && x < r.x + r.w + 0.2 && z > r.z - 0.2 && z < r.z + r.d + 0.2)) return { x, z };
  return { x, z: house.raft.d - 0.32 };
}
export function drawPole(m: Mesher, house: House): void {
  const { x, z } = flagSpot(house), white = tone(house.exterior.flagLook.c[2], -0.03);
  m.pick({ kind: 'flag', id: house.id }, true);
  m.spin([x, 0, z], [[0.12, 0], [0.12, 0.05], [0.07, 0.09], [0.055, 0.12]], 14, white, FEEL.paint);
  m.bar([x, 0, z], [x, POLE, z], 0.055, 0.038, 12, white, FEEL.paint, false);
  m.spin([x, POLE - 0.02, z], [[0, 0], [0.05, 0.01], [0.09, 0.06], [0.1, 0.1], [0.09, 0.14], [0.05, 0.19], [0, 0.2]], 16, tone('sun'), FEEL.brass);
  m.footShade(x, 0.006, z, 0.2, 0.2, 0, 0.14, 0.5);
  m.pick(null);
}

/** Where the house's own pennant hangs, below the flag that says how they are. */
const LOWER = -(FLAG_H / 2 + 0.16 + PEN_H / 2);
/** Both cloths as one mesh. `flagAt` is where on its cloth a point is, and which cloth: 0 the mood, 1 the house's own. */
function cloths(): BufferGeometry {
  const mood = new PlaneGeometry(FLAG_W, FLAG_H, 18, 6), own = pennantShape(), at = (g: BufferGeometry, n: number, f: (i: number) => [number, number]) => g.setAttribute('flagAt', new BufferAttribute(new Float32Array(Array.from({ length: g.attributes.position.count }, (_, i) => [...f(i), n]).flat()), 3));
  const p = mood.attributes.position, uv = own.attributes.uv;
  at(mood, 0, (i) => [p.getX(i), p.getY(i)]); at(own, 1, (i) => [uv.getX(i), uv.getY(i)]);
  mood.translate(FLAG_W / 2, 0, 0); own.translate(0, LOWER, 0);
  const both = mergeGeometries([mood, own]); mood.dispose(); own.dispose();
  return both;
}

/** The mood flag and the house's own pennant. They wave on the graphics chip and the mood is drawn there too, so changing mood costs nothing. */
export class Flag {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  private worn = '';
  private u = { time: { value: Math.random() * 10 }, kind: { value: 0 }, cloth: { value: new Color() }, mark: { value: new Color() }, own: { value: pennantCloth(null, null) } };
  constructor(private house: House) {
    const g = cloths(), m = new MeshStandardMaterial({ side: DoubleSide, roughness: 0.85 }), u = this.u;
    m.customProgramCacheKey = () => 'house flag';
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { flagTime: u.time, flagKind: u.kind, flagCloth: u.cloth, flagMark: u.mark, flagOwn: u.own });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        uniform float flagTime; attribute vec3 flagAt; varying vec3 vFlag;
        float flagWave(vec2 p) { float k = p.x / ${FLAG_W.toFixed(2)}; return k * (0.13 * sin(p.x * 4.2 - flagTime * 3.4 + p.y * 0.7) + 0.045 * sin(p.x * 9.0 - flagTime * 5.3 + p.y * 2.0)); }`)
        .replace('#include <beginnormal_vertex>', 'float flagE = 0.02; vec3 objectNormal = normalize(vec3(flagWave(position.xy - vec2(flagE, 0.0)) - flagWave(position.xy + vec2(flagE, 0.0)), 0.0, 2.0 * flagE));')
        .replace('#include <begin_vertex>', 'vFlag = flagAt; vec3 transformed = position; transformed.z += flagWave(position.xy); transformed.y -= 0.07 * pow(position.x / FLAG_LEN, 2.0) - 0.02 * sin(position.x * 3.0 - flagTime * 3.0) * position.x;'
          .replace('FLAG_LEN', FLAG_W.toFixed(3)));
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform float flagKind; uniform vec3 flagCloth; uniform vec3 flagMark; uniform sampler2D flagOwn; varying vec3 vFlag;
        float flagLine(vec2 p, vec2 a, vec2 b) { vec2 d = normalize(b - a); return dot(p - a, vec2(d.y, -d.x)); }
        float flagTri(vec2 p, vec2 a, vec2 b, vec2 c) { return max(max(flagLine(p, a, b), flagLine(p, b, c)), flagLine(p, c, a)); }
        float flagShape(vec2 p) {
          if (flagKind < 0.5) return length(p) - 0.24;
          if (flagKind < 1.5) { p.x = abs(p.x); p = (p + vec2(0.0, 0.27)) / 0.52; vec2 o = p - vec2(0.25, 0.75), q = p - vec2(0.0, 1.0), r = p - 0.5 * max(p.x + p.y, 0.0);
            return 0.52 * (p.x + p.y > 1.0 ? length(o) - 0.3535534 : sqrt(min(dot(q, q), dot(r, r))) * sign(p.x - p.y)); }
          if (flagKind < 2.5) { float w = 0.055 * sin(p.x * 9.0); return max(abs(p.x) - 0.56, min(min(abs(p.y - 0.24 - w), abs(p.y - w)), abs(p.y + 0.24 - w)) - 0.052); }
          return min(flagTri(p, vec2(0.15, 0.42), vec2(-0.22, -0.06), vec2(0.06, -0.02)), flagTri(p, vec2(-0.15, -0.42), vec2(0.22, 0.06), vec2(-0.06, 0.02)));
        }`).replace('#include <color_fragment>', `float flagD = flagShape(vFlag.xy); vec3 flagMood = mix(flagMark, flagCloth, smoothstep(-0.006, 0.006, flagD)) * (1.0 - 0.18 * smoothstep(0.76, 0.8, abs(vFlag.x)) * step(vFlag.x, 0.0));
        diffuseColor.rgb = mix(flagMood, texture2D(flagOwn, vFlag.xy).rgb, step(0.5, vFlag.z));`);
    };
    this.mesh = new Mesh(g, m); this.mesh.castShadow = true; this.mesh.name = 'flag'; this.mesh.raycast = () => {};
    this.move(house); this.show('sun');
  }
  move(house: House): void { this.house = house; const { x, z } = flagSpot(this.house); this.mesh.position.set(x + 0.045, POLE - 0.2 - FLAG_H / 2, z); this.dress(); }
  /** Paint the pennant again if its look has changed, or a print on it has been redrawn. */
  private dress(): void {
    const l = this.house.exterior.flagLook, e = emblemOf(this.house), key = stamped(`${e.id}|${JSON.stringify(l)}`);
    if (key === this.worn) return;
    this.worn = key; this.u.own.value = pennantCloth(l, e);
  }
  show(id: FlagId): void { this.dress(); this.u.kind.value = Math.max(0, KINDS.indexOf(id)); this.u.cloth.value.set(hexOf(FLAGS[id][0])); this.u.mark.value.set(hexOf(FLAGS[id][1])); }
  update(dt: number): void { this.u.time.value += dt; }
  /** The rough outline of both, for picking, in house space. */
  bounds(): { min: [number, number, number]; max: [number, number, number] } { const p = (this.mesh as Object3D).position; return { min: [p.x, p.y + LOWER - PEN_H / 2, p.z - 0.15], max: [p.x + FLAG_W, p.y + FLAG_H / 2, p.z + 0.15] }; }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
