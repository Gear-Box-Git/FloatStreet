import { CapsuleGeometry, Group, Mesh, MeshBasicMaterial, Quaternion, SkinnedMesh, Sphere, Vector3, type Bone, type Intersection, type Object3D, type Raycaster, type Skeleton } from 'three';
import type { ArtService, Surface } from '@/art/contracts';
import type { Resident } from '@/core/types';
import { hash } from '@/core/util';
import { look } from '@/data/palette';
import type { Anim, CharacterView, Mood } from './contracts';
import { CANE, canShelter, knownAnim, pose, PROPS, shelter, type Ctx, type Posture, type Prop } from './anim/clips';
import { Face } from './anim/face';
import { Poser, type Side } from './anim/poser';
import { CHAIR_SEAT, CHAIR_Z } from './geom/chair';
import { TAGS, type Tag } from './geom/person';
import { B, makeSkeleton, WHEEL, CASTER } from './geom/rig';
import { simplify } from './geom/simple';
import { step } from './geom/vec';
import { farMaterial, peopleMaterial, type PeopleSurface } from './materials';
import { makeProp } from './props';
import { borrow, giveBack, looksKey, type Shared } from './workshop';

const proxyG = new CapsuleGeometry(0.27, 1.15, 2, 8), proxyM = new MeshBasicMaterial({ visible: false });
const v = new Vector3(), w = new Vector3(), q = new Quaternion(), noCast = () => {};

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
  private poser!: Poser; private from!: Poser; private fade = 1; private fadeFor = 0.3; private anim: Anim = 'idle'; private asked = 'idle'; private t = 0; private now = 0;
  private face: Face; private seed: number; private target: Vector3 | null = null; private gaze = { yaw: 0, pitch: 0 }; private speed = 0; private want = 0; private way = 0; private spin = 0;
  private props = new Group(); private held: { o: Object3D; side: Side; id: Prop }[] = []; private proxy = new Mesh(proxyG, proxyM); private resident!: Resident; private bounds = new Sphere(new Vector3(0, 0.9, 0), 1.5);
  private smile = 0;

  constructor(private art: ArtService, r: Resident) {
    this.seed = (hash(r.id) % 1000) / 1000; this.now = this.seed * 20; this.way = this.seed; this.face = new Face(this.seed);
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
      const was = this.poser; this.poser = new Poser(built.m, built.rig); this.from = new Poser(built.m, built.rig); if (was) this.poser.copy(was);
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

  play(anim: string, fade = 0.35): void {
    if (anim === this.asked) return; const next = knownAnim(anim); this.asked = anim; if (next === this.anim) return;
    this.anim = next; this.t = 0; this.begin(fade); this.holdProps();
  }
  /** Start easing from wherever the body is now. */
  private begin(fade: number): void { this.from.copy(this.poser); this.fade = fade > 0 ? 0 : 1; this.fadeFor = Math.max(0.01, fade); }
  setSeated(on: boolean, height = 0.45): void { this.seat = height; if (on !== this.seated) { this.seated = on; this.begin(0.4); } }
  setMood(m: Mood): void { this.face.mood = m; }
  /** A brief delighted look, for example at a new coat. */
  delight(seconds = 1.6): void { this.smile = seconds; }
  lookAt(p: Vector3 | null): void { this.target = p; }
  setTalking(on: boolean): void { this.face.talking = on; }
  setSpeed(x: number): void { this.want = x; }
  /** Out in the rain: an umbrella goes up whenever there is a hand for it. On a wheelchair it is strapped to the back. */
  setRain(on: boolean): void { if (on !== this.rained) { this.rained = on; this.begin(0.5); this.holdProps(); } }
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
    this.props.clear(); const cane = this.resident.aids.find((a) => a.def === 'aid-cane'), list: [Prop, Side][] = [...(PROPS[this.anim] ?? [])]; if (cane && !list.length && this.posture === 'stand') list.push(['cane', 'R']);
    if (this.sheltered) list.push(['umbrella', 'L']);
    this.held = list.map(([id, side]) => { const o = makeProp(this.art, id, id === 'cane' ? cane!.look : id === 'umbrella' ? look(UMBRELLAS[Math.floor(this.seed * UMBRELLAS.length)], 'cream', 'oak') : undefined, id === 'cane' ? this.poser.m.k * (CANE / 0.86) : id === 'umbrella' ? Math.max(0.78, this.poser.m.k) : 1); this.props.add(o); return { o, side, id }; });
  }

  update(dt: number): void {
    if (this.level) { this.lag += dt; if (this.lag < 0.05) return; dt = this.lag; this.lag = 0; }
    this.now += dt; this.t += dt; this.speed += (this.want - this.speed) * Math.min(1, dt * 9); if (Math.abs(this.want) < 0.01 && Math.abs(this.speed) < 0.03) this.speed = 0; this.way += this.speed * dt;
    const { m } = this.poser, caneOn = this.resident.aids.some((a) => a.def === 'aid-cane'), posture = this.posture, moving = this.speed > 0.06;
    const anim: Anim = this.anim === 'walk' && !moving && posture === 'stand' ? 'idle' : this.anim, c: Ctx = { m, t: this.t, now: this.now, seed: this.seed, speed: this.speed, way: this.way, walk: this.resident.walk, posture, seat: this.seat, cane: caneOn, elder: m.elder, child: m.child };
    if (caneOn && !this.held.length && posture === 'stand') this.holdProps();
    pose(this.poser, anim, c); if (this.sheltered && !this.wheels) shelter(this.poser, c); this.look(dt);
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / this.fadeFor); const k = 1 - step(0, 1, this.fade); this.poser.toward(this.from, k); }
    const p = this.poser, f = this.face; f.asleep = this.anim === 'sleep'; f.laugh = this.anim === 'laugh'; if (this.smile > 0) this.smile -= dt; const mood = f.mood; if (this.smile > 0) f.mood = 'happy'; f.update(dt); f.mood = mood;
    p.turn('jaw', f.jaw * 0.42);
    this.spin += (this.speed * dt) / WHEEL.r; p.turn('wheelL', this.spin).turn('wheelR', this.spin).turn('castL', (this.spin * WHEEL.r) / CASTER.r).turn('castR', (this.spin * WHEEL.r) / CASTER.r);
    p.apply(this.bones);
    if (!this.level) for (const x of this.meshes) if (x.morphTargetInfluences) f.weights.forEach((y, i) => { x.morphTargetInfluences![i] = y; });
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
    const held = this.target && this.anim !== 'sleep'; if (held || Math.abs(g.yaw) + Math.abs(g.pitch) > 0.01) { if (this.target) { p.turn('head', 0).turn('neck', 0); } p.head(g.pitch * 0.75, g.yaw * 0.78, g.yaw * 0.06); }
    const [dx, dy] = this.face.dart, close = this.target ? 0.35 : 1, ex = (this.target ? Math.max(-0.42, Math.min(0.42, yaw - g.yaw * 0.78)) : 0) + dx * close, ey = (this.target ? Math.max(-0.3, Math.min(0.3, pitch - g.pitch * 0.75)) : 0) + dy * close; p.turn('eyeL', ey, ex).turn('eyeR', ey, ex);
  }
  /** What a ray hits, down to the piece of clothing. For the dressing room only; it is slow. */
  touchPart(ray: Raycaster): { tag: Tag; slot: 0 | 1 | 2 } | null {
    const hits: Intersection[] = []; for (const m of this.meshes) SkinnedMesh.prototype.raycast.call(m, ray, hits); hits.sort((a, b) => a.distance - b.distance); const h = hits[0]; if (!h || h.faceIndex == null) return null;
    const t = ((h.object as Mesh).geometry.userData.tags as Uint8Array)[h.faceIndex], slot = t & 3; return { tag: TAGS[t >> 2], slot: (slot === 3 ? 0 : slot) as 0 | 1 | 2 };
  }
  bone(name: string): Bone { return this.bones[B[name]]; }
  /** The same person seen in a mirror: shares bones and meshes, drawn through `matrix`. */
  reflection(): Group { const g = new Group(); for (const m of this.meshes) { const c = new SkinnedMesh(m.geometry, m.material); c.bindMode = 'detached'; c.bind(this.skeleton, m.bindMatrix); c.morphTargetInfluences = m.morphTargetInfluences; c.boundingSphere = this.bounds; c.raycast = noCast; g.add(c); } return g; }
  dispose(): void { giveBack(this.key); this.skeleton.dispose(); this.root.removeFromParent(); this.root.clear(); }
}
