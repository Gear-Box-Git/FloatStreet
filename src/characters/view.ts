import { CapsuleGeometry, Group, Mesh, MeshBasicMaterial, Quaternion, SkinnedMesh, Sphere, Vector3, type Bone, type Intersection, type Object3D, type Raycaster, type Skeleton } from 'three';
import type { ArtService, Surface } from '@/art/contracts';
import type { Resident } from '@/core/types';
import { hash } from '@/core/util';
import { look } from '@/data/palette';
import type { Anim, CharacterView, Mood } from './contracts';
import { cadence, CANE, canShelter, going, knownAnim, PROPS, PUSH, shelter, still, type Ctx, type Posture, type Prop } from './anim/clips';
import { Face } from './anim/face';
import { Poser, type Side } from './anim/poser';
import { Settle } from './anim/settle';
import { CHAIR_SEAT, CHAIR_Z } from './geom/chair';
import { TAGS, type Tag } from './geom/person';
import { B, BONE_NAMES, makeSkeleton, WHEEL, CASTER } from './geom/rig';
import { simplify } from './geom/simple';
import { step } from './geom/vec';
import { farMaterial, peopleMaterial, type PeopleSurface } from './materials';
import { makeProp } from './props';
import { borrow, giveBack, looksKey, type Shared } from './workshop';

const proxyG = new CapsuleGeometry(0.27, 1.15, 2, 8), proxyM = new MeshBasicMaterial({ visible: false });
const v = new Vector3(), w = new Vector3(), q = new Quaternion(), level = new Quaternion(), noCast = () => {};

const UMBRELLAS = ['red', 'navy', 'sun', 'teal', 'coral', 'lilac', 'fern'];
/** Quick and one-sided: true only when nothing about them can have changed. */
export const sameLooks = (a: Resident, b: Resident): boolean => a === b || (a.body === b.body && a.hair === b.hair && a.beard === b.beard && a.aids === b.aids && a.outfits === b.outfits && a.wearing === b.wearing);

export class Person implements CharacterView {
  readonly root = new Group();
  headHeight = 1.6;
  /** Height of the seat above the floor, so feet find it. */
  seat = 0.45; seated = false;
  /** Only the simple body moves less often. */
  private level: 0 | 1 = 0; private lag = 0;
  private key = ''; private shared!: Shared; private body = new Group(); private bones: Bone[] = []; private skeleton!: Skeleton; private meshes: SkinnedMesh[] = []; private low: SkinnedMesh | null = null;
  private poser!: Poser; /** The same body on the move, mixed in as it sets off and out as it stops. */ private mover!: Poser; private settle = new Settle(BONE_NAMES.length); private anim: Anim = 'idle'; private asked = 'idle'; private t = 0; private now = 0;
  private face: Face; private seed: number; private target: Vector3 | null = null; private gaze = { yaw: 0, pitch: 0 }; private speed = 0; private want = 0; private turn = 0; private wantTurn = 0; private steps = 0; private gait = 0; private swing = 0; private afoot = false; private spin = [0, 0]; private bow = 0; private heed = 0;
  private props = new Group(); private held: { o: Object3D; side: Side; id: Prop; /** Things come to hand and are put away over a moment. */ size: number; full: number }[] = []; private dropped: { o: Object3D; size: number; full: number }[] = []; private proxy = new Mesh(proxyG, proxyM); private resident!: Resident; private bounds = new Sphere(new Vector3(0, 0.9, 0), 1.5);
  private smile = 0;

  constructor(private art: ArtService, r: Resident) {
    this.seed = (hash(r.id) % 1000) / 1000; this.now = this.seed * 20; this.steps = this.seed; this.face = new Face(this.seed);
    this.root.name = `person ${r.id}`; this.root.userData.pick = { kind: 'actor', id: r.id }; this.root.add(this.body, this.props, this.proxy); this.setResident(r); this.update(0);
  }
  private get posture(): Posture { return this.wheels ? 'chair' : this.anim === 'sleep' ? 'lie' : this.anim.startsWith('sit') || this.seated ? 'sit' : 'stand'; }
  private get wheels(): boolean { return this.resident.aids.some((a) => a.def === 'aid-wheelchair'); }

