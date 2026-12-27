import { Color, Vector3, type Object3D } from 'three';
import type { Game } from '@/core/game';
import type { Id, Look } from '@/core/types';
import { clamp } from '@/core/util';
import type { Lantern } from '@/net/contracts';
import type { Person } from '@/characters/view';
import type { WorldService } from '@/world/contracts';
import { berthRect, BERTHS } from '@/world/berths';
import { MOMENT, type Evening } from './evening';
import { Fleet, shineOf } from './fleet';
import { TABLE, type People } from './people';
import { floorAt, glowing, isMade, launchFor, neighbourLantern, placeOf, readGlow, sideOf, type Afloat, type Stage } from './rules';
import { Set_ } from './set';
import { KIND, Shine } from './shine';
import { Lines, starAt } from './stars';
import { Workshop } from './workshop';

/** Eight o'clock and a bit: the sky still violet, every window lit. */
const DUSK_LIGHT = 20 * 60 + 13, LATER_LIGHT = 20 * 60 + 53;
const WARM = new Color('#ffb870'), PLANK = new Color('#ff8428'), STAR = new Color();
const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };
interface Ring { x: number; z: number; t: number; c: Color; size: number }
interface Out { id: Id; style: string; look: Look; at: Afloat; age: number }

/** Draws the evening: lanterns, light on water, the set, the camera. Nothing here changes what happens. */
export class Scene {
  readonly workshop: Workshop;
  private fleet: Fleet | null = null; private shine: Shine | null = null; private set: Set_ | null = null; private lines: Lines | null = null;
  private time = 0; private rings: Ring[] = []; private out: Out[] = []; private crowd: { night: string; all: ReturnType<typeof neighbourLantern>[] } = { night: '', all: [] };
  private inside = false; private before: { shot: WorldService['rig']['shot']; minPitch: number; free: boolean } | null = null; private hidden: Object3D[] = [];
  private pan = { x: 0, y: 0, vx: 0 }; private last = { x: 0, y: 0 }; private cam = { x: 0, y: 2.4, z: 0, yaw: 0, pitch: 0.17, distance: 24 }; private fresh = true;
  private skip: Object3D[] = []; private staging = { lamps: [new Vector3(), new Vector3(), new Vector3()], power: 0, dim: 1, unmirrored: this.skip }; private offs: (() => void)[] = []; private sounded = 0;
  constructor(private game: Game, private world: WorldService, private ev: Evening, private people: People) {
    this.workshop = new Workshop(game, ev);
    this.offs.push(
      game.bus.on('evening.phase', ({ phase }) => { if (phase === 'making') { this.leaveLook(); this.workshop.open(world); } else this.workshop.close(world); }),
      game.bus.on('lantern.floated', ({ lantern }) => { const l = ev.find(lantern); if (l && this.near()) { const p = launchFor(ev.stage, l.lane); this.ring(p.x, p.z, l); } }),
      world.addGestures({
        priority: 12,
        down: (p) => { if (!this.looking) return false; this.last = { x: p.x, y: p.y }; this.pan.vx = 0; return true; },
        move: (p) => { if (!this.looking) return; const k = this.cam.distance / Math.max(400, world.renderer.domElement.clientHeight) * 0.5; this.pan.x -= (p.x - this.last.x) * k; this.pan.y += (p.y - this.last.y) * 0.0009; this.last = { x: p.x, y: p.y }; },
        tap: (p) => this.looking && this.tap(p.x, p.y),
      }),
    );
  }
  dispose(): void { this.offs.forEach((f) => f()); this.leaveLook(); this.give(); this.workshop.dispose(); this.fleet?.dispose(); this.shine?.dispose(); this.set?.dispose(); this.lines?.dispose(); }
  private get looking(): boolean { return this.inside && this.game.mode.id === 'lantern' && this.ev.phase !== 'making'; }
  private near(): boolean { const t = this.world.rig.shot.target, st = this.ev.stage; return this.inside || Math.hypot(t[0] - st.x, t[2] - st.front) < 46 + this.world.rig.shot.distance * 0.3; }

