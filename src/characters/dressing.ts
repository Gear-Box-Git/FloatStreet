import { BufferAttribute, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Raycaster, Scene, Vector2, Vector3 } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { ArtService, Kit } from '@/art/contracts';
import type { Game } from '@/core/game';
import type { ClothingLayer, Resident } from '@/core/types';
import { look } from '@/data/palette';
import type { DressingRoom } from './contracts';
import { FACE_HANDLES, headSurf } from './geom/head';
import { outfitOf } from './geom/person';
import { B, makeRig, measure } from './geom/rig';
import { Person } from './view';
import { looksKey, ready } from './workshop';

const WALL = -1.45, GLASS = { w: 0.92, y0: 0.12, y1: 2.2 }, FOV = 26;
/** The tallest anybody gets, so that a view this size suits everyone. */
const TALL = 1.95;
type Focus = Parameters<DressingRoom['focus']>[0];

/** The room itself: teal wall, open wardrobes, a round rug, and a mirror that is really a window onto a second, back-to-front room. */
export function drawRoom(art: ArtService): Group {
  const k = art.kit(look('teal')), g = new Group(), teal = '#7fa5a4', white = 'white', half = GLASS.w / 2;
  const wall = (x0: number, x1: number, y0: number, y1: number) => k.box([x1 - x0, y1 - y0, 0.1], [(x0 + x1) / 2, (y0 + y1) / 2, WALL - 0.05], { surface: 'paint', colour: teal, round: 0 });
  wall(-6, -half, 0, 4.2); wall(half, 6, 0, 4.2); wall(-half, half, 0, GLASS.y0); wall(-half, half, GLASS.y1, 4.2);
  for (const s of [-1, 1]) k.box([6 - half - 0.05, 0.15, 0.03], [s * (3 + half / 2 + 0.03), 0.075, WALL + 0.015], { surface: 'paint', colour: white, round: 0.008 });
  k.box([12, 0.06, 12], [0, -0.03, 0], { surface: 'plank', colour: '#b98a5e', round: 0 });
  // Mirror frame
  const f = { surface: 'wood', colour: 'oak', round: 0.014 } as const, t = 0.07;
  for (const s of [-1, 1]) k.box([GLASS.y1 - GLASS.y0 + t * 2, t, 0.09], [s * (half + t / 2 - 0.005), (GLASS.y0 + GLASS.y1) / 2, WALL + 0.02], { ...f, rot: [0, 0, Math.PI / 2] });
  for (const y of [GLASS.y0 - t / 2 + 0.005, GLASS.y1 + t / 2 - 0.005]) k.box([GLASS.w + t * 2, t, 0.09], [0, y, WALL + 0.022], f);
  rug(k, 0); rug(k, 2 * WALL); k.box([12, 0.06, 4], [0, -0.032, WALL - 2.05], { surface: 'plank', colour: '#a87c54', round: 0 });
  for (const s of [-1, 1]) wardrobe(k, s);
  g.add(art.toObject(k.finish().parts)); return g;
}
function rug(k: Kit, z: number): void { k.lathe([[1.17, 0], [1.18, 0.006], [1.16, 0.016], [1.1, 0.022], [0, 0.022]], [0, 0, z], { surface: 'fabric', colour: 'chalk', sides: 64 }); k.lathe([[1.015, 0.021], [1.01, 0.0245], [0.985, 0.0245], [0.98, 0.021]], [0, 0, z], { surface: 'fabric', colour: 'mist', sides: 64 }); }
const HUNG = [['sun', 'sky', 'plum', 'teal', 'cream', 'coral', 'fern', 'navy'], ['sky', 'plum', 'lagoon', 'white', 'sun', 'rose', 'harbour', 'brick']], STACK = ['white', 'blue', 'coral', 'chalk'];
function wardrobe(k: Kit, s: number): void {
  const x = s * 1.62, w = 1.5, h = 2.42, d = 0.58, z = WALL + d / 2, p = { surface: 'paint', colour: 'white', round: 0.012 } as const, t = 0.05;
  k.box([w - 0.02, h - 0.04, 0.02], [x, h / 2, WALL + 0.02], { surface: 'wood', colour: '#a9764a', round: 0 });
  for (const e of [-1, 1]) k.box([t, h, d], [x + e * (w / 2 - t / 2), h / 2, z], p);
  for (const y of [0.05, 0.36, h - t / 2]) k.box([w - t * 2 + 0.01, t, d - 0.01], [x, y, z], p);
  k.cylinder(0.014, 0.014, w - t * 2, [x, 2.16, z + 0.02], { surface: 'chrome', colour: 'pebble', rot: [0, 0, Math.PI / 2] });
  HUNG[s < 0 ? 0 : 1].forEach((c, i, all) => {
    // Clothes seen edge on: a shoulder, a body that hangs, and the hook above.
    const gx = x - w / 2 + 0.16 + (i / (all.length - 1)) * (w - 0.32), long = 0.62 + ((i * 37 + (s > 0 ? 11 : 0)) % 5) * 0.17, m = { surface: 'fabric', colour: c } as const, tilt = Math.sin(i * 2.3) * 0.02;
    k.cushion([0.075, long, 0.4], [gx, 2.04 - long / 2, z + 0.02], 0.5, { ...m, round: 0.034, rot: [0, tilt * 5, tilt] }); k.cushion([0.06, 0.3, 0.12], [gx + 0.01, 1.83, z + 0.22], 0.4, { ...m, round: 0.028, shade: -0.06, rot: [0.14, 0, 0] });
    k.tube([[gx, 2.0, z + 0.02], [gx, 2.12, z + 0.02], [gx, 2.18, z + 0.035], [gx, 2.17, z - 0.0]], 0.004, { surface: 'chrome', colour: 'pebble', sides: 5 });
  });
  for (let i = 0; i < 3; i++) { const bx = x + (i - 1) * 0.42, c = STACK[(i + (s > 0 ? 2 : 0)) % 4]; for (let j = 0; j < 2 + (i % 2); j++) k.cushion([0.34, 0.075, 0.3], [bx, 0.42 + j * 0.07, z + 0.05], 0.35, { surface: 'fabric', colour: j % 2 ? 'cream' : c, round: 0.03 }); k.box([0.3, 0.16, 0.34], [bx, 0.17, z + 0.03], { surface: 'paper', colour: i % 2 ? 'mist' : 'sand', round: 0.008 }); k.box([0.306, 0.035, 0.346], [bx, 0.245, z + 0.03], { surface: 'paper', colour: 'cream', round: 0.006 }); }
}
/** Morning over the harbour, seen through the balcony doors behind whoever is looking in the mirror. */
function seaView(): Mesh {
  const g = new PlaneGeometry(9, 5, 1, 40), p = g.attributes.position, c = new Float32Array(p.count * 3), stops: [number, string][] = [[-2.5, '#16344f'], [-0.75, '#1d4a6b'], [-0.32, '#4f86a0'], [-0.3, '#8fb2bd'], [-0.12, '#e9eadb'], [0.5, '#cfe2e6'], [2.5, '#9cc4d8']], a = new Color(), b = new Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); let k = 0; while (k < stops.length - 2 && y > stops[k + 1][0]) k++; a.set(stops[k][1]).lerp(b.set(stops[k + 1][1]), Math.max(0, Math.min(1, (y - stops[k][0]) / (stops[k + 1][0] - stops[k][0])))); c.set([a.r, a.g, a.b], i * 3); }
  g.setAttribute('color', new BufferAttribute(c, 3)); const m = new Mesh(g, new MeshBasicMaterial({ vertexColors: true })); m.position.set(0, 1.35, 2 * WALL - 1.7); return m;
}
export function dressingScene(art: ArtService): Scene {
  const scene = new Scene(); scene.background = new Color('#7fa5a4'); scene.add(drawRoom(art), seaView());
  const sun = new DirectionalLight('#fff0dc', 2.3); sun.position.set(-2.6, 4.2, 4.6); sun.target.position.set(0, 0.8, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 12 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.018; sun.shadow.radius = 3;
  const rim = new DirectionalLight('#cfe6ff', 0.9); rim.position.set(3, 2.6, -1); const glow = new PointLight('#fff3df', 1.6, 4, 1.6); glow.position.set(0, 1.5, 2 * WALL + 1.2); scene.add(sun, sun.target, rim, new HemisphereLight('#e2f1f6', '#b99a78', 0.65), glow);
  return scene;
}

export class Dressing implements DressingRoom {
  private scene: Scene | null = null; private camera = new PerspectiveCamera(FOV, 1, 0.1, 40); private person: Person | null = null; private mirrored: Group | null = null;
  private open = false; private yaw = 0.18; private wantYaw = 0.18; private on: Focus = 'whole'; private eye = new Vector3(0, 1.2, 6); private aim = new Vector3(0, 0.9, 0); private fresh = true;
  private who: string | null = null; private key = ''; private pieces = ''; private rest = 0; private cost = 0; private react = 0; private walking = 0; private dots: { of: string; at: Vector3[]; middle: Vector3; tall: number } | null = null; private offs: (() => void)[] = [];
  private off: ClothingLayer[] = []; private bared: { from: Resident; off: ClothingLayer[]; to: Resident } | null = null;
  constructor(private game: Game) { this.offs.push(game.bus.on('mode.changed', (e) => { if (e.to === 'dress' || e.to === 'create') this.enter(); else if (this.open) this.leave(); })); }

  private resident(): Resident | undefined {
    const s = this.game.store.state, r = s.residents[this.game.mode.args.resident ?? s.player.active] ?? s.residents[s.player.active], o = r && outfitOf(r);
    if (!o || !this.off.some((l) => o[l])) return r;
    // Kept, so the looks are only compared when something really changed.
    if (this.bared?.from !== r || this.bared.off !== this.off) { const rest = { ...o }; for (const l of this.off) delete rest[l]; this.bared = { from: r, off: this.off, to: { ...r, outfits: { ...r.outfits, [r.wearing]: rest } } }; }
    return this.bared.to;
  }
  private enter(): void {
    if (!this.open) this.off = []; // before anything is drawn
    const { services } = this.game, world = services.find('world'), art = services.find('art'), r = this.resident(); if (!world || !art || !r) return;
    if (!this.scene) { this.scene = dressingScene(art); const gen = new PMREMGenerator(world.renderer); this.scene.environment = gen.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.3; gen.dispose(); }
    this.change(r, true); if (!this.open) { this.open = true; this.fresh = true; this.yaw = this.wantYaw = 0.18; this.on = 'whole'; world.showStage({ scene: this.scene, camera: this.camera, update: (dt) => this.update(dt) }); }
  }
  private leave(): void { this.open = false; this.game.services.find('world')?.showStage(null); this.person?.dispose(); this.mirrored?.removeFromParent(); this.person = this.mirrored = null; this.who = null; this.key = ''; }

  /** Show someone's current looks, and let them enjoy anything new. */
  private change(r: Resident, first = false): void {
    const key = looksKey(r), pieces = JSON.stringify([r.hair.def, r.beard?.def, Object.values(outfitOf(r)).map((p) => p?.def)]), t0 = performance.now(), art = this.game.services.get('art');
    if (this.who !== r.id || !this.person) { this.person?.dispose(); this.person = new Person(art, r); this.person.play('idle', 0); this.person.setMood('happy'); this.scene!.add(this.person.root); this.who = r.id; first = true; } else if (key !== this.key) this.person.setResident(r); else return;
    this.mirrored?.removeFromParent(); this.mirrored = this.person.reflection(); this.mirrored.matrixAutoUpdate = false; this.mirrored.matrix.makeScale(1, 1, -1).setPosition(0, 0, 2 * WALL); this.scene!.add(this.mirrored);
    this.cost = (performance.now() - t0) / 1000; this.rest = this.cost * 1.5; if (!first && pieces !== this.pieces) this.react = 2.4; this.key = key; this.pieces = pieces;
  }
  private stale(r: Resident): boolean { const key = looksKey(r); return key !== this.key && ready(r, key); }
  private update(dt: number): void {
    const world = this.game.services.find('world'), r = this.resident(), p = this.person; if (!world || !r || !p) return;
    // Sliders can ask for new clothes faster than they can be sewn; leave the finger some room.
    this.rest -= dt; if (r.id !== this.who || this.rest <= 0 && this.stale(r)) this.change(r);
    world.renderer.toneMappingExposure = 1.0; const now = this.person!;
    now.setSpeed(this.walking > 0 ? 1.05 : 0);
    if (this.walking > 0) { this.walking -= dt; this.react = 0; now.play(this.walking > 0 ? 'walk' : 'idle', 0.3); now.lookAt(null); } else if (this.react > 0) {
      // A glance down at the new thing, then a smile for the mirror.
      this.react -= dt; const down = this.react > 1.7; if (!down) now.delight(0.3); now.play(down ? 'idle' : this.react > 0.3 ? 'pose' : 'idle', 0.45); now.lookAt(down ? new Vector3(Math.sin(this.yaw) * 0.8, 0.5, Math.cos(this.yaw) * 0.8) : this.camera.position);
    } else now.lookAt(Math.abs(this.yaw) < 1.1 ? this.camera.position : null);
    // Dead ahead while a face is being shaped: a head that looks about takes the handles with it, and from the side the chin's can go altogether.
    if (this.on === 'close') now.lookAt(new Vector3(Math.sin(this.yaw) * 2, now.headHeight - 0.1, Math.cos(this.yaw) * 2));
    this.yaw += (this.wantYaw - this.yaw) * (1 - Math.exp(-dt * 10)); now.root.rotation.y = this.yaw; now.root.position.y = 0.022; now.update(dt); now.root.updateMatrixWorld(true); this.frame(dt);
  }
  private frame(dt: number): void {
    const world = this.game.services.get('world'), el = world.renderer.domElement, w = el.clientWidth || 1280, h = el.clientHeight || 800, H = this.person!.headHeight + 0.05, chair = this.game.store.state.residents[this.who!]?.aids.some((a) => a.def === 'aid-wheelchair');
    // The camera rig knows which part of the screen the panels cover.
    const seen = (world.rig as { insets?: { top: number; right: number; bottom: number; left: number } }).insets ?? { top: 0, right: 0, bottom: 0, left: 0 }, i = { ...seen, top: seen.top + (h > w ? h * 0.05 : 0) }, fw = Math.max(120, w - i.left - i.right), fh = Math.max(120, h - i.top - i.bottom);
    const [y, tall, wide] = { whole: [H * 0.52, H * 1.16, chair ? 1.1 : 0.95], scale: [TALL * 0.52, TALL * 1.14, chair ? 1.1 : 0.95], face: [H - 0.17, 0.62, 0.5], close: [H - 0.145, 0.36, 0.3], top: [H * 0.72, H * 0.62, 0.8], feet: [0.2, 0.62, 0.7] }[this.on], tan = Math.tan((FOV * Math.PI) / 360) * 2, dist = Math.max((tall / tan) * (h / fh), (wide / tan) * (h / fw)), lift = this.on === 'feet' ? 0.5 : this.on === 'whole' || this.on === 'scale' ? 0.16 : 0.03;
    const eye = new Vector3(0, y + dist * lift * 0.55, dist), k = this.fresh ? 1 : 1 - Math.exp(-dt * 6); this.fresh = false; this.eye.lerp(eye, k); this.aim.lerp(new Vector3(0, y, 0), k);
    const c = this.camera; c.position.copy(this.eye); c.lookAt(this.aim); c.aspect = w / h; c.setViewOffset(w, h, (i.right - i.left) / 2, (i.bottom - i.top) / 2, w, h); c.updateMatrixWorld();
  }

  turn(by: number): void { this.wantYaw += by; }
  focus(on: Focus): void { this.on = on; }
  bare(layers: ClothingLayer[]): void { this.off = layers; }
  stroll(seconds: number): void { this.walking = seconds; }
  face(): ReturnType<DressingRoom['face']> {
    const r = this.resident(), p = this.person, world = this.game.services.find('world'); if (!r || !p || !world) return { spots: [], tall: 0 };
    const of = JSON.stringify(r.body);
    if (this.dots?.of !== of) {
      // Handles are given on the head as it is drawn, so bring them into the head bone's own space, where they follow every nod.
      const m = measure(r.body), h = headSurf(r.body, m), e = makeRig(m).bind[B.head].elements, own = (q: [number, number, number]) => new Vector3(...h.place(q)).sub(new Vector3(e[12], e[13], e[14]));
      this.dots = { of, at: FACE_HANDLES.map((f) => own([f.at[0] * 24, f.at[1] * 24, f.at[2] * 24])), middle: own([0, 11, 0]), tall: m.headH };
    }
    const d = this.dots, bone = p.bone('head').matrixWorld, box = world.renderer.domElement.getBoundingClientRect(), middle = d.middle.clone().applyMatrix4(bone), eye = this.camera.position, spots: ReturnType<DressingRoom['face']>['spots'] = [];
    const flat = (v: Vector3) => { const q = v.clone().project(this.camera); return { x: box.left + ((q.x + 1) / 2) * box.width, y: box.top + ((1 - q.y) / 2) * box.height }; };
    const side = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0), up = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    FACE_HANDLES.forEach((f, i) => {
      for (const s of f.at[0] ? [1, -1] : [1]) {
        const at = d.at[i].clone(); at.x *= s; at.applyMatrix4(bone); const out = at.clone().sub(middle).normalize().dot(eye.clone().sub(at).normalize());
        // The middle of the face is still there to pull from the side, on its edge.
        if (out < (f.id === 'ears' ? -0.35 : f.at[0] ? 0.12 : -0.3)) continue;
        // Something that comes straight at the eye cannot be pulled; turn the head and it can.
        const way = new Vector3(f.pull[0] * s, f.pull[1], f.pull[2]).transformDirection(bone), pull: [number, number] = [way.dot(side), way.dot(up)]; if (Math.hypot(...pull) < 0.45) continue;
        spots.push({ id: f.id, name: f.name, ...flat(at), pull });
      }
    });
    up.multiplyScalar(d.tall / 2);
    return { spots, tall: Math.abs(flat(middle.clone().add(up)).y - flat(middle.clone().sub(up)).y) };
  }
  pick(x: number, y: number): ReturnType<DressingRoom['pick']> {
    const world = this.game.services.find('world'); if (!this.person || !world) return null;
    const b = world.renderer.domElement.getBoundingClientRect(), ray = new Raycaster(); ray.setFromCamera(new Vector2(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2), this.camera);
    const hit = this.person.touchPart(ray); return hit && hit.tag !== 'aid' ? { layer: hit.tag, slot: hit.slot } : null;
  }
  dispose(): void { this.offs.forEach((f) => f()); if (this.open) this.leave(); }
}
