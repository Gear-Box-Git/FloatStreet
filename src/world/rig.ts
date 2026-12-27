import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { clamp } from '@/core/util';
import { DECK_H } from '@/build/contracts';
import type { CameraRig, CameraShot } from './contracts';

const RAD = Math.PI / 180;
export const FOV = 28;
/** From the front right and above, as in the concept picture. */
export const DEFAULT_YAW = 17 * RAD, DEFAULT_PITCH = 35 * RAD;
type Vec = [number, number, number];
type Insets = { top: number; right: number; bottom: number; left: number };
interface Tween { from: CameraShot; to: CameraShot; t: number; seconds: number; done: () => void }

/** Unit vectors for a yaw and pitch: towards the camera, screen right, screen up. */
function axes(yaw: number, pitch: number) {
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  return { back: new Vector3(sy * cp, sp, cy * cp), right: new Vector3(cy, 0, -sy), up: new Vector3(-sy * sp, cp, -cy * sp) };
}

/**
 * Smallest shot that holds a box, centred in the free part of the screen. `tanX` and `tanY` are the
 * half-widths of that part at distance 1.
 */
export function fitBox(centre: Vec, size: Vec, yaw: number, pitch: number, tanX: number, tanY: number): { target: Vec; distance: number } {
  const { back, right, up } = axes(yaw, pitch), t = new Vector3(...centre), p = new Vector3();
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new Vector3(centre[0] + (i & 1 ? 0.5 : -0.5) * size[0], centre[1] + (i & 2 ? 0.5 : -0.5) * size[1], centre[2] + (i & 4 ? 0.5 : -0.5) * size[2]));
  let distance = 1;
  // Perspective pushes near corners outwards, so re-centre on what is seen and fit again.
  for (let pass = 0; pass < 6; pass++) {
    distance = 0.5;
    for (const c of corners) { p.copy(c).sub(t); distance = Math.max(distance, p.dot(back) + Math.max(Math.abs(p.dot(right)) / tanX, Math.abs(p.dot(up)) / tanY)); }
    let l = Infinity, r = -Infinity, b = Infinity, a = -Infinity;
    for (const c of corners) { p.copy(c).sub(t); const d = distance - p.dot(back), x = p.dot(right) / d, y = p.dot(up) / d; l = Math.min(l, x); r = Math.max(r, x); b = Math.min(b, y); a = Math.max(a, y); }
    t.addScaledVector(right, (l + r) / 2 * distance).addScaledVector(up, (a + b) / 2 * distance);
  }
  return { target: [t.x, t.y, t.z], distance };
}

/** The camera and everything that moves it. Knows nothing about the DOM, so tests can drive it. */
export class Rig implements CameraRig {
  readonly camera = new PerspectiveCamera(FOV, 1.6, 0.5, 1400);
  limits = { minDistance: 6, maxDistance: 95, minPitch: 9 * RAD, maxPitch: 78 * RAD };
  bounds = { x0: -Infinity, z0: -Infinity, x1: Infinity, z1: Infinity };
  free = true;
  /** Skips long moves and coasting. */
  calm = false;
  private now: CameraShot = { target: [0, DECK_H, 0], yaw: DEFAULT_YAW, pitch: DEFAULT_PITCH, distance: 30 };
  private tween: Tween | null = null;
  private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  private shown: Insets = { ...this.insets };
  private w = 1280; private h = 800;
  private coast = { x: 0, z: 0, yaw: 0, pitch: 0 };
  /** The last framing asked for, kept until the player moves, so turning the tablet frames it again. */
  private framed: { centre: Vec; size: Vec; yaw: number; pitch: number } | null = null;

  get shot(): CameraShot { return { ...this.now, target: [...this.now.target] }; }
  get moving(): boolean { return !!this.tween; }

  resize(w: number, h: number): void {
    if (w === this.w && h === this.h) return;
    this.w = Math.max(1, w); this.h = Math.max(1, h);
    this.refit(0);
    this.apply();
  }
  setInsets(i: Insets): void {
    const o = this.insets;
    if (i.top === o.top && i.right === o.right && i.bottom === o.bottom && i.left === o.left) return;
    this.insets = { ...i };
    this.refit(0.45);
  }
  private refit(seconds: number): void {
    if (!this.framed) return;
    const f = this.framed, running = this.tween;
    const s = this.fit(f.centre, f.size, f.yaw, f.pitch);
    // Someone may be waiting for the move in progress: retarget it rather than replace it.
    if (running) { running.to = { ...running.to, ...s }; if (seconds === 0) this.shown = { ...this.insets }; return; }
    if (seconds === 0) { this.now = { yaw: f.yaw, pitch: f.pitch, ...s }; this.shown = { ...this.insets }; }
    else void this.start({ yaw: f.yaw, pitch: f.pitch, ...s }, seconds);
  }

