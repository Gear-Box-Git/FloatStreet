import { Euler, Matrix4, Quaternion, Vector3, type Bone } from 'three';
import { B, BONE_NAMES, WHEEL, type Measures, type Rig } from '../geom/rig';

const e = new Euler(), q0 = new Quaternion(), q1 = new Quaternion(), m4 = new Matrix4(), va = new Vector3(), vb = new Vector3(), vc = new Vector3(), vd = new Vector3(), low = [new Quaternion(), new Quaternion()];
export type Side = 'L' | 'R';
export const SIDES: Side[] = ['L', 'R'];
const sgn = (s: Side) => (s === 'L' ? 1 : -1);
/** Forward swing, out from the body, turn inwards, elbow, palm down, wrist curl. Radians. */
export type Arm = [flex: number, out: number, turn: number, elbow: number, palm?: number, wrist?: number];
export type Hand = 'soft' | 'open' | 'fist' | 'point' | 'hold' | 'flat';
const HANDS: Record<Hand, [number, number, number, number, number, number]> = {
  // index near, index far, others near, others far, thumb near, thumb far
  soft: [0.22, 0.32, 0.36, 0.46, 0.1, 0.2], open: [-0.06, 0.08, -0.02, 0.1, -0.2, 0], fist: [1.35, 1.5, 1.4, 1.55, 0.55, 0.7], point: [0, 0.06, 1.35, 1.5, 0.5, 0.6], hold: [0.85, 0.95, 0.95, 1.05, 0.35, 0.45], flat: [0.02, 0.05, 0.04, 0.06, 0.05, 0.05],
};

/** Everything from the shoulders up. */
const UPPER = BONE_NAMES.map((n) => /^(neck|head|jaw|eye|clav|swing|upper|fore|twist|hand|thumb|index|grip)/.test(n));

/** One frame of body language: a turn for every bone plus where the hips are. Starts each frame standing at ease. */
export class Poser {
  readonly q: Quaternion[] = BONE_NAMES.map(() => new Quaternion());
  readonly hips = new Vector3();
  constructor(readonly m: Measures, readonly rig: Rig) { this.reset(); }
  reset(): void { for (const x of this.q) x.identity(); this.hips.copy(this.rig.offset[B.hips]); }

  turn(bone: string, x: number, y = 0, z = 0): this { this.q[B[bone]].setFromEuler(e.set(x, y, z, 'YXZ')); return this; }
  more(bone: string, x: number, y = 0, z = 0): this { this.q[B[bone]].multiply(q0.setFromEuler(e.set(x, y, z, 'YXZ'))); return this; }
  /** Lean forwards, twist, and lean to the left, shared along the spine. */
  back(lean: number, twist = 0, side = 0): this { this.more('spine', lean * 0.55, twist * 0.45, -side * 0.5); this.more('chest', lean * 0.45, twist * 0.55, -side * 0.5); return this; }
  head(nod: number, look = 0, tilt = 0): this { this.more('neck', nod * 0.4, look * 0.4, -tilt * 0.4); this.more('head', nod * 0.6, look * 0.6, -tilt * 0.6); return this; }
  shrug(s: Side, up: number, fwd = 0): this { return this.turn(`clav${s}`, 0, -fwd * sgn(s), up * sgn(s)); }

  arm(s: Side, a: Arm): this {
    const k = sgn(s), [flex, out, turn, elbow, palm = 0, wrist = 0] = a, lift = Math.max(0, Math.max(out, flex) - 1.0) * 0.32;
    if (lift) this.more(`clav${s}`, 0, 0, lift * k);
    // Twist is shared so the shoulder keeps its shape.
    this.q[B[`swing${s}`]].setFromEuler(e.set(0, 0, (out - lift) * k)).multiply(q0.setFromEuler(e.set(-flex, 0, 0))).multiply(q0.setFromEuler(e.set(0, -turn * k * 0.4, 0)));
    this.turn(`upper${s}`, 0, -turn * k * 0.6); this.turn(`fore${s}`, -elbow, -palm * k * 0.3); this.turn(`twist${s}`, 0, -palm * k * 0.7); this.turn(`hand${s}`, 0, 0, -wrist * k);
    return this;
  }
  hand(s: Side, h: Hand, mix = 1, to: Hand = 'soft'): this {
    const a = HANDS[h], b = HANDS[to], v = a.map((x, i) => b[i] + (x - b[i]) * mix), k = -sgn(s);
    this.turn(`index1${s}`, 0, 0, v[0] * k).turn(`index2${s}`, 0, 0, v[1] * k).turn(`grip1${s}`, 0, 0, v[2] * k).turn(`grip2${s}`, 0, 0, v[3] * k).turn(`thumb1${s}`, v[4] * 0.6, 0, v[4] * k * 0.7).turn(`thumb2${s}`, v[5], 0, v[5] * k * 0.4); return this;
  }