  /* ---------- Touch ---------- */
  private tap(x: number, y: number): boolean {
    if (this.ev.act || this.ev.phase === 'goal') { this.ev.skip(); return true; }
    let best: Id | null = null, close = 46; const v = new Vector3();
    for (const o of this.out) { const p = this.world.toScreen(v.set(o.at.x, 0.22, o.at.z)); const d = Math.hypot(p.x - x, p.y - y); if (p.visible && d < close) { close = d; best = o.id; } }
    if (best) { this.game.bus.emit('ui.tap', { kind: 'select' }); this.ev.ask(best); return true; }
    if (this.ev.asked) this.ev.ask(null);
    const hit = this.world.pick(x, y); if (hit.kind === 'actor' && hit.id) this.people.greet(hit.id);
    return true;
  }
  reprint(id: Id): void { this.fleet?.reprint(id); this.workshop.reprint(id); }
  /** Where the lantern being asked about is, for its card. */
  whereIs(id: Id): Vector3 | null { const o = this.out.find((q) => q.id === id); return o ? new Vector3(o.at.x, o.at.y + 0.5, o.at.z) : null; }

  /* ---------- Setting up ---------- */
  private build(st: Stage): void {
    const art = this.game.services.find('art'); if (!art) return;
    if (this.set && this.set.st.x !== st.x) { this.set.dispose(); this.lines?.dispose(); this.set = null; this.lines = null; }
    if (!this.fleet) { this.fleet = new Fleet(); this.shine = new Shine(); this.world.add(this.fleet.group); this.world.add(this.shine.mesh); }
    if (!this.set) { this.set = new Set_(art, st); this.lines = new Lines(st); this.world.add(this.set.group); this.world.add(this.lines.mesh); }
  }
  /** Take the camera, and clear away houses that would stand between it and the quay. */
  private take(): void {
    const { rig } = this.world, st = this.ev.stage; this.inside = true; this.fresh = true; this.pan = { x: 0, y: 0, vx: 0 };
    this.before = { shot: rig.shot, minPitch: rig.limits.minPitch, free: rig.free }; rig.free = false; rig.limits.minPitch = -0.12; this.world.focus(null);
    for (const h of Object.values(this.game.store.state.houses)) { const b = BERTHS[h.berth], r = b && berthRect(b, h.raft), g = this.world.house(h.id)?.group; if (r && g && r.z0 > st.landing.tip + 6 && r.x0 < st.x + 22 && r.x1 > st.x - 22) { g.visible = false; this.hidden.push(g); } }
    this.world.lightAs(this.ev.lit ? LATER_LIGHT : DUSK_LIGHT);
  }
  private give(): void {
    if (!this.inside) return; this.inside = false; const { rig } = this.world, b = this.before!;
    for (const g of this.hidden) g.visible = true; this.hidden = [];
    rig.limits.minPitch = b.minPitch; rig.free = true; this.world.lightAs(null); this.world.staging(null); this.world.focus(this.game.store.state.player.house); void rig.go(b.shot, 0); this.mood('neutral');
  }
  private mood(m: 'happy' | 'neutral'): void { const c = this.game.services.find('characters'); for (const a of this.game.actors.values()) if (a.house === null || m === 'neutral') c?.view(a.id)?.setMood(m); }
  private leaveLook(): void { this.ev.asked = null; }

  /* ---------- Each frame ---------- */
  update(dt: number): void {
    const { ev, game } = this, s = game.store.state, net = game.services.find('lantern'), n = net?.night() ?? null, calm = s.settings.reduceMotion;
    this.time += dt;
    if (ev.phase !== 'away' && !this.inside) this.take(); else if (ev.phase === 'away' && this.inside) this.give();
    if (ev.phase === 'making') { this.workshop.update(dt); return; }
    const kept = n ? null : readGlow(s), after = !!kept && glowing(s, kept), show = (this.inside || !!n || after || this.people.waiting) && this.near();
    if (!show) { for (const o of [this.fleet?.group, this.shine?.mesh, this.set?.group, this.lines?.mesh]) if (o) o.visible = false; return; }
    this.build(ev.stage); const { fleet, shine, set, lines } = this; if (!fleet || !shine || !set || !lines) return;
    fleet.group.visible = shine.mesh.visible = set.group.visible = true;
    const slow = calm ? 0 : this.time, m = ev.phase === 'goal' ? ev.moment : -1, lit = ev.lit || (after && !!kept?.lit);
    fleet.begin(slow); shine.begin(slow); this.skip.length = 0;
    this.afloat(n, kept, after, calm);
    const swell = m >= 0 ? ease((m - MOMENT.brighten) / 3) * (1 - ease((m - 15) / 5)) : 0, bright = 1 + 1.1 * swell + (lit ? 0.12 : 0);
    this.float(fleet, shine, swell, bright, calm);
    this.sky(shine, lines, m, lit, calm);
    set.far(this.inside); if (!this.inside) this.early();
    if (this.inside) { this.handsAndFeet(fleet, shine, bright); set.unfinished(fleet); }
    this.pools(shine, m, lit); this.drawRings(shine, dt);
    fleet.end(); shine.end();
    this.skip.push(shine.mesh, lines.mesh);
    if (this.inside) { this.lights(m, lit); this.world.staging(this.staging); if (game.mode.id === 'lantern') this.camera(dt, m, lit, calm); this.sounds(m); } else this.world.staging({ unmirrored: this.skip });
  }