  go(shot: Partial<CameraShot>, seconds = 0.9): Promise<void> {
    this.framed = null;
    return this.start(shot, seconds);
  }
  frame(centre: Vec, size: Vec, opts: { yaw?: number; pitch?: number; seconds?: number } = {}): Promise<void> {
    const yaw = opts.yaw ?? this.now.yaw, pitch = opts.pitch ?? this.now.pitch;
    this.framed = { centre: [...centre], size: [...size], yaw, pitch };
    return this.start({ yaw, pitch, ...this.fit(centre, size, yaw, pitch) }, opts.seconds ?? 0.9);
  }
  private tracked: { at: () => Vec | null; size: Vec; yaw: number; pitch: number } | null = null;
  follow(at: () => Vec | null, size: Vec, opts: { yaw?: number; pitch?: number } = {}): void {
    this.stop(); this.framed = null;
    this.tracked = { at, size, yaw: opts.yaw ?? this.now.yaw, pitch: opts.pitch ?? this.now.pitch };
  }
  private keepUp(dt: number): void {
    const f = this.tracked!, c = f.at();
    if (!c) return;
    const s = this.fit(c, f.size, f.yaw, f.pitch), k = 1 - Math.exp(-dt * 2), n = this.now, near = (a: number, b: number) => a + (b - a) * k;
    this.now = { target: [0, 1, 2].map((i) => near(n.target[i], s.target[i])) as Vec, distance: near(n.distance, s.distance), yaw: near(n.yaw, f.yaw), pitch: near(n.pitch, f.pitch) };
  }
  private fit(centre: Vec, size: Vec, yaw: number, pitch: number): { target: Vec; distance: number } {
    const i = this.insets, focal = this.h / 2 / Math.tan(FOV * RAD / 2), pad = 0.94;
    const fw = Math.max(80, this.w - i.left - i.right), fh = Math.max(80, this.h - i.top - i.bottom);
    const f = fitBox(centre, size, yaw, pitch, fw / 2 / focal * pad, fh / 2 / focal * pad);
    return { target: f.target, distance: clamp(f.distance, this.limits.minDistance, this.limits.maxDistance) };
  }

  private start(shot: Partial<CameraShot>, seconds: number): Promise<void> {
    this.stop(); this.tracked = null;
    const to: CameraShot = { ...this.now, ...shot, target: [...(shot.target ?? this.now.target)] };
    to.pitch = clamp(to.pitch, this.limits.minPitch, this.limits.maxPitch);
    to.distance = clamp(to.distance, this.limits.minDistance, this.limits.maxDistance);
    // Turn the short way round.
    to.yaw = this.now.yaw + MathUtils.euclideanModulo(to.yaw - this.now.yaw + Math.PI, Math.PI * 2) - Math.PI;
    if (seconds <= 0 || this.calm) { this.now = to; this.shown = { ...this.insets }; this.apply(); return Promise.resolve(); }
    return new Promise((done) => { this.tween = { from: this.shot, to, t: 0, seconds, done }; });
  }
  /** Drop any move in progress. Whoever waits for it is let go. */
  stop(): void {
    const t = this.tween;
    this.tween = null; this.still();
    t?.done();
  }

  update(dt: number): void {
    const k = this.calm ? 1 : 1 - Math.exp(-dt * 9), s = this.shown, i = this.insets;
    for (const side of ['top', 'right', 'bottom', 'left'] as const) s[side] += (i[side] - s[side]) * k;
    const t = this.tween;
    if (this.tracked) this.keepUp(dt);
    else if (t) {
      t.t = Math.min(1, t.t + dt / t.seconds);
      const e = t.t < 0.5 ? 4 * t.t ** 3 : 1 - (-2 * t.t + 2) ** 3 / 2, mix = (a: number, b: number) => a + (b - a) * e;
      this.now = {
        target: [0, 1, 2].map((n) => mix(t.from.target[n], t.to.target[n])) as Vec, yaw: mix(t.from.yaw, t.to.yaw), pitch: mix(t.from.pitch, t.to.pitch),
        distance: Math.exp(mix(Math.log(t.from.distance), Math.log(t.to.distance))),
      };
      if (t.t >= 1) { this.tween = null; t.done(); }
    } else {
      const c = this.coast, slow = Math.exp(-dt * 4.5);
      if (Math.abs(c.x) + Math.abs(c.z) > 0.02 || Math.abs(c.yaw) + Math.abs(c.pitch) > 0.002) {
        this.now.target[0] += c.x * dt; this.now.target[2] += c.z * dt; this.now.yaw += c.yaw * dt; this.now.pitch += c.pitch * dt;
        c.x *= slow; c.z *= slow; c.yaw *= slow; c.pitch *= slow;
        this.contain();
      }
    }
    this.apply();
  }