  /** Where a bone is and how it is turned, in root space. */
  world(bone: string, pos: Vector3, rot: Quaternion): void {
    const chain: number[] = []; for (let i = B[bone]; i >= 0; i = this.rig.parent[i]) chain.push(i);
    pos.set(0, 0, 0); rot.identity();
    for (let k = chain.length - 1; k >= 0; k--) { const i = chain[k]; pos.add(vd.copy(i === B.hips ? this.hips : this.rig.offset[i]).applyQuaternion(rot)); rot.multiply(this.q[i]); }
  }
  /** Bend a two-part limb to reach a spot. `pole` is the way the knee or elbow points. Returns nothing it cannot reach. */
  private reach(top: string, low: string, target: Vector3, pole: Vector3, l1: number, l2: number, knee: boolean): void {
    const S = va, parent = q1; this.world(this.rig.names[this.rig.parent[B[top]]], S, parent); S.add(vd.copy(this.rig.offset[B[top]]).applyQuaternion(parent));
    const v = vb.copy(target).sub(S), d = Math.min(l1 + l2 - 0.002, Math.max(Math.abs(l1 - l2) + 0.02, v.length())); v.normalize();
    const p = vc.copy(pole).addScaledVector(v, -pole.dot(v)).normalize(), a = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)), bend = Math.PI - Math.acos((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2));
    // The upper part leans towards the pole; the lower part folds back, forwards for arms and backwards for legs.
    const dir = v.multiplyScalar(Math.cos(a)).addScaledVector(p, Math.sin(a)).normalize(), y = dir.clone().negate(), z = p.clone().multiplyScalar(knee ? 1 : -1).addScaledVector(dir, 0); z.addScaledVector(y, -z.dot(y)).normalize();
    const x = new Vector3().crossVectors(y, z); this.q[B[top]].setFromRotationMatrix(m4.makeBasis(x, y, z)).premultiply(parent.invert()); this.turn(low, knee ? bend : -bend);
  }
  /** Plant a foot: ankle spot in root space, toes turned out, heel lifted. */
  foot(s: Side, x: number, y: number, z: number, yaw = 0.12, pitch = 0, knee = 0): void {
    const { m } = this, k = sgn(s), t = new Vector3(x * k, y + m.ankle, z);
    this.reach(`thigh${s}`, `shin${s}`, t, new Vector3((yaw * 0.8 + knee) * k, 0.02, 1).normalize(), m.hip[1] - m.knee, m.knee - m.ankle, true);
    const at = new Vector3(), w = new Quaternion(); this.world(`shin${s}`, at, w); this.q[B[`foot${s}`]].copy(w.invert()).multiply(q0.setFromEuler(e.set(pitch, yaw * k, 0, 'YXZ'))); this.turn(`toe${s}`, -Math.max(0, pitch) * 0.75);
  }
  /** Bring a wrist to a spot in root space. */
  touch(s: Side, x: number, y: number, z: number, o: { elbow?: [number, number, number]; palm?: number; wrist?: number } = {}): void {
    const k = sgn(s), [ex, ey, ez] = o.elbow ?? [0.5, -0.8, -0.45];
    this.turn(`upper${s}`, 0); this.reach(`swing${s}`, `fore${s}`, new Vector3(x * k, y, z), new Vector3(ex * k, ey, ez).normalize(), this.m.upper, this.m.fore, false);
    const p = o.palm ?? 0; this.more(`fore${s}`, 0, -p * k * 0.3); this.turn(`twist${s}`, 0, -p * k * 0.7); this.turn(`hand${s}`, 0, 0, -(o.wrist ?? 0) * k);
  }
  copy(o: Poser): void { o.q.forEach((x, i) => this.q[i].copy(x)); this.hips.copy(o.hips); }
  /** Move part of the way to another pose, the arms and head by their own amount. */
  toward(o: Poser, t: number, upper = t): void { o.q.forEach((x, i) => { const k = UPPER[i] ? upper : t; if (k > 0) this.q[i].slerp(x, k); }); this.hips.lerp(o.hips, t); }
  /**
   * Skirts and long coats: the leading leg carries the middle of the front and the trailing leg the middle of the back,
   * as cloth hangs from whatever pushes it furthest. Following both legs evenly would let each stride come through.
   */
  drape(): void {
    const thigh = SIDES.map((s) => this.q[B[`thigh${s}`]]), shin = SIDES.map((s, i) => low[i].copy(thigh[i]).multiply(this.q[B[`shin${s}`]])), ahead = (q: Quaternion) => { const d = vd.set(0, -1, 0).applyQuaternion(q); return Math.atan2(d.z, -d.y); };
    const lead = ([a, b]: Quaternion[], way: number, out: Quaternion) => out.copy(b).slerp(a, 1 / (1 + Math.exp((-way * (ahead(a) - ahead(b))) / 0.06)));
    for (const [e, way] of [['F', 1], ['B', -1]] as const) { const top = lead(thigh, way, this.q[B[`skirt${e}`]]); lead(shin, way, q1); this.q[B[`hem${e}`]].copy(top).invert().multiply(q1); }
  }
  apply(bones: Bone[]): void { this.drape(); bones.forEach((b, i) => b.quaternion.copy(this.q[i])); bones[B.hips].position.copy(this.hips); }
}
export { WHEEL };