  /** Everything on the water now, and where. */
  private afloat(n: { id: string; neighbours: number; lanterns: Record<Id, Lantern> } | null, kept: ReturnType<typeof readGlow>, after: boolean, calm: boolean): void {
    const { ev } = this, st = ev.stage, night = n ?? (after && kept ? { id: kept.night, neighbours: kept.neighbours } : null); this.out.length = 0; if (!night) return;
    if (this.crowd.night !== night.id) this.crowd = { night: night.id, all: Array.from({ length: Math.min(60, night.neighbours) }, (_, i) => neighbourLantern(night, i)) };
    const t = n ? this.game.services.get('lantern').elapsed() : 900 + (calm ? 0 : this.time);
    this.crowd.all.forEach((l, i) => {
      if ((n && !isMade(night, i, t)) || l.floated! > t) return;
      // Those set down here start at the landing; the rest come in on the tide from further along.
      this.out.push({ id: l.id, style: l.style, look: l.look, at: placeOf(l, t, st, i < 10 ? undefined : sideOf(st, l)), age: t - l.floated! });
    });
    if (n) for (const l of Object.values(n.lanterns)) { if (l.floated !== null && l.floated <= t + 0.5) this.out.push({ id: l.id, style: l.style, look: l.look, at: placeOf(l, t, st), age: t - l.floated }); }
    else for (const o of kept!.ours) this.out.push({ id: o.id, style: o.style, look: o.look, at: placeOf({ ...o, by: '', floated: 40 }, t, st), age: 900 });
    this.apart();
  }
  /** Paper does not pass through paper. The same nudge on every device, because the places are the same. */
  private apart(): void {
    const { out } = this;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) { const a = out[i].at, b = out[j].at, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d > 0.66 || d < 1e-4) continue; const k = ((0.66 - d) / d) * 0.4; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; }
  }
  private float(fleet: Fleet, shine: Shine, swell: number, bright: number, calm: boolean): void {
    const m = this.ev.moment;
    for (const o of this.out) {
      const w = calm ? 0 : Math.sin(this.time * 1.7 - Math.hypot(o.at.x - this.ev.stage.x, o.at.z - this.ev.stage.front) * 0.55), y = (calm ? 0 : o.at.y) - 0.012 + swell * (0.13 + 0.12 * w), land = o.age < 1.2 ? 1 - ease(o.age / 1.2) : 0;
      // In the moment, each one leaps up a little as its spark leaves.
      const leap = m > MOMENT.rise ? Math.exp(-((m - MOMENT.rise - (o.at.x - this.ev.stage.x + 11) * 0.12) ** 2) * 5) : 0;
      fleet.put(o.style, o.look, { x: o.at.x, y: y + leap * 0.12, z: o.at.z, turn: o.at.turn, rx: (calm ? 0 : Math.sin(this.time * 0.9 + o.at.x) * 0.035) + land * 0.06, rz: calm ? 0 : Math.cos(this.time * 0.8 + o.at.z) * 0.035, scale: 0.92, lit: bright + leap * 0.9 });
      const c = shineOf(o.style, o.look);
      shine.put(KIND.pool, o.at.x, 0.035, o.at.z, 2.3, 1.9, c, 0.2 * bright); shine.put(KIND.streak, o.at.x, 0.04, o.at.z + 1.05, 0.62, 2.5, c, 0.62 * bright); shine.put(KIND.halo, o.at.x, y + 0.2, o.at.z, 1.7, 1.7, c, 0.3 * bright, 0.4);
    }
  }
  /** Sparks climbing from the water, and the shape they make. */
  private sky(shine: Shine, lines: Lines, m: number, lit: boolean, calm: boolean): void {
    if (!lit && m < MOMENT.rise) { lines.set(0); return; }
    const p = { x: 0, y: 0, z: 0 }, st = this.ev.stage, n = this.out.length || 1;
    for (let i = 0; i < 40; i++) {
      const from = this.out[i % n], c = from ? STAR.copy(shineOf(from.style, from.look)).lerp(WARM, 0.25) : STAR.copy(WARM); starAt(st, i, p);
      const t = lit ? 99 : m - MOMENT.rise - (((i * 17) % 40) / 40) * 2.6, k = calm ? 1 : ease(t / 4.4), dim = calm ? ease(t / 3) : clamp(t * 2.5); if (dim <= 0) continue;
      const x0 = from?.at.x ?? st.x, z0 = from?.at.z ?? st.front + 4, up = k ** 0.8, curl = Math.sin(k * 5 + i) * (1 - k) * k * 5;
      const x = x0 + (p.x - x0) * k ** 1.5 + curl, y = 0.6 + (p.y - 0.6) * up, z = z0 + (p.z - z0) * k ** 1.6, far = 1 + 1.9 * k, tw = calm ? 1 : 0.82 + 0.18 * Math.sin(this.time * (1.3 + (i % 5) * 0.4) + i * 2.1);
      shine.put(KIND.halo, x, y, z, 0.62 * far, 0.62 * far, c, 1.15 * dim * tw); shine.put(KIND.halo, x, y, z, 0.2 * far, 0.2 * far, WARM, 1.6 * dim * tw);
    }
    lines.set((lit ? 1 : ease((m - MOMENT.bell + 0.6) / 2.2)) * 0.2);
  }
  /** Lanterns people are holding, light on their fronts, and shade under their feet. */
  private handsAndFeet(fleet: Fleet, shine: Shine, bright: number): void {
    const cast = this.game.services.find('characters'), st = this.ev.stage, v = new Vector3(), low = this.world.quality === 'low'; let count = 0;
    for (const a of this.game.actors.values()) {
      if (a.house !== null || a.z > st.landing.tip + 2 || a.z < st.back - 2 || Math.abs(a.x - st.x) > 18) continue;
      const p = cast?.view(a.id) as Person | undefined; if (!p) continue;
      this.skip.push(p.root); if (++count > (low ? 5 : 12)) p.setDetail(1);
      const y = floorAt(st, a.x, a.z), held = this.people.carried.get(a.id), chair = this.game.store.state.residents[a.id]?.aids.some((q) => q.def === 'aid-wheelchair');
      shine.put(KIND.shade, p.root.position.x, y + 0.012, p.root.position.z + 0.02, chair ? 1.25 : 0.95, chair ? 1.35 : 0.72, null, 0.62);
      if (!held) { p.lookAt(this.gaze(v, a.id)); continue; }
      // Between the two hands, wherever the walk has put them.
      p.root.updateMatrixWorld(); const l = p.bone('handL').getWorldPosition(new Vector3()), r = p.bone('handR').getWorldPosition(new Vector3()); v.copy(l).add(r).multiplyScalar(0.5);
      const h = p.root.rotation.y, small = this.game.store.state.residents[a.id]?.body.age === 'child' ? 0.86 : 1; v.x += Math.sin(h) * 0.05; v.z += Math.cos(h) * 0.05; v.y -= 0.02;
      const k = ease(held.down); if (k > 0) v.lerp(new Vector3(held.to.x, -0.012, held.to.z), k);
      fleet.put(held.style, held.look, { x: v.x, y: v.y, z: v.z, turn: h * (1 - k), scale: (0.8 + 0.12 * k) * small, lit: bright });
      const c = shineOf(held.style, held.look); shine.put(KIND.halo, v.x, v.y + 0.18, v.z, 1.7, 1.7, c, 0.3 * bright, 0.3); shine.put(KIND.pool, v.x, y + 0.014, v.z + 0.1, 2.1, 1.7, c, 0.17 * (1 - k)); if (k > 0) shine.put(KIND.pool, v.x, 0.035, v.z, 2.3, 1.9, c, 0.2 * k);
      p.lookAt(this.gaze(v, a.id));
    }
  }
  /** Seen from the ordinary view they are small, so they are drawn cheaply and leave no reflection. */
  private early(): void {
    const cast = this.game.services.find('characters'), st = this.ev.stage;
    for (const a of this.game.actors.values()) { if (a.house !== null || Math.abs(a.x - st.x) > 18 || a.z > st.landing.tip + 1 || a.z < st.back - 1) continue; const p = cast?.view(a.id) as Person | undefined; if (p) { this.skip.push(p.root); if (this.world.rig.shot.distance > 16) p.setDetail(1); } }
  }
  private gaze(v: Vector3, id: Id): Vector3 | null {
    const st = this.ev.stage, g = this.people.gaze;
    if (g === 'sky') return v.set(st.x, 17, st.back - 40);
    if (g === 'lantern' && this.ev.act && this.ev.act.maker !== id) { const l = this.out.find((o) => o.id === this.ev.act!.lantern); return l ? v.set(l.at.x, 0.3, l.at.z) : v.set(st.x, 0.7, st.landing.tip); }
    return null;
  }
  /** Pools under the poles, on the landing, and out of the doors behind. */
  private pools(shine: Shine, m: number, lit: boolean): void {
    const st = this.ev.stage, d = this.dim(m, lit) * (this.inside ? 1 : 0.7);
    for (let i = -1; i <= 1; i++) { shine.put(KIND.pool, st.x + i * 10, st.floor + 0.01, st.front - 1.3, 6.2, 3.6, PLANK, 0.13 * d); shine.put(KIND.pool, st.x + i * 10 + 5, st.floor + 0.01, st.back + 1.5, 7, 3.2, PLANK, 0.1 * d); }
    shine.put(KIND.pool, st.x + TABLE.x, st.floor + TABLE.h + 0.012, st.front + TABLE.z, 2.4, 0.8, PLANK, 0.16 * d);
    for (const h of Object.values(this.game.store.state.houses)) { const b = BERTHS[h.berth]; if (b?.edge === 's' && Math.abs(b.x - st.x) < 24) { shine.put(KIND.pool, b.x - 2, st.floor + 0.02, b.z - 1.5, 2.4, 3, WARM, 0.2 * d); shine.put(KIND.pool, b.x + 2.2, st.floor + 0.02, b.z - 1.5, 3.4, 3, WARM, 0.2 * d); } }
  }
  private ring(x: number, z: number, l: Lantern): void { const c = shineOf(l.style, l.look).clone(); for (let i = 0; i < 4; i++) this.rings.push({ x, z, t: -i * 0.42, c, size: 3.6 - i * 0.4 }); }
  private drawRings(shine: Shine, dt: number): void { for (const r of this.rings) { r.t += dt / 2.9; if (r.t > 0 && r.t < 1) shine.put(KIND.ring, r.x, 0.036, r.z, r.size, r.size, r.c, 0.42, Math.sqrt(r.t)); } if (this.rings.length && this.rings[0].t > 1) this.rings = this.rings.filter((r) => r.t < 1); }

  /** Lamps go down for the hush, and come most of the way back afterwards. */
  private dim(m: number, lit: boolean): number { return m >= 0 ? 1 - 0.93 * ease(m / 2.2) + 0.63 * ease((m - MOMENT.lamps) / 4) : lit ? 0.7 : 1; }
  private lights(m: number, lit: boolean): void {
    const { lamps } = this.staging, st = this.ev.stage, d = this.dim(m, lit), a = this.ev.act; this.staging.dim = d; this.staging.power = 9;
    // A little in front of everybody, so faces are lit as well as hair.
    lamps[0].set(st.x - 5.2, st.floor + 2.7, st.front + 2.6); lamps[1].set(st.x + 4.6, st.floor + 2.7, st.front + 2.6); lamps[2].set(st.x - 0.4, st.floor + 3.4, st.front - 3.6);
    if (a) { const q = a.path[a.path.length - 1], k = ease(a.t / a.edge); lamps[2].lerp(new Vector3(q.x + 1.4, 2.1, q.z + 1.6), k); }
  }
  private sounds(m: number): void {
    const audio = this.game.services.find('audio'), k = m < 0 ? 0 : m > MOMENT.bell ? 7 : m > MOMENT.rise ? 1 + Math.min(5, Math.floor((m - MOMENT.rise) / 1.15)) : 0; if (k === this.sounded) return; const was = this.sounded; this.sounded = k; if (k < was || !audio) return;
    if (k === 7) { audio.play('bell', { volume: 0.8 }); audio.play('cheer', { volume: 0.9 }); } else audio.play('lantern', { pitch: [1, 1.125, 1.25, 1.5, 1.667, 2][k - 1] ?? 1, volume: 0.5 });
  }

  private camera(dt: number, m: number, lit: boolean, calm: boolean): void {
    const { rig } = this.world, st = this.ev.stage, el = this.world.renderer.domElement, aspect = el.clientWidth / Math.max(1, el.clientHeight), tall = aspect < 0.85, short = aspect > 1.9, a = this.ev.act, c = this.cam;
    const span = tall ? 4.6 : short ? 11 : 6.5; this.pan.x = clamp(this.pan.x, -span, span); this.pan.y = clamp(this.pan.y, -0.06, 0.2);
    // The picture: everyone in a row, houses behind, water and landing in front.
    let x = st.x + this.pan.x - (tall ? 1.1 : 0), y = tall ? 0.9 : 1.95, z = st.front - 4.6, yaw = this.pan.x * 0.012, pitch = (tall ? 0.2 : 0.168) + this.pan.y, distance = tall ? 33 : short ? 20.5 : 23.4, speed = 1.7;
    // Afterwards it opens out, so the sky they made is in the picture too.
    const wide = (k: number, d: number, h: number, p: number) => { y += (h - y) * k; pitch += (p + this.pan.y - pitch) * k; distance += (d - distance) * k; };
    if (lit) wide(1, tall ? 43 : 33, tall ? 6.2 : 4.8, tall ? 0.09 : 0.062);
    if (m >= 0) { wide(ease((m - 3.5) / 5), tall ? 46 : 37, tall ? 6.2 : 5.0, tall ? 0.09 : 0.07); wide(ease((m - MOMENT.lamps) / 6), tall ? 43 : 33, tall ? 6.2 : 4.8, tall ? 0.09 : 0.062); speed = 1.1; }
    if (a) {
      const q = a.path[a.path.length - 1], l = this.out.find((o) => o.id === a.lantern), k = ease(a.t / (a.edge * 0.9)), f = ease((a.t - a.touch - 0.4) / 2.5), e = ease((a.t - a.end + 1.4) / 1.4), lx = l?.at.x ?? q.x, lz = l?.at.z ?? st.landing.tip + 0.4;
      const cx = q.x + (lx - q.x) * (0.4 + 0.35 * f), cz = q.z + 0.6 + (lz - q.z) * f * 0.5; k > 0 && (x += (cx - x) * k, y += (0.8 + 0.1 * f - y) * k, z += (cz - z) * k, yaw += (0.42 - 0.25 * f) * k, pitch += (0.15 + 0.1 * f - pitch) * k, distance += ((tall ? 9.8 : 7.2) + 3.2 * f - distance) * k); speed = 2.6 - 1.2 * e;
    }
    if (!calm) { x += Math.sin(this.time * 0.13) * 0.3; yaw += Math.sin(this.time * 0.11 + 1) * 0.012; y += Math.sin(this.time * 0.17) * 0.05; }
    const k = this.fresh || calm ? 1 : 1 - Math.exp(-dt * speed); this.fresh = false;
    c.x += (x - c.x) * k; c.y += (y - c.y) * k; c.z += (z - c.z) * k; c.yaw += (yaw - c.yaw) * k; c.pitch += (pitch - c.pitch) * k; c.distance += (distance - c.distance) * k;
    void rig.go({ target: [c.x, c.y, c.z], yaw: c.yaw, pitch: c.pitch, distance: c.distance }, 0);
    if (Math.floor(this.time * 2) !== Math.floor((this.time - dt) * 2)) { this.mood('happy'); this.world.lightAs(lit || m > 8 ? LATER_LIGHT : DUSK_LIGHT); }
  }
}