  private contain(): void {
    const n = this.now, b = this.bounds, l = this.limits;
    n.target[0] = clamp(n.target[0], b.x0, b.x1); n.target[2] = clamp(n.target[2], b.z0, b.z1);
    n.pitch = clamp(n.pitch, l.minPitch, l.maxPitch); n.distance = clamp(n.distance, l.minDistance, l.maxDistance);
  }
  private apply(): void {
    const n = this.now, s = this.shown, cam = this.camera, { back } = axes(n.yaw, n.pitch);
    cam.position.set(...n.target).addScaledVector(back, n.distance);
    // Tall framings can put the target below the deck; the camera itself never goes under.
    cam.position.y = Math.max(1.2, cam.position.y);
    cam.up.set(0, 1, 0); cam.lookAt(...n.target);
    cam.aspect = this.w / this.h; // At eye height, lamp wires and the next boat along can hang right in front of the lens.
    cam.near = n.pitch < 0.3 ? n.distance * 0.42 : clamp(n.distance * 0.06, 0.3, 4);
    // Shifting the lens keeps the subject in the middle of the space the panels leave.
    cam.setViewOffset(this.w, this.h, (s.right - s.left) / 2, (s.bottom - s.top) / 2, this.w, this.h);
    cam.updateMatrixWorld();
  }

  /* ---------- Fingers. Pixels are measured from the top left of the view. ---------- */
  still(): void { this.coast.x = this.coast.z = this.coast.yaw = this.coast.pitch = 0; }
  /** A finger has taken hold: drop any move and forget automatic framing. */
  grab(): void { this.stop(); this.framed = null; this.tracked = null; }

  /** Ray through a pixel. */
  ray(x: number, y: number): { origin: Vector3; dir: Vector3 } {
    const p = new Vector3(x / this.w * 2 - 1, 1 - y / this.h * 2, 0.5).unproject(this.camera);
    return { origin: this.camera.position.clone(), dir: p.sub(this.camera.position).normalize() };
  }
  /** Ground under a pixel. Near the horizon the ray is bent down so a pan cannot fling the view away. */
  ground(x: number, y: number): Vector3 {
    const { origin, dir } = this.ray(x, y);
    const down = Math.min(dir.y, -0.12);
    return origin.addScaledVector(dir, (DECK_H - origin.y) / down).setY(DECK_H);
  }
  pan(x0: number, y0: number, x1: number, y1: number): void {
    const a = this.ground(x0, y0), b = this.ground(x1, y1);
    this.now.target[0] += a.x - b.x; this.now.target[2] += a.z - b.z;
    this.contain(); this.apply();
  }
  /** Zoom by `ratio` (>1 = closer) and turn about whatever is under the pixel. */
  zoomTurn(x: number, y: number, ratio: number, turn: number): void {
    const before = this.ground(x, y);
    this.now.distance /= ratio; this.now.yaw += turn;
    this.contain(); this.apply();
    const after = this.ground(x, y);
    this.now.target[0] += before.x - after.x; this.now.target[2] += before.z - after.z;
    this.contain(); this.apply();
  }
  orbit(turn: number, tilt: number): void {
    this.now.yaw += turn; this.now.pitch += tilt;
    this.contain(); this.apply();
  }
  /** Let go while moving. Pixels per second. */
  fling(x: number, y: number, vx: number, vy: number): void {
    if (this.calm || Math.hypot(vx, vy) < 60) return;
    const step = 1 / 60, a = this.ground(x, y), b = this.ground(x + vx * step, y + vy * step), cap = this.now.distance * 1.6;
    this.coast.x = clamp((a.x - b.x) / step, -cap, cap); this.coast.z = clamp((a.z - b.z) / step, -cap, cap);
  }
  spin(turn: number, tilt: number): void { if (!this.calm) { this.coast.yaw = clamp(turn, -4, 4); this.coast.pitch = clamp(tilt, -2, 2); } }
}
