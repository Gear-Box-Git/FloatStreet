import { Bone, Group, Matrix4, Mesh, Quaternion, Skeleton, SkinnedMesh, Vector3, type BufferGeometry, type Object3D } from 'three';
import type { Look } from '@/core/types';
import { hash } from '@/core/util';
import { AT, B, BONES, EYE, PARENT, PUPIL, TAIL, type Bone as BoneId } from './body';
import { coatGeometry, collarGeometry, furMaterial } from './fur';
import { beatOf, catPose, gait, HOME, PAW, Q, SIZE, strideOf, type CatAnim, type CatCtx, type Pose } from './pose';

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const v = new Vector3(), w = new Vector3(), k = new Vector3(), side = new Vector3(), elbow = new Vector3(), q = new Quaternion(), r = new Quaternion(), m = new Matrix4(), third = new Vector3();
const bindInverse = AT_INVERSE();
function AT_INVERSE(): Matrix4[] { return BONES.map((b) => new Matrix4().makeTranslation(-AT[b][0], -AT[b][1], -AT[b][2])); }

/** The head is a size up from the body, as on a kitten. */
const HEAD = 1.13;
/** Which way each eye looks when it looks ahead. */
const EYE_TURN = [1, -1].map((s) => new Quaternion().setFromAxisAngle(Y, s * EYE.out).multiply(new Quaternion().setFromAxisAngle(X, EYE.tilt)));
/** One leg: its joints in the standing cat, measured once. */
interface Leg { bones: [number, number, number, number]; upper: number; lower: number; hip: Vector3; shin: Vector3; up: Quaternion; low: Quaternion; ankle: Vector3; pole: number; front: boolean }
const basis = (dir: Vector3, out: Quaternion): Quaternion => out.setFromRotationMatrix(m.makeBasis(side, dir, third.crossVectors(side, dir)));
const LEGS: Leg[] = ([['armL', 'foreL', 'wristL', 'pawL'], ['armR', 'foreR', 'wristR', 'pawR'], ['thighL', 'shinL', 'hockL', 'footL'], ['thighR', 'shinR', 'hockR', 'footR']] as BoneId[][]).map((l, i) => {
  const [a, b, c, d] = l.map((n) => new Vector3(...AT[n])), up = b.clone().sub(a), low = c.clone().sub(b);
  side.copy(X);
  const flip = (u: Vector3) => basis(u.clone().normalize(), new Quaternion()).invert();
  return { bones: l.map((n) => B[n]) as Leg['bones'], upper: up.length(), lower: low.length(), hip: a.clone().sub(new Vector3(...AT[i < 2 ? 'chest' : 'hips'])), shin: up.clone(), up: flip(up), low: flip(low), ankle: c.clone().sub(d), pole: i < 2 ? -1 : 1, front: i < 2 };
});

/** One cat on screen: skin, bones, and whatever it is in the middle of doing. */
export class CatView {
  readonly root = new Group();
  private bones: Bone[]; private skeleton: Skeleton; private near: SkinnedMesh; private far: SkinnedMesh; private collar: SkinnedMesh | null = null; private level: 0 | 1 = 0;
  private pose: Pose = new Float32Array(SIZE); private from: Pose = new Float32Array(SIZE); private fade = 1; private fadeFor = 0.4;
  private anim: CatAnim = 'sit'; private ctx: CatCtx; private lag = 0;
  private world = BONES.map(() => ({ p: new Vector3(), q: new Quaternion() }));
  private feet = HOME.map(() => ({ at: new Vector3(), lift: new Vector3(), up: false })); private way = 0; private going = 0; private last = { x: 0, z: 0, h: 0, set: false };
  private blink = 2; private twitch = 3; private ears = [0, 0]; private gaze = { yaw: 0, pitch: 0 }; private target: Vector3 | null = null;
  readonly size: number;
  calm = false;