  setResident(r: Resident): void {
    const was = this.resident; this.resident = r;
    // Needs change all the time and looks hardly ever, so do not spell out the looks to find that out.
    if (was && sameLooks(was, r)) return; const key = looksKey(r); if (key === this.key) return;
    const old = this.key; this.shared = borrow(r, key); this.key = key; const { built } = this.shared, sameRig = this.poser && JSON.stringify(this.poser.m) === JSON.stringify(built.m);
    if (!sameRig) {
      this.body.clear(); this.skeleton?.dispose(); const s = makeSkeleton(built.rig); this.bones = s.bones; this.skeleton = s.skeleton; this.body.add(...s.roots);
      const was = this.poser; this.poser = new Poser(built.m, built.rig); this.mover = new Poser(built.m, built.rig); if (was) this.poser.copy(was);
    } else for (const m of this.meshes) this.body.remove(m);
    this.headHeight = r.aids.some((a) => a.def === 'aid-wheelchair') ? CHAIR_SEAT + built.m.seat + built.m.S - built.m.hip[1] : built.m.S;
    if (this.low) { this.body.remove(this.low); this.low = null; }
    this.meshes = built.parts.map((p) => {
      const [kind, name] = p.key.split(':'), [surf, print] = name.split('|'), m = new SkinnedMesh(p.geometry, kind === 'people' ? peopleMaterial(name as PeopleSurface) : this.art.material(surf as Surface, print || null));
      this.dress(m); m.castShadow = name !== 'eyes'; return m;
    });
    this.setDetail(this.level); if (old) giveBack(old);
    const chair = this.wheels; this.proxy.scale.setScalar(built.m.S / 1.7); this.proxy.position.y = (chair ? 0.68 : 0.85) * (built.m.S / 1.7);
    if (this.poser) this.poser.apply(this.bones);
  }
  private dress(m: SkinnedMesh): void { m.bind(this.skeleton, this.root.matrixWorld.clone().identity()); m.boundingSphere = this.bounds; m.receiveShadow = true; m.raycast = noCast; this.body.add(m); if (m.morphTargetInfluences) this.face.weights.forEach((x, i) => { m.morphTargetInfluences![i] = x; }); }

