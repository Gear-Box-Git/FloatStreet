import { AgXToneMapping, Box3, Color, DirectionalLight, Euler, HemisphereLight, PCFShadowMap, PerspectiveCamera, PointLight, Quaternion, Ray, Scene, ShaderChunk, Vector2, Vector3, WebGLRenderer, type Camera, type Object3D } from 'three';
import { nightUniform } from '@/art/materials';
import { DECK_H, WALL_H } from '@/build/contracts';
import { roomRect } from '@/build/layout';
import type { Game } from '@/core/game';
import type { GameState, House, Id } from '@/core/types';
import { hexOf } from '@/data/palette';
import { BERTHS, GAP, HARBOUR, MAX_RAFT, WALKWAYS, berthOrigin, berthRect } from './berths';
import type { CutMode, GestureHandler, Hit, HouseView, Quality, WorldService } from './contracts';
import { blank, daylightAt, followMinute } from './daylight';
import { Gestures, listen } from './gestures';
import { Harbour } from './harbour';
import { createHouseView } from './house';
import { EYE_ONLY, SHADOW_ONLY } from './layers';
import { pickAlong } from './picking';
import { Occlusion } from './post';
import { FrameWatch, LADDER, Pace, guessStep, stepFor } from './quality';
import { DEFAULT_PITCH, DEFAULT_YAW, Rig } from './rig';
import { Sky } from './sky';
import { Water, type Hull } from './water';
import { overcast, Rain } from './weather';
import { DRY, type Weather } from '@/sim/weather';
import '@/life/weather/contracts';

interface Stage { scene: Scene; camera: Camera; update?(dt: number): void }
interface Moored { view: HouseView; house: House; rest: { x: number; y: number; z: number; rot: number }; phase: number; loose?: { x: number; z: number; rot: number } }
// Thin spinning things such as spokes can give a pixel no direction at all, and one such pixel spreads into
// a black smear in the water and the contact shadows. Dim it instead.
ShaderChunk.opaque_fragment = `if ( any( isnan( outgoingLight ) ) || any( isinf( outgoingLight ) ) ) outgoingLight = diffuseColor.rgb * 0.3;\n${ShaderChunk.opaque_fragment}`;
const STEP_KEY = 'float-street.quality-step', LAMPS = 3, SHADOW_SIZES = { low: 1024, medium: 2048, high: 2048 } as const;
const WARM = new Color('#ff9a48');

export class WorldView implements WorldService {
  readonly scene = new Scene();
  readonly renderer: WebGLRenderer;
  readonly rig = new Rig();
  night = 0;
  private sky: Sky; private water: Water; private harbour: Harbour; private rain: Rain; private air: Weather = { ...DRY }; private envCloud = 0; private occlusion: Occlusion | null = null;
  private sun = new DirectionalLight(); private fill = new HemisphereLight(); private lamps = Array.from({ length: LAMPS }, () => new PointLight(WARM, 0, 26, 1.35));
  private day = blank(); private minute: number; private envMinute = -1e4; private envAge = 1e4;
  private houses = new Map<Id, Moored>(); private seen: GameState['houses'] | null = null; private seenPlayer: Id | null = null;
  private focused: { id: Id | null; cut: CutMode; level?: 0 | 1 };
  private stage: Stage | null = null;
  private handlers: GestureHandler[] = []; private gestures: Gestures; private unlisten: () => void; private sizer: ResizeObserver;
  private width = 1; private height = 1; private step = 1; private auto = true; private watch = new FrameWatch(); private last = 0; private lost = false;
  private clock = 0; private frame = 0; private shadowReach = 0;
  private offs: (() => void)[] = [];