  constructor(readonly id: string, coat: string, collar: Look | null = null) {
    const seed = (hash(id) % 997) / 997;
    this.size = 1.04 + 0.1 * seed;
    this.ctx = { t: 0, now: seed * 40, seed, part: 0, side: hash(id) % 2 ? 1 : -1, speed: 0, calm: false };
    this.bones = BONES.map((b) => { const o = new Bone(); o.name = b; return o; });
    BONES.forEach((b, i) => { const up = PARENT[b], from = up ? AT[up] : [0, 0, 0]; this.bones[i].position.set(AT[b][0] - from[0], AT[b][1] - from[1], AT[b][2] - from[2]); if (up) this.bones[B[up]].add(this.bones[i]); });
    this.bones[B.head].scale.setScalar(HEAD);
    this.skeleton = new Skeleton(this.bones, bindInverse);
    this.near = this.skin(coatGeometry(coat, 0)); this.far = this.skin(coatGeometry(coat, 1)); this.far.visible = false;
    this.root.name = `cat ${id}`; this.root.scale.setScalar(this.size);
    this.root.userData.pick = { kind: 'cat', id }; this.root.userData.pickHeight = 0.46;
    this.root.add(this.bones[0], this.near, this.far);
    this.setCollar(collar);
    catPose(this.pose, this.anim, this.ctx); this.apply();
  }
  private skin(g: BufferGeometry): SkinnedMesh {
    const s = new SkinnedMesh(g, furMaterial());
    s.bind(this.skeleton, new Matrix4()); s.boundingSphere = g.boundingSphere; s.castShadow = s.receiveShadow = true; s.raycast = () => {};
    return s;
  }
  private worn = '';
  setCollar(look: Look | null): void {
    const key = look ? look.c.join() : '';
    if (key === this.worn) return;
    this.worn = key;
    if (this.collar) { this.root.remove(this.collar); this.collar = null; }
    if (look) { this.collar = this.skin(collarGeometry(look)); this.collar.castShadow = false; this.collar.visible = !this.level; this.root.add(this.collar); }
  }
  setCoat(coat: string): void { this.near.geometry = coatGeometry(coat, 0); this.far.geometry = coatGeometry(coat, 1); }
  setDetail(level: 0 | 1): void { if (level === this.level) return; this.level = level; this.near.visible = !level; this.far.visible = !!level; if (this.collar) this.collar.visible = !level; }

  play(anim: CatAnim, fade = 0.45): void {
    if (anim === this.anim) return;
    // Going between standing and lying takes a moment; a jump does not wait.
    this.from.set(this.pose); this.fade = fade > 0 ? 0 : 1; this.fadeFor = Math.max(0.01, anim === 'jump' ? 0.1 : anim === 'curl' || this.anim === 'curl' || anim === 'sprawl' || this.anim === 'sprawl' ? fade * 2 : fade);
    this.anim = anim; this.ctx.t = 0;
  }
  /** 0..1 through a jump. */
  setPart(part: number): void { this.ctx.part = part; }
  /** Which side it leans, paws or wraps its tail to: 1 is its own left. */
  setSide(s: 1 | -1): void { this.ctx.side = s; }
  /** Tail up on the move; paws together on a rail. */
  setManner(hello: boolean, slim: boolean): void { this.ctx.hello = hello; this.ctx.slim = slim; }
  setSpeed(s: number): void { this.ctx.speed = s; }
  private beats = [...beatOf(0)];
  lookAt(p: Vector3 | null): void { this.target = p; }