  play(anim: string, fade = 0.6): void {
    if (anim === this.asked) return; const next = knownAnim(anim); this.asked = anim; if (next === this.anim) return;
    // Walking is mixed in by how fast they are really going, so for the rest of the body it is standing at ease.
    const rest = (a: Anim) => (a === 'walk' ? 'idle' : a), was = this.posture, before = this.anim, same = rest(next) === rest(before); this.anim = next;
    if (!same) { this.t = 0; this.change(was, fade > 0 && (before === 'swim' || next === 'swim') ? 1 : fade); } this.holdProps();
  }
  /** Ease from wherever the body is now into what it does next. Lying down takes longer than lifting a hand. */
  private change(was: Posture, fade: number): void {
    const now = this.posture; if (fade <= 0) { this.settle.begin(0); this.bow = 0; return; } if (now === was) { this.settle.begin(fade); return; }
    this.settle.begin(now === 'lie' || was === 'lie' ? Math.max(fade, 1.15) : Math.max(fade, 0.8)); this.bow = now !== 'lie' && was !== 'lie' ? 1 : 0;
  }
  setSeated(on: boolean, height = 0.45): void { this.seat = height; if (on !== this.seated) { const was = this.posture; this.seated = on; if (this.posture !== was) this.change(was, 0.8); } }
  /** The root has been put higher or lower because it is measured from a seat now, not because they moved. */
  hop(y: number): void { this.settle.hop(y); this.settle.begin(this.posture === 'lie' ? 1.15 : 0.8); }
  setMood(m: Mood): void { this.face.mood = m; }
  /** A brief delighted look, for example at a new coat. */
  delight(seconds = 1.6): void { this.smile = seconds; }
  lookAt(p: Vector3 | null): void { this.target = p; }
  setTalking(on: boolean): void { this.face.talking = on; }
  /** Metres a second, backwards below nought, and radians a second while turning. */
  setSpeed(x: number, turn = 0): void { this.want = x; this.wantTurn = turn; }
  /** Out in the rain: an umbrella goes up whenever there is a hand for it. On a wheelchair it is strapped to the back. */
  setRain(on: boolean): void { if (on !== this.rained) { this.rained = on; this.settle.begin(0.5); this.holdProps(); } }
  private rained = false;
  private get sheltered(): boolean { return this.rained && this.posture !== 'lie' && (this.wheels || (this.posture === 'stand' && canShelter(this.anim))); }
  /** In the harbour the simple body casts the shadow and appears in the water while the camera sees the full one. */
  standIn(layers: { eye: number; others: number[] }): void { this.split = layers; this.setDetail(this.level); }
  private split: { eye: number; others: number[] } | null = null;
  setDetail(level: 0 | 1): void {
    const { split } = this; this.level = level; if ((level || split) && !this.low) { this.shared.simple ??= simplify(this.shared.built.parts, this.shared.built.m.chin[1]); this.low = new SkinnedMesh(this.shared.simple, farMaterial()); this.dress(this.low); this.low.castShadow = true; }
    for (const m of this.meshes) m.visible = !level; this.props.visible = !level;
    if (split) { this.low!.layers.disableAll(); for (const l of level ? [0] : split.others) this.low!.layers.enable(l); for (const m of this.meshes) m.layers.set(split.eye); } else if (this.low) this.low.visible = !!level;
  }
  private holdProps(): void {
    const cane = this.resident.aids.find((a) => a.def === 'aid-cane'), list: [Prop, Side][] = [...(PROPS[this.anim] ?? [])]; if (cane && !list.length && this.posture === 'stand') list.push(['cane', 'R']);
    if (this.sheltered) list.push(['umbrella', 'L']);
    const had = this.held; this.held = list.map(([id, side]) => {
      const kept = had.findIndex((h) => h.id === id && h.side === side); if (kept >= 0) return had.splice(kept, 1)[0];
      const o = makeProp(this.art, id, id === 'cane' ? cane!.look : id === 'umbrella' ? look(UMBRELLAS[Math.floor(this.seed * UMBRELLAS.length)], 'cream', 'oak') : undefined, id === 'cane' ? this.poser.m.k * (CANE / 0.86) : id === 'umbrella' ? Math.max(0.78, this.poser.m.k) : 1); this.props.add(o); return { o, side, id, size: this.now > this.seed * 20 ? 0 : 1, full: o.scale.x };
    });
    this.dropped.push(...had);
  }