  constructor(private el: HTMLElement, private game: Game, private frozen: boolean) {
    const s = game.store.state;
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: frozen });
    const r = this.renderer;
    r.toneMapping = AgXToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap;
    // Everything is lit by a handful of shared materials; checking each program for errors only slows the start.
    r.debug.checkShaderErrors = import.meta.env.DEV;
    r.info.autoReset = false;
    el.append(r.domElement);
    this.minute = s.clock.minute;
    this.focused = { id: s.player.house, cut: 'open' };
    this.sky = new Sky(r); this.water = new Water(WALKWAYS); this.harbour = new Harbour(game.services.get('art')); this.rain = new Rain(this.water.mesh.material.uniforms);
    this.rig.camera.layers.enable(EYE_ONLY); this.sun.shadow.camera.layers.enable(SHADOW_ONLY);
    this.sun.castShadow = true; this.sun.shadow.bias = -0.0003; this.sun.shadow.normalBias = 0.035;
    this.scene.add(this.sun, this.sun.target, this.fill, ...this.lamps, this.sky.group, this.water.mesh, this.harbour.group, this.rain.group);
    // Anyone who has asked for less movement hears the thunder and is spared the flash.
    this.offs.push(game.bus.on('weather.lightning', ({ far }) => { if (!game.store.state.settings.reduceMotion) { this.rain.strike(far, this.rig.shot.yaw); this.pace.stir(); } }));
    this.scene.matrixWorldAutoUpdate = false;
    this.rig.bounds = HARBOUR;
    this.gestures = new Gestures(this.rig, (x, y) => this.pick(x, y), () => this.handlers);
    this.unlisten = listen(el, this.gestures, this.rig);
    this.addGestures({ priority: 0, tap: (_p, hit) => this.visit(hit) });
    const stir = () => this.pace.stir();
    for (const e of ['pointerdown', 'pointermove', 'wheel', 'keydown'] as const) { window.addEventListener(e, stir, { passive: true, capture: true }); this.offs.push(() => window.removeEventListener(e, stir, { capture: true })); }
    this.sizer = new ResizeObserver(() => this.resize()); this.sizer.observe(el);
    this.applySettings(true);
    this.resize();
    this.syncHouses();
    this.home(0);
    this.keepContext();
    this.offs.push(game.store.watch((q) => q.unlocks, (u) => this.harbour.setUnlocks(u)));
    this.offs.push(game.store.watch((q) => q.settings, () => this.applySettings(false)));
  }

  /* ---------- Quality ---------- */
  get quality(): Quality { return LADDER[this.step].quality; }
  private applySettings(first: boolean): void {
    const { quality, reduceMotion } = this.game.store.state.settings, asked = new URLSearchParams(location.search).get('quality');
    const want = (asked ?? quality) as Quality | 'auto', auto = want === 'auto';
    this.rig.calm = reduceMotion;
    if (!first && auto === this.auto && (auto || LADDER[this.step].quality === want)) return;
    this.auto = auto && !this.frozen;
    this.setStep(auto ? (this.frozen ? 0 : remembered() ?? guessStep(navigator.hardwareConcurrency || 4, (navigator as { deviceMemory?: number }).deviceMemory ?? 4)) : stepFor(want as Quality));
  }
  private setStep(step: number): void {
    this.step = step;
    const t = LADDER[step], size = SHADOW_SIZES[t.quality];
    if (this.sun.shadow.mapSize.x !== size) { this.sun.shadow.mapSize.set(size, size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.sun.shadow.radius = t.quality === 'low' ? 1.5 : 2.6;
    this.water.setQuality(t.quality); this.rain.setQuality(t.quality);
    if (t.ao && !this.occlusion) this.occlusion = new Occlusion(); else if (!t.ao && this.occlusion) { this.occlusion.dispose(); this.occlusion = null; }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, t.ratio));
    this.shadowReach = 0;
    this.watch.reset();
  }
  private readonly pace = new Pace(); private readonly seenFrom = new Vector3();
  private measure(): void {
    const now = performance.now(), ms = now - this.last;
    this.last = now;
    if (this.auto && this.watch.sample(ms) && this.step < LADDER.length - 1) {
      this.setStep(this.step + 1);
      // Next time the game starts where it settled, instead of stuttering its way down again.
      try { localStorage.setItem(STEP_KEY, String(this.step)); } catch { /* private browsing */ }
    }
  }

  /* ---------- Screen ---------- */
  private resize(): void {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.width = w; this.height = h;
    this.renderer.setSize(w, h, false);
    this.rig.resize(w, h);
    this.fitStage();
    if (this.frozen) this.renderOnce();
  }
  private fitStage(): void {
    const c = this.stage?.camera;
    if (c instanceof PerspectiveCamera) { c.aspect = this.width / this.height; c.updateProjectionMatrix(); }
  }
  private keepContext(): void {
    const c = this.renderer.domElement;
    // Android drops the context of apps in the background; saying we can cope brings it back.
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    c.addEventListener('webglcontextrestored', () => { this.lost = false; this.envMinute = -1e4; this.envAge = 1e4; this.setStep(this.step); });
    const seen = () => { if (document.hidden) this.gestures.cancelAll(); this.watch.reset(); };
    document.addEventListener('visibilitychange', seen);
    this.offs.push(() => document.removeEventListener('visibilitychange', seen));
  }
  showStage(stage: Stage | null): void { this.stage = stage; this.gestures.cancelAll(); this.rig.free = !stage; this.fitStage(); }

  /* ---------- Houses ---------- */
  private syncHouses(): void {
    const s = this.game.store.state;
    if (s.houses === this.seen && s.player.house === this.seenPlayer) return;
    if (this.seenPlayer !== null && this.seenPlayer !== s.player.house) this.focused = { id: s.player.house, cut: 'open' };
    this.seen = s.houses; this.seenPlayer = s.player.house;
    for (const [id, m] of this.houses) if (!s.houses[id]) { this.scene.remove(m.view.group); m.view.dispose(); this.houses.delete(id); }
    for (const house of Object.values(s.houses)) {
      const had = this.houses.get(house.id);
      if (had?.house === house) continue;
      const berth = BERTHS[house.berth] ?? BERTHS.b1, rest = berthOrigin(berth, house.raft);
      if (had) { had.house = house; had.rest = rest; had.view.sync(house); continue; }
      const view = createHouseView(house, this.game);
      view.group.userData.house = house.id;
      this.houses.set(house.id, { view, house, rest, phase: this.houses.size * 1.9 });
      this.scene.add(view.group);
      this.cutFor(house.id, view);
    }
    this.harbour.setHouses(Object.values(s.houses));
    this.markHulls();
    this.bob(0);
  }
  /** Tell the water where hulls float and how tall a house it should mirror above each. */
  private markHulls(): void {
    this.water.setHulls([...this.houses.values()].map(({ house, loose }): Hull => {
      const open = this.focused.id === house.id && this.focused.cut === 'open', storeys = Object.values(house.rooms).some((q) => q.level === 1) ? 2 : 1;
      const lie = loose ? { x0: loose.x - house.raft.w / 2, z0: loose.z - house.raft.d / 2, x1: loose.x + house.raft.w / 2, z1: loose.z + house.raft.d / 2 } : berthRect(BERTHS[house.berth] ?? BERTHS.b1, house.raft);
      return { ...lie, tint: new Color(hexOf(house.exterior.sidingLook.c[0])), tall: DECK_H + (open ? 0 : storeys * WALL_H) };
    }));
  }
  private cutFor(id: Id, view: HouseView): void { if (id === this.focused.id) view.setCut(this.focused.cut, this.focused.level); else view.setCut('closed'); }
  /** Rafts rise and lean a very little, about their own middles. */
  private bob(dt: number): void {
    this.clock += dt;
    const still = this.game.store.state.settings.reduceMotion || this.frozen, rough = 1 + 2.4 * this.air.wind;
    for (const { view, house, rest: tied, phase, loose } of this.houses.values()) {
      const rest = loose ? middleAt(loose, house.raft, tied.y) : tied;
      const t = this.clock + phase * 3, on = still ? 0 : rough, g = view.group, hw = house.raft.w / 2, hd = house.raft.d / 2;
      turn.setFromEuler(lean.set(on * 0.0011 * Math.sin(t * 0.61), rest.rot, on * 0.0009 * Math.sin(t * 0.47 + 1)));
      const c = Math.cos(rest.rot), s = Math.sin(rest.rot);
      mid.set(-hw, 0, -hd).applyQuaternion(turn);
      g.quaternion.copy(turn);
      g.position.set(rest.x + c * hw + s * hd + mid.x, rest.y + mid.y + on * 0.013 * Math.sin(t * 0.8), rest.z - s * hw + c * hd + mid.z);
      g.updateMatrixWorld();
    }
  }
  bare(berths: readonly Id[]): void { this.harbour.setBare(berths); }
  adrift(id: Id, at: { x: number; z: number; rot: number } | null): void {
    const m = this.houses.get(id);
    if (m) { m.loose = at ? { ...at } : undefined; this.markHulls(); }
  }
  private asIf: number | null = null;
  lightAs(minute: number | null): void { this.asIf = minute; }
  private staged: Parameters<WorldService['staging']>[0] = null;
  staging(s: Parameters<WorldService['staging']>[0]): void { this.staged = s; }
  /** Houses, bulbs and lamps, as bright as the hour and the scene allow. */
  private get glow(): number { return this.night * (this.staged?.dim ?? 1); }
  house(id: Id): HouseView | undefined { this.syncHouses(); return this.houses.get(id)?.view; }
  focus(house: Id | null, cut: CutMode = 'open', level?: 0 | 1): void {
    this.syncHouses();
    this.focused = { id: house, cut, level };
    for (const [id, m] of this.houses) this.cutFor(id, m.view);
    this.markHulls();
  }

  /* ---------- Where things are ---------- */
  toWorld(house: Id, x: number, y: number, z: number): Vector3 { const p = new Vector3(x, y, z), g = this.house(house)?.group; return g ? g.localToWorld(p) : p; }
  toHouse(house: Id, p: Vector3): { x: number; y: number; z: number } { const g = this.house(house)?.group, q = p.clone(); if (g) g.worldToLocal(q); return { x: q.x, y: q.y, z: q.z }; }
  toScreen(p: Vector3): { x: number; y: number; visible: boolean } {
    const q = p.clone().applyMatrix4(this.rig.camera.matrixWorldInverse), visible = q.z < -this.rig.camera.near;
    q.applyMatrix4(this.rig.camera.projectionMatrix);
    return { x: (q.x + 1) / 2 * this.width, y: (1 - q.y) / 2 * this.height, visible };
  }
  planePoint(x: number, y: number, house: Id, planeY: number): { x: number; z: number } | null {
    const { origin, dir } = this.rig.ray(x, y), a = this.toHouse(house, origin), b = this.toHouse(house, origin.add(dir)), dy = b.y - a.y;
    // Above the horizon, or so near it that a finger's width is a street away.
    if (Math.abs(dy) < 0.02) return null;
    const t = (planeY - a.y) / dy;
    return t > 0 ? { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t } : null;
  }
  pick(x: number, y: number): Hit {
    if (this.stage) return { kind: 'none', point: new Vector3() };
    this.syncHouses();
    const { origin, dir } = this.rig.ray(x, y), focal = this.height / 2 / Math.tan(this.rig.camera.fov * Math.PI / 360);
    this.scene.updateMatrixWorld();
    // Whoever is standing about should not be in the way of the furniture.
    const f = pickAlong(new Ray(origin, dir), this.scene.children, 14 / focal, !/build|decorate/.test(this.game.mode.id));
    if (!f) return { kind: 'none', point: origin.addScaledVector(dir, 100) };
    const point = f.hit.point.clone();
    return { kind: f.tag.kind, id: f.tag.id, room: f.tag.room, house: f.house, point, local: f.house ? this.toHouse(f.house, point) : undefined };
  }
  add(o: Object3D): void { this.scene.add(o); }
  remove(o: Object3D): void { this.scene.remove(o); }
  addGestures(h: GestureHandler): () => void {
    this.handlers = [...this.handlers, h].sort((a, b) => b.priority - a.priority);
    return () => { this.handlers = this.handlers.filter((q) => q !== h); };
  }

  /* ---------- Going places ---------- */
  /** Show the player's house, with the jetty in the picture when there is width for it. */
  private home(seconds: number): void { const id = this.game.store.state.player.house; if (this.houses.has(id)) this.frameHouse(id, seconds); }
  private frameHouse(id: Id, seconds: number): void {
    const { house } = this.houses.get(id)!, berth = BERTHS[house.berth] ?? BERTHS.b1, r = berthRect(berth, house.raft), wide = this.width > this.height * 1.2, open = this.focused.id === id && this.focused.cut === 'open';
    let { x0, z0, x1, z1 } = r;
    if (wide) { if (berth.edge === 'w') x0 -= GAP + 1.6; if (berth.edge === 'e') x1 += GAP + 1.6; }
    // An upright phone has no width to spare, so it shows the rooms rather than the whole raft.
    else if (open && Object.keys(house.rooms).length) {
      const o = berthOrigin(berth, house.raft), rects = Object.values(house.rooms).map(roomRect);
      x0 = o.x + Math.min(...rects.map((q) => q.x)) - 0.3; x1 = o.x + Math.max(...rects.map((q) => q.x + q.w)) + 0.3; z0 = o.z + Math.min(...rects.map((q) => q.z)) - 0.3;
    }
    const tall = open ? 3.3 : 5.5;
    void this.rig.frame([(x0 + x1) / 2, DECK_H + tall / 2 - 0.5, (z0 + z1) / 2], [x1 - x0, tall, z1 - z0], { yaw: DEFAULT_YAW, pitch: open ? DEFAULT_PITCH : 26 * Math.PI / 180, seconds });
  }
  /** A tap nobody else wanted: go and look at that house, or that empty berth. */
  private visit(hit: Hit): boolean {
    if (this.game.mode.id !== 'live') return false;
    const berths = this.game.store.state.houses;
    const near = (b: { x0: number; z0: number; x1: number; z1: number }) => hit.point.x > b.x0 - 1 && hit.point.x < b.x1 + 1 && hit.point.z > b.z0 - 1 && hit.point.z < b.z1 + 1;
    if (hit.house) {
      const away = Math.hypot(this.rig.shot.target[0] - hit.point.x, this.rig.shot.target[2] - hit.point.z) > 12;
      if (hit.house === this.focused.id && !away) return false;
      this.frameHouse(hit.house, 1.1);
      return true;
    }
    if (hit.kind !== 'water' && hit.kind !== 'jetty') return false;
    const berth = Object.values(BERTHS).find((b) => b.id === hit.id) ?? Object.values(BERTHS).find((b) => near(berthRect(b, MAX_RAFT)));
    if (!berth) return false;
    const owner = Object.values(berths).find((h) => h.berth === berth.id);
    // Water beside your own house is just water.
    if (owner) { if (owner.id === this.focused.id) return false; this.frameHouse(owner.id, 1.1); return true; }
    const r = berthRect(berth, { w: 12, d: 11 });
    void this.rig.frame([(r.x0 + r.x1) / 2, 1, (r.z0 + r.z1) / 2], [r.x1 - r.x0, 2, r.z1 - r.z0], { yaw: DEFAULT_YAW, pitch: DEFAULT_PITCH, seconds: 1.1 });
    return true;
  }

  /* ---------- Light ---------- */
  private light(dt: number): void {
    const clock = this.asIf ?? this.game.store.state.clock.minute;
    this.minute = this.frozen ? clock : followMinute(this.minute, clock, dt);
    const air = this.breathe(dt), d = overcast(daylightAt(this.minute, this.day), air, this.rain.flash);
    this.night = d.night; nightUniform.value = this.glow;
    this.sun.color.copy(d.sun); this.sun.intensity = d.sunPower;
    this.fill.color.copy(d.sky); this.fill.groundColor.copy(d.ground); this.fill.intensity = d.fill;
    this.renderer.toneMappingExposure = d.exposure;
    this.sky.set(d, air.cloud, air.rain); this.water.set(d); this.water.weather(air.rain, air.wind); this.harbour.setNight(this.glow, d, this.rig.camera, this.staged?.dim);
    this.scene.environmentIntensity = d.env;
    this.envAge += dt;
    const turned = Math.abs(this.minute - this.envMinute) + Math.abs(air.cloud - this.envCloud) * 60;
    if (turned > 60 && this.frozen || turned > 4 && this.envAge > 1.5) { this.scene.environment = this.sky.bakeEnvironment(); this.envMinute = this.minute; this.envCloud = air.cloud; this.envAge = 0; }
    this.placeShadow(); this.placeLamps(this.glow);
    const shot = this.rig.shot, all = [...this.houses.values()].map((m) => ({ house: m.house, on: m.view.group as Object3D })), open = this.focused.cut === 'open' ? all.find((h) => h.house.id === this.focused.id) ?? null : null;
    this.rain.update(dt, air, d, { x: shot.target[0], z: shot.target[2], distance: shot.distance, pixel: 2 * Math.tan(this.rig.camera.fov * Math.PI / 360) / this.height }, all, open, this.frozen);
  }
  /** The weather as shown, a step behind the weather as it is, so nothing in the sky ever snaps. */
  private breathe(dt: number): Weather {
    const to = this.game.services.find('weather')?.now() ?? DRY, k = this.frozen ? 1 : 1 - Math.exp(-dt * 0.9), a = this.air;
    a.kind = to.kind; for (const n of ['rain', 'wind', 'cloud', 'storm'] as const) { a[n] += (to[n] - a[n]) * k; if (Math.abs(to[n] - a[n]) < 0.002) a[n] = to[n]; }
    return a;
  }
  /** The shadow picture covers the house in focus while it is in view, otherwise the middle of the screen. */
  private placeShadow(): void {
    const shot = this.rig.shot, m = this.focused.id ? this.houses.get(this.focused.id) : undefined;
    let x = shot.target[0], z = shot.target[2], reach = [13, 18, 25, 34].find((q) => q >= shot.distance * 0.52) ?? 34;
    if (m) {
      const cx = m.rest.x + m.house.raft.w / 2, cz = m.rest.z + m.house.raft.d / 2;
      if (Math.hypot(cx - x, cz - z) < 10) { x = cx; z = cz; reach = Math.max(reach, Math.hypot(m.house.raft.w, m.house.raft.d) / 2 + 5); }
    }
    if (this.quality === 'low') reach = Math.min(reach, 18);
    // Whole steps of a couple of metres keep edges from crawling as the camera pans.
    x = Math.round(x / 2) * 2; z = Math.round(z / 2) * 2;
    const c = this.sun.shadow.camera;
    if (reach !== this.shadowReach) { this.shadowReach = reach; Object.assign(c, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 150 }); c.updateProjectionMatrix(); }
    this.sun.target.position.set(x, 0, z);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.day.sunDir, 75);
  }
  /** Few real lights, moved to wherever the camera looks: one in the open house, the rest on the nearest poles. */
  private placeLamps(night: number): void {
    const lit = Math.min(1, Math.max(0, (night - 0.35) / 0.45)), t = this.rig.shot.target, m = this.focused.id && this.focused.cut === 'open' ? this.houses.get(this.focused.id) : undefined;
    const set = this.staged?.lamps;
    if (set) { this.lamps.forEach((l, i) => { const p = set[i]; if (p) l.position.set(p.x, p.y, p.z); l.intensity = p ? lit * (this.staged?.power ?? 19) : 0; }); return; }
    const poles = [...this.harbour.lamps].sort((a, b) => Math.hypot(a.x - t[0], a.z - t[2]) - Math.hypot(b.x - t[0], b.z - t[2]));
    this.lamps.forEach((l, i) => {
      if (i === 0 && m) { l.position.set(m.rest.x + m.house.raft.w / 2, DECK_H + 2.6, m.rest.z + m.house.raft.d * 0.45); l.intensity = lit * 26; }
      else { l.position.copy(poles[i]); l.intensity = lit * 19; }
    });
  }

  /* ---------- Frames ---------- */
  update(dt: number): void {
    if (this.lost || document.hidden) { this.last = performance.now(); return; }
    this.gestures.tick(performance.now());
    this.rig.update(dt);
    const cam = this.rig.camera;
    if (this.stage || cam.position.distanceToSquared(this.seenFrom) > 1e-6) { this.seenFrom.copy(cam.position); this.pace.stir(); }
    const span = this.frozen ? dt : this.pace.due(dt);
    if (!span) return;
    // Slow frames we asked for say nothing about the tablet.
    if (this.pace.resting) this.watch.reset(); else this.measure();
    this.last = performance.now();
    this.syncHouses();
    this.water.advance(span);
    this.bob(span);
    this.stage?.update?.(span);
    this.draw(span);
  }
  renderOnce(): void { if (!this.lost) { this.syncHouses(); this.draw(0); } }

  private draw(dt: number): void {
    const r = this.renderer;
    r.info.reset();
    if (this.stage) { r.shadowMap.autoUpdate = true; r.render(this.stage.scene, this.stage.camera); return; }
    this.light(dt);
    const cam = this.rig.camera;
    for (const { view } of this.houses.values()) view.update(dt, cam, this.glow);
    this.clearView();
    const size = r.getDrawingBufferSize(buffer);
    this.frame++;
    // Once for every pass, instead of once each: people have a lot of joints.
    this.scene.updateMatrixWorld();
    // Below high, shadows and reflections take turns; nobody walks fast enough to show it.
    const every = this.quality === 'high' || dt === 0;
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = every || this.frame % 2 === 0;
    // Between sun and moon nothing casts a shadow worth drawing.
    if (this.day.sunPower < 0.2 && this.sun.shadow.map) r.shadowMap.needsUpdate = false;
    if (every || this.frame % 2) {
      const skip = this.staged?.unmirrored?.filter((o) => o.visible) ?? []; for (const o of skip) o.visible = false;
      this.water.reflect(r, this.scene, cam, size.x, size.y);
      for (const o of skip) o.visible = true;
    }
    if (this.occlusion) this.occlusion.render(r, this.scene, cam, size.x, size.y); else r.render(this.scene, cam);
  }
  /** From down at eye height the house in front would fill the picture, so while it is in the way it is not drawn. */
  private clearView(): void {
    const { pitch, distance, target, yaw } = this.rig.shot, low = pitch < 0.4, eye = this.rig.camera.position, side = distance * 0.12;
    for (const [id, m] of this.houses) {
      let hide = false;
      if (low && id !== this.focused.id) {
        const r = berthRect(BERTHS[m.house.berth] ?? BERTHS.b1, m.house.raft);
        block.min.set(r.x0 - 1, -1, r.z0 - 1); block.max.set(r.x1 + 1, 8, r.z1 + 1);
        for (const k of [-1, 0, 1]) {
          aim.set(target[0] + Math.cos(yaw) * side * k, target[1], target[2] - Math.sin(yaw) * side * k);
          const far = aim.distanceTo(eye), hit = sight.set(eye, aim.sub(eye).normalize()).intersectBox(block, aim);
          if (block.containsPoint(eye) || (hit && hit.distanceTo(eye) < far)) hide = true;
        }
      }
      m.view.group.visible = !hide;
    }
  }
  dispose(): void {
    this.unlisten(); this.sizer.disconnect(); this.offs.forEach((f) => f());
    for (const m of this.houses.values()) m.view.dispose();
    this.sky.dispose(); this.water.dispose(); this.harbour.dispose(); this.rain.dispose(); this.occlusion?.dispose(); this.renderer.dispose(); this.renderer.domElement.remove();
  }
}
/** A raft's origin when its middle is at a point. */
function middleAt(p: { x: number; z: number; rot: number }, raft: { w: number; d: number }, y: number): { x: number; y: number; z: number; rot: number } {
  const c = Math.cos(p.rot), s = Math.sin(p.rot), hw = raft.w / 2, hd = raft.d / 2;
  return { x: p.x - (c * hw + s * hd), y, z: p.z - (-s * hw + c * hd), rot: p.rot };
}
const turn = new Quaternion(), lean = new Euler(), mid = new Vector3(), buffer = new Vector2(), block = new Box3(), sight = new Ray(), aim = new Vector3();
function remembered(): number | null {
  try { const v = localStorage.getItem(STEP_KEY); return v === null ? null : Math.min(LADDER.length - 1, Math.max(0, Number(v) || 0)); } catch { return null; }
}