  update(dt: number): void {
    // Far cats move less often. Nobody can tell from there.
    if (this.level) { this.lag += dt; if (this.lag < 0.05) return; dt = this.lag; this.lag = 0; }
    const c = this.ctx, p = this.pose;
    c.t += dt; c.now += dt; c.calm = this.calm;
    catPose(p, this.anim, c);
    this.look(dt); this.step(dt);
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / this.fadeFor); const e = 1 - this.fade * this.fade * (3 - 2 * this.fade); if (e > 0) for (let i = 0; i < SIZE; i++) p[i] += (this.from[i] - p[i]) * e; }
    this.face(dt);
    this.apply();
  }

  /** Eyes blink, slowly when content; ears turn to small sounds. */
  private face(dt: number): void {
    const p = this.pose;
    this.blink -= dt; if (this.blink < -0.24) this.blink = 1.6 + ((Math.sin(this.ctx.now * 91.7) + 1) * 2.4);
    if (this.blink < 0) { const b = Math.sin(Math.min(1, -this.blink / 0.24) * Math.PI); p[Q.lid] = Math.max(p[Q.lid], b); }
    this.twitch -= dt; if (this.twitch < -0.3) this.twitch = 2 + ((Math.sin(this.ctx.now * 57.3) + 1) * 3);
    const t = this.twitch < 0 ? Math.sin(-this.twitch / 0.3 * Math.PI) : 0, one = Math.sin(this.ctx.now * 3.1) > 0 ? 0 : 1;
    this.ears[one] = t * 0.4; this.ears[1 - one] = 0;
  }
  private look(dt: number): void {
    let yaw = 0, pitch = 0;
    const asleep = this.pose[Q.lid] > 0.8 && (this.anim === 'curl' || this.anim === 'sprawl');
    if (this.target && !asleep && this.anim !== 'groom' && this.anim !== 'eat') {
      this.root.updateWorldMatrix(true, false); this.root.worldToLocal(v.copy(this.target)).sub(this.world[B.head].p); yaw = Math.atan2(v.x, v.z);
      if (Math.abs(yaw) > 2) yaw = 0; else { pitch = Math.max(-0.7, Math.min(0.75, Math.atan2(v.y, Math.hypot(v.x, v.z)))); yaw = Math.max(-1.15, Math.min(1.15, yaw)); }
    }
    const e = 1 - Math.exp(-dt * 5), g = this.gaze, on = this.target ? 1 : 0; g.yaw += (yaw - g.yaw) * e; g.pitch += (pitch - g.pitch) * e;
    if (Math.abs(g.yaw) + Math.abs(g.pitch) > 0.005) { this.pose[Q.hyaw] = this.pose[Q.hyaw] * (1 - on) + g.yaw * 0.72; this.pose[Q.ny] += g.yaw * 0.28; this.pose[Q.hp] = this.pose[Q.hp] * (1 - 0.7 * on) + g.pitch * 0.85; }
  }

  /**
   * Feet are planted in the world the root moves through and only leave the ground to step, so
   * nothing slides, however the cat turns.
   */
  private step(dt: number): void {
    const o = this.root, l = this.last, h = o.rotation.y, moving = this.anim === 'walk' || this.anim === 'trot';
    const dx = o.position.x - l.x, dz = o.position.z - l.z, dh = Math.atan2(Math.sin(h - l.h), Math.cos(h - l.h)), dist = Math.hypot(dx, dz) / this.size;
    const fresh = !l.set || dist > 0.25; l.x = o.position.x; l.z = o.position.z; l.h = h; l.set = true;
    this.going += Math.sign((moving ? 1 : 0) - this.going) * Math.min(dt * 5, Math.abs((moving ? 1 : 0) - this.going));
    const speed = Math.max(this.ctx.speed, 0.25), { length, down } = strideOf(speed), ahead = length * down / 2, c = Math.cos(h), s = Math.sin(h);
    if (this.going <= 0 || fresh) {
      this.feet.forEach((f, i) => { const x = this.pose[Q.paw + i * PAW] * this.size, z = this.pose[Q.paw + i * PAW + 2] * this.size; f.at.set(o.position.x + c * x + s * z, 0, o.position.z - s * x + c * z); f.lift.copy(f.at); f.up = false; });
      if (this.going <= 0) return;
    }
    this.way += (dist + Math.abs(dh) * 0.13) / length;
    // From a walk to a trot each foot shifts its turn over a step or two. All at once, and the legs would skip.
    beatOf(speed).forEach((b, i) => { const gap = b - this.beats[i]; this.beats[i] += (gap - Math.round(gap)) * Math.min(1, dt * 6); });
    const { beats } = this;
    gait(this.pose, this.way, speed, this.going);
    this.feet.forEach((f, i) => {
      const t = this.way + beats[i], u = t - Math.floor(t), at = Q.paw + i * PAW, hx = HOME[i][0] * 0.8, hz = HOME[i][1];
      const inX = (px: number, pz: number) => (c * (px - o.position.x) - s * (pz - o.position.z)) / this.size, inZ = (px: number, pz: number) => (s * (px - o.position.x) + c * (pz - o.position.z)) / this.size;
      let x = 0, y = 0, z = 0, lean = 0;
      if (u < down) {
        if (f.up) { f.up = false; const lx = hx * this.size, lz = (hz + ahead) * this.size; f.at.set(o.position.x + c * lx + s * lz, 0, o.position.z - s * lx + c * lz); }
        x = inX(f.at.x, f.at.z); z = inZ(f.at.x, f.at.z);
        // Left behind by a sharp turn or a stop: let it catch up rather than stretch.
        const off = Math.hypot(x - hx, z - hz); if (off > 0.16) { const b = 0.16 / off; x = hx + (x - hx) * b; z = hz + (z - hz) * b; f.at.set(o.position.x + (c * x + s * z) * this.size, 0, o.position.z + (-s * x + c * z) * this.size); }
        lean = Math.max(0, hz - z) * 3.2;
      } else {
        if (!f.up) { f.up = true; f.lift.copy(f.at); }
        const e0 = (u - down) / (1 - down), e = e0 * e0 * (3 - 2 * e0), ax = inX(f.lift.x, f.lift.z), az = inZ(f.lift.x, f.lift.z);
        x = ax + (hx - ax) * e; z = az + (hz + ahead - az) * e; y = Math.sin(e0 * Math.PI) * (0.026 + 0.018 * Math.min(1, speed)); lean = Math.sin(e0 * Math.PI) * 0.75 + (1 - e0) * 0.3;
      }
      const g = this.going, p = this.pose, toe = -lean * 0.9;
      p[at] += (x - p[at]) * g; p[at + 1] += y * g; p[at + 2] += (z - p[at + 2]) * g; p[at + 3] += (lean - p[at + 3]) * g; p[at + 4] += (toe - p[at + 4]) * g;
    });
  }

  /* ---------- From numbers to bones ---------- */
  private turn(i: number, local: Quaternion): void { const b = this.bones[i], up = this.world[i], par = b.parent instanceof Bone ? this.world[BONES.indexOf(b.parent.name as BoneId)] : null; b.quaternion.copy(local); if (par) { up.q.copy(par.q).multiply(local); up.p.copy(b.position).applyQuaternion(par.q).add(par.p); } else { up.q.copy(local); up.p.copy(b.position); } }
  private aim(i: number, want: Quaternion): void { const b = this.bones[i], par = this.world[BONES.indexOf((b.parent as Bone).name as BoneId)]; this.turn(i, r.copy(par.q).invert().multiply(want).clone()); }
  private apply(): void {
    const p = this.pose, spin = (x: number, y: number, z: number) => q.setFromAxisAngle(Y, y).multiply(r.setFromAxisAngle(X, x)).multiply(r.setFromAxisAngle(Z, z));
    this.bones[B.hips].position.set(p[Q.hx], p[Q.hy], p[Q.hz]);
    this.turn(B.hips, spin(-p[Q.pitch], p[Q.yaw], p[Q.roll]));
    let yaw = p[Q.yaw];
    for (let i = 0; i < 4; i++) { this.turn(B.s1 + i, spin(-p[Q.sp + i], p[Q.sy + i], 0)); yaw += p[Q.sy + i]; }
    this.turn(B.neck, spin(-p[Q.np], p[Q.ny], 0)); yaw += p[Q.ny];
    // The head is held from the horizon, not from the neck: that is what makes it a cat.
    this.aim(B.head, spin(-p[Q.hp], yaw + p[Q.hyaw], p[Q.hr]).clone());
    // So is the tail: each part is measured from the horizon too, or a sitting cat would sweep the sky.
    for (let i = 0, up = 0, round = -p[Q.yaw]; i < TAIL; i++) { up += p[Q.tp + i]; round += p[Q.ty + i]; this.aim(B.t0 + i, spin(up, -round, 0).clone()); }
    LEGS.forEach((l, i) => this.leg(l, i));
    const shut = Math.max(0, Math.min(1, (p[Q.lid] - 0.72) / 0.2));
    for (const [n, s] of [[0, 1], [1, -1]]) {
      this.turn(B.earL + n, spin(-p[Q.back] * 0.9 - this.ears[n] * 0.5, s * (p[Q.back] * 0.5 + this.ears[n]), -s * p[Q.out]));
      this.turn(B.lidL + n, spin(-1.2 + 1.36 * p[Q.lid], 0, 0)); this.turn(B.underL + n, spin(1.15 - 1.02 * Math.max(p[Q.under] * 0.75, shut), 0, 0));
      // A shut eye sinks back a little, so nothing shows through the lids.
      this.bones[B.eyeL + n].position.set(s * EYE.x - AT.head[0], EYE.y - AT.head[1], EYE.z - AT.head[2] - 0.004 * shut);
      this.narrow(this.bones[B.pupilL + n], s, 0.42 + 0.58 * p[Q.pupil], 0.8 + 0.2 * p[Q.pupil]);
    }
  }
  /** Pupils are shallow caps. A narrow one must come forward a hair, or its edge would sink into the eye. */
  private narrow(b: Bone, s: number, x: number, y: number): void {
    const flat = 0.5, edge = Math.sin(PUPIL), rim = Math.cos(PUPIL) * flat, out = Math.max(Math.sqrt(1 - (edge * x) ** 2) - rim, Math.sqrt(1 - (edge * y) ** 2) - rim, 1 - flat) * EYE.r;
    b.scale.set(x, y, flat); b.quaternion.copy(EYE_TURN[s > 0 ? 0 : 1]); b.position.set(0, 0, out + 0.0003).applyQuaternion(b.quaternion);
  }
  private leg(l: Leg, i: number): void {
    const p = this.pose, at = Q.paw + i * PAW, body = this.world[l.front ? B.chest : B.hips], [a, b, c, d] = l.bones;
    const top = this.bones[a].position.copy(l.hip); if (l.front) top.y -= p[Q.drop];
    const hip = w.copy(top).applyQuaternion(body.q).add(body.p);
    // Ankle: above the paw, leaning by as much as asked.
    v.copy(l.ankle).applyAxisAngle(X, p[at + 3] * 1); v.x += p[at]; v.y += p[at + 1]; v.z += p[at + 2];
    k.subVectors(v, hip); const far = Math.max(0.03, Math.min(k.length(), (l.upper + l.lower) * 0.997)); k.normalize();
    const along = (l.upper * l.upper - l.lower * l.lower + far * far) / (2 * far), out = Math.sqrt(Math.max(0, l.upper * l.upper - along * along));
    elbow.set(0, l.front ? -0.12 : 0.25, l.pole).applyQuaternion(body.q); elbow.addScaledVector(k, -elbow.dot(k)).normalize();
    side.crossVectors(elbow, k).normalize(); if (side.dot(third.copy(X).applyQuaternion(body.q)) < 0) side.negate();
    const kx = k.x, ky = k.y, kz = k.z, ex = elbow.x, ey = elbow.y, ez = elbow.z, dir = v.set(kx * along + ex * out, ky * along + ey * out, kz * along + ez * out);
    const upx = dir.x, upy = dir.y, upz = dir.z; dir.normalize();
    this.aim(a, basis(dir, q).multiply(l.up).clone());
    dir.set(kx * far - upx, ky * far - upy, kz * far - upz).normalize();
    this.aim(b, basis(dir, q).multiply(l.low).clone());
    // The turn of the whole paw follows the leg's own plane, flat to the floor.
    const flat = Math.atan2(-side.z, side.x) * 0.6;
    this.aim(c, q.setFromAxisAngle(Y, flat).multiply(r.setFromAxisAngle(X, p[at + 3])).clone());
    this.aim(d, q.setFromAxisAngle(Y, flat).multiply(r.setFromAxisAngle(X, -p[at + 4])).clone());
  }

  /** Where the head is, in the parent's space. */
  headAt(out: Vector3): Vector3 { return out.copy(this.world[B.head].p).multiplyScalar(this.size).applyAxisAngle(Y, this.root.rotation.y).add(this.root.position); }
  /** The cat as it is now, as plain meshes, for a portrait. */
  still(): Object3D {
    const g = new Group(); this.root.updateMatrixWorld(true);
    for (const s of [this.near, this.collar]) if (s) {
      const geo = s.geometry.clone(), pos = geo.getAttribute('position').clone(), nrm = geo.getAttribute('normal').clone(), a = new Vector3(), b = new Vector3(), rest = s.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) { a.fromBufferAttribute(rest, i); b.fromBufferAttribute(nrm, i).multiplyScalar(0.001).add(a); s.applyBoneTransform(i, a); s.applyBoneTransform(i, b); pos.setXYZ(i, a.x, a.y, a.z); b.sub(a).normalize(); nrm.setXYZ(i, b.x, b.y, b.z); }
      geo.setAttribute('position', pos); geo.setAttribute('normal', nrm); geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight'); geo.boundingSphere = null;
      const o = new Mesh(geo, furMaterial()); o.castShadow = o.receiveShadow = true; g.add(o);
    }
    g.scale.setScalar(this.size);
    return g;
  }
  dispose(): void { this.skeleton.dispose(); this.root.removeFromParent(); this.root.clear(); }
}