  update(dt: number): void {
    if (this.level) { this.lag += dt; if (this.lag < 0.05) return; dt = this.lag; this.lag = 0; }
    this.now += dt; this.t += dt; const quick = 1 - Math.exp(-dt * 14); this.speed += (this.want - this.speed) * quick; this.turn += (this.wantTurn - this.turn) * quick;
    const { m } = this.poser, caneOn = this.resident.aids.some((a) => a.def === 'aid-cane'), posture = this.posture, chair = posture === 'chair', pace = Math.abs(this.speed), round = Math.abs(this.turn);
    // Easier to keep going than to set off, so nobody dithers between the two.
    const able = posture === 'stand' || chair, was = this.afoot; this.afoot = able && (was ? pace > 0.05 || round > 0.35 : pace > 0.09 || round > 0.8);
    if (this.afoot && !was && this.gait < 0.05) this.steps = Math.floor(this.steps) + (this.turn > 0 || (this.turn === 0 && this.seed > 0.5) ? 0.39 : 0.89);
    this.gait = Math.max(0, Math.min(1, this.gait + dt * (this.afoot ? 6.5 : able ? -4 : -9)));
    const arms = this.afoot && (this.anim === 'idle' || this.anim === 'walk' || this.anim === 'carry' || this.anim === 'lantern' || chair || pace > 0.3); this.swing = Math.max(0, Math.min(1, this.swing + dt * (arms ? 5 : -3)));
    this.steps += dt * (chair ? Math.hypot(this.speed, this.turn * WHEEL.x) / PUSH : cadence(m, pace, this.turn, m.elder)) * (this.speed < -0.02 ? -1 : 1);
    const c: Ctx = { m, t: this.t, now: this.now, seed: this.seed, speed: this.speed, turn: this.turn, step: this.steps, way: 0, walk: this.resident.walk, posture, seat: this.seat, cane: caneOn, elder: m.elder, child: m.child };
    if (caneOn && !this.held.length && posture === 'stand') this.holdProps();
    still(this.poser, this.anim, c);
    if (this.gait > 0 && able) {
      // Shuffling round in the middle of a chat moves the feet, not the hands.
      going(this.mover, this.anim, c); this.poser.toward(this.mover, step(0, 1, this.gait), step(0, 1, Math.min(this.swing, this.gait)));
    }
    if (this.bow > 0) { this.bow = Math.max(0, this.bow - dt / 0.85); this.poser.back(0.42 * Math.sin(this.bow * Math.PI)); this.poser.head(-0.2 * Math.sin(this.bow * Math.PI)); }
    if (this.sheltered && !this.wheels) shelter(this.poser, c); this.look(dt); this.settle.apply(this.poser, dt);
    const p = this.poser, f = this.face; f.asleep = this.anim === 'sleep'; f.laugh = this.anim === 'laugh'; if (this.smile > 0) this.smile -= dt; const mood = f.mood; if (this.smile > 0) f.mood = 'happy'; f.update(dt); f.mood = mood;
    p.turn('jaw', f.jaw * 0.42);
    this.spin.forEach((x, i) => { this.spin[i] = x + ((this.speed + (i ? 1 : -1) * this.turn * WHEEL.x) * dt) / WHEEL.r; }); const [sl, sr] = this.spin; p.turn('wheelL', sl).turn('wheelR', sr).turn('castL', (sl * WHEEL.r) / CASTER.r).turn('castR', (sr * WHEEL.r) / CASTER.r);
    p.apply(this.bones);
    if (!this.level) for (const x of this.meshes) if (x.morphTargetInfluences) f.weights.forEach((y, i) => { x.morphTargetInfluences![i] = y; });
    for (const h of this.held) if (h.size < 1) { h.size = Math.min(1, h.size + dt / 0.28); h.o.scale.setScalar(Math.max(0.001, h.full * step(0, 1, h.size))); }
    if (this.dropped.length) this.dropped = this.dropped.filter((h) => { h.size -= dt / 0.2; if (h.size <= 0) { this.props.remove(h.o); return false; } h.o.scale.setScalar(h.full * h.size); return true; });
    for (const h of this.held) {
      p.world(`hand${h.side}`, v, q); const s = h.side === 'L' ? 1 : -1; v.add(w.set(-s * 0.03, -m.hand * 0.52, 0.012).applyQuaternion(q)); h.o.position.copy(v); h.o.rotation.set(0, 0, 0);
      if (h.id === 'book') { h.o.position.x = 0; h.o.position.y += 0.03; h.o.rotation.x = 0.72; } else if (h.id === 'box' || h.id === 'squeezebox' || h.id === 'knitting') h.o.position.x = 0; else if (h.id === 'mug') h.o.rotation.set(-1.1 * step(m.chin[1] + p.hips.y - m.hip[1] - 0.16, m.chin[1] + p.hips.y - m.hip[1] - 0.02, v.y), Math.PI, 0); else if (h.id === 'spanner') h.o.quaternion.copy(q); else if (h.id === 'can') h.o.rotation.x = 0.5 * Math.max(0, Math.sin(this.t * 1.5)); else if (h.id === 'bowl') h.o.position.y += 0.02;
      if (h.id === 'umbrella') { if (this.wheels) h.o.position.set(0.12, this.headHeight - 0.34, CHAIR_Z - 0.2); h.o.rotation.set(0.05 * Math.sin(this.now * 1.3) + (this.wheels ? 0.16 : -0.02), 0, this.wheels ? 0.02 : 0.13 + 0.03 * Math.sin(this.now * 0.9)); }
      if (h.id === 'cane') { const lift = v.y - (CANE + 0.02) * m.k; if (lift < 0.12) h.o.position.y = Math.max(v.y - 0.02, CANE * m.k); }
    }
  }
  /** Eyes go first, then the head, then the neck: the order people do it in. */
  private look(dt: number): void {
    const p = this.poser, { m } = p; let yaw = 0, pitch = 0;
    if (this.target && this.anim !== 'sleep') {
      this.root.updateWorldMatrix(true, false); this.root.worldToLocal(v.copy(this.target)); p.world('chest', w, q); v.sub(w.set(0, m.chin[1] + p.hips.y - m.hip[1] + m.headH * 0.45, p.hips.z)); v.applyQuaternion(q.invert());
      yaw = Math.max(-1.25, Math.min(1.25, Math.atan2(v.x, v.z))); pitch = Math.max(-0.6, Math.min(0.7, -Math.atan2(v.y, Math.hypot(v.x, v.z)))); if (Math.abs(Math.atan2(v.x, v.z)) > 2.2) { yaw = pitch = 0; }
    }
    const k = 1 - Math.exp(-dt * 5), g = this.gaze; g.yaw += (yaw - g.yaw) * k; g.pitch += (pitch - g.pitch) * k;
    const held = this.target && this.anim !== 'sleep'; this.heed += ((held ? 1 : 0) - this.heed) * k; if (held || Math.abs(g.yaw) + Math.abs(g.pitch) > 0.01) { if (this.heed > 0.01) { p.q[B.head].slerp(level, this.heed); p.q[B.neck].slerp(level, this.heed); } p.head(g.pitch * 0.75, g.yaw * 0.78, g.yaw * 0.06); }
    const [dx, dy] = this.face.dart, close = this.target ? 0.35 : 1, ex = (this.target ? Math.max(-0.42, Math.min(0.42, yaw - g.yaw * 0.78)) : 0) + dx * close, ey = (this.target ? Math.max(-0.3, Math.min(0.3, pitch - g.pitch * 0.75)) : 0) + dy * close; p.turn('eyeL', ey, ex).turn('eyeR', ey, ex);
  }
  /** What a ray hits, down to the piece of clothing. For the dressing room only; it is slow. */
  touchPart(ray: Raycaster): { tag: Tag; slot: 0 | 1 | 2 } | null {
    const hits: Intersection[] = []; for (const m of this.meshes) SkinnedMesh.prototype.raycast.call(m, ray, hits); hits.sort((a, b) => a.distance - b.distance); const h = hits[0]; if (!h || h.faceIndex == null) return null;
    const t = ((h.object as Mesh).geometry.userData.tags as Uint8Array)[h.faceIndex], slot = t & 3; return { tag: TAGS[t >> 2], slot: (slot === 3 ? 0 : slot) as 0 | 1 | 2 };
  }
  /** Where their eyes are now, above the root: lower for somebody sitting or crouching. */
  get eyes(): number { this.poser.world('head', w, q); return w.y + this.poser.m.headH * 0.4; }
  /** Where a bone is, and how it is turned, above the root. */
  where(bone: string, at: Vector3, turn: Quaternion): void { this.poser.world(bone, at, turn); }
  bone(name: string): Bone { return this.bones[B[name]]; }
  /** The same person seen in a mirror: shares bones and meshes, drawn through `matrix`. */
  reflection(): Group { const g = new Group(); for (const m of this.meshes) { const c = new SkinnedMesh(m.geometry, m.material); c.bindMode = 'detached'; c.bind(this.skeleton, m.bindMatrix); c.morphTargetInfluences = m.morphTargetInfluences; c.boundingSphere = this.bounds; c.raycast = noCast; g.add(c); } return g; }
  dispose(): void { giveBack(this.key); this.skeleton.dispose(); this.root.removeFromParent(); this.root.clear(); }
}
