import type { GestureHandler, Hit, PointerInfo } from './contracts';

/** What the camera does with fingers nobody else wanted. */
export interface CameraHands {
  readonly free: boolean;
  /** A finger came down: stop coasting. */
  still(): void;
  /** The player is moving the view now. */
  grab(): void;
  pan(x0: number, y0: number, x1: number, y1: number): void;
  zoomTurn(x: number, y: number, ratio: number, turn: number): void;
  orbit(turn: number, tilt: number): void;
  fling(x: number, y: number, vx: number, vy: number): void;
  spin(turn: number, tilt: number): void;
}
export type PointerKind = 'touch' | 'mouse' | 'turn';   // turn = right or middle button
interface Finger { id: number; x: number; y: number; x0: number; y0: number; t0: number; kind: PointerKind; hit: Hit }

export const HOLD_MS = 450;
/** A fingertip rolls several pixels while pressing; a mouse does not. */
export const SLOP = { touch: 10, mouse: 4, turn: 4 };
const TURN = 0.0055, TILT = 0.0045;

/**
 * Decides what each finger means. A press goes to handlers first, highest priority first. If one
 * takes it, that handler owns the drag, and the camera keeps out. A press that stays put is a tap,
 * or after 450 ms a hold. Handlers see no `move` until the finger has really moved, so a tap never
 * nudges furniture. After a tap the owner gets `up` first, then everyone is offered `tap`.
 */
export class Gestures {
  private fingers = new Map<number, Finger>();
  private owner: GestureHandler | null = null;
  private state: 'idle' | 'press' | 'drag' | 'pan' | 'turn' | 'two' | 'spent' = 'idle';
  private lead: Finger | null = null;
  private held = false;
  private two: { kind: 'undecided' | 'pinch' | 'orbit'; gap: number; angle: number; mx: number; my: number; sep: number; travel: number; twist: number } | null = null;
  private trail: { x: number; y: number; t: number }[] = [];

  constructor(private camera: CameraHands, private pick: (x: number, y: number) => Hit, private handlers: () => readonly GestureHandler[]) {}

  get busy(): boolean { return this.fingers.size > 0; }
  private info(f: Finger): PointerInfo { return { x: f.x, y: f.y, fingers: this.fingers.size, id: f.id }; }

  down(id: number, x: number, y: number, t: number, kind: PointerKind): void {
    if (this.fingers.has(id)) this.cancel(id);
    const first = this.fingers.size === 0;
    const f: Finger = { id, x, y, x0: x, y0: y, t0: t, kind, hit: first && kind !== 'turn' ? this.pick(x, y) : NOTHING };
    this.fingers.set(id, f);
    if (first) {
      this.lead = f; this.held = false; this.owner = null; this.trail = [{ x, y, t }];
      this.camera.still();
      if (kind === 'turn') { if (this.camera.free) this.camera.grab(); this.state = 'turn'; return; }
      this.state = 'press';
      const p = this.info(f);
      this.owner = this.handlers().find((h) => h.down?.(p, f.hit)) ?? null;
      return;
    }
    // A stray second finger must not make anyone drop the sofa they are carrying.
    if (this.state === 'drag' || this.state === 'spent') return;
    if (this.owner) { this.owner.cancel?.(); this.owner = null; }
    this.startTwo();
  }

  move(id: number, x: number, y: number, t: number): void {
    const f = this.fingers.get(id);
    if (!f) return;
    const px = f.x, py = f.y;
    f.x = x; f.y = y;
    if (this.state === 'two') { this.moveTwo(); this.note(t); return; }
    if (f !== this.lead) return;
    if (this.state === 'press') {
      if (Math.hypot(x - f.x0, y - f.y0) < SLOP[f.kind]) return;
      this.state = this.owner ? 'drag' : 'pan';
      // Start the camera from here, or the view would jump by the slop.
      if (this.state === 'pan') { if (this.camera.free) this.camera.grab(); this.trail = [{ x, y, t }]; return; }
    }
    if (this.state === 'drag') this.owner!.move?.(this.info(f));
    else if (this.state === 'pan') { if (this.camera.free) this.camera.pan(px, py, x, y); this.note(t); }
    else if (this.state === 'turn') { if (this.camera.free) this.camera.orbit(-(x - px) * TURN, (y - py) * TILT); this.note(t); }
  }

  up(id: number, t: number): void {
    const f = this.fingers.get(id);
    if (!f) return;
    const p = this.info(f), owner = this.owner, state = this.state;
    this.fingers.delete(id);
    if (state === 'two') { this.leaveTwo(t); return; }
    if (f !== this.lead) return;
    this.state = this.fingers.size ? 'spent' : 'idle'; this.lead = null; this.owner = null;
    if (state === 'press') {
      owner?.up?.(p);
      if (!this.held) this.handlers().find((h) => h.tap?.(p, f.hit));
    } else if (state === 'drag') owner!.up?.(p);
    else if (state === 'pan' || state === 'turn') {
      const v = this.speed(t);
      if (!this.camera.free) return;
      if (state === 'pan') this.camera.fling(f.x, f.y, v.x, v.y); else this.camera.spin(-v.x * TURN, v.y * TILT);
    }
  }

  cancel(id: number): void {
    const f = this.fingers.get(id);
    if (!f) return;
    this.fingers.delete(id);
    if (f === this.lead || this.state === 'two') { this.owner?.cancel?.(); this.owner = null; this.lead = null; this.two = null; this.state = this.fingers.size ? 'spent' : 'idle'; }
  }
  /** Lose every finger, for example when the app goes to the background. */
  cancelAll(): void { for (const id of [...this.fingers.keys()]) this.cancel(id); }

  /** Call every frame; this is what notices a hold. */
  tick(t: number): void {
    const f = this.lead;
    if (this.state !== 'press' || !f || this.held || t - f.t0 < HOLD_MS) return;
    const p = this.info(f), taker = this.handlers().find((h) => h.hold?.(p, f.hit));
    if (!taker) return;
    this.held = true;
    // Holding hands the drag to whoever answered, so "press, wait, pull" is one movement.
    if (this.owner && this.owner !== taker) this.owner.cancel?.();
    this.owner = taker;
  }

  private pair(): [Finger, Finger] { const [a, b] = this.fingers.values(); return [a, b]; }
  private startTwo(): void {
    const [a, b] = this.pair();
    this.state = 'two'; this.lead = null; this.trail = [];
    if (this.camera.free) this.camera.grab();
    this.two = { kind: 'undecided', gap: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, sep: 0, travel: 0, twist: 0 };
  }
  private moveTwo(): void {
    const w = this.two;
    if (!w || this.fingers.size < 2) return;
    const [a, b] = this.pair(), gap = Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)), angle = Math.atan2(b.y - a.y, b.x - a.x), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    let turn = angle - w.angle; if (turn > Math.PI) turn -= Math.PI * 2; if (turn < -Math.PI) turn += Math.PI * 2;
    if (w.kind === 'undecided') {
      // Wait to see whether fingers part, twist, or travel together; mixing all three feels like ice.
      w.sep += gap - w.gap; w.twist += turn; w.travel = Math.hypot(mx - (a.x0 + b.x0) / 2, my - (a.y0 + b.y0) / 2);
      const pinch = Math.max(Math.abs(w.sep), Math.abs(w.twist) * gap / 2);
      if (Math.max(pinch, w.travel * 1.4) > 12) w.kind = pinch >= w.travel * 1.4 ? 'pinch' : 'orbit';
    } else if (this.camera.free) {
      if (w.kind === 'pinch') { this.camera.pan(w.mx, w.my, mx, my); this.camera.zoomTurn(mx, my, gap / Math.max(20, w.gap), turn); }
      else this.camera.orbit(-(mx - w.mx) * TURN, (my - w.my) * TILT);
    }
    w.gap = gap; w.angle = angle; w.mx = mx; w.my = my;
  }
  private leaveTwo(t: number): void {
    const kind = this.two?.kind;
    if (kind === 'orbit' && this.camera.free) { const v = this.speed(t); this.camera.spin(-v.x * TURN, v.y * TILT); }
    if (this.fingers.size >= 2) { this.startTwo(); return; }
    this.two = null;
    // The finger left behind carries on panning, but only once it moves again on purpose.
    const [left] = this.fingers.values();
    if (left && kind !== 'orbit') { left.x0 = left.x; left.y0 = left.y; this.lead = left; this.held = true; this.state = 'press'; left.t0 = Infinity; this.trail = [{ x: left.x, y: left.y, t }]; }
    else this.state = left ? 'spent' : 'idle';
  }

  private note(t: number): void {
    const p = this.state === 'two' && this.two ? { x: this.two.mx, y: this.two.my, t } : { x: this.lead!.x, y: this.lead!.y, t };
    this.trail.push(p);
    while (this.trail.length > 2 && t - this.trail[0].t > 90) this.trail.shift();
  }
  /** Pixels per second over the last moments; zero if the finger rested before lifting. */
  private speed(t: number): { x: number; y: number } {
    const a = this.trail[0], b = this.trail.at(-1);
    if (!a || !b || t - b.t > 60 || b.t - a.t < 8) return { x: 0, y: 0 };
    return { x: (b.x - a.x) / (b.t - a.t) * 1000, y: (b.y - a.y) / (b.t - a.t) * 1000 };
  }
}
const NOTHING: Hit = { kind: 'none', point: { x: 0, y: 0, z: 0 } as Hit['point'] };

/** Feed the machine from real pointer events. Returns a function that lets go. */
export function listen(el: HTMLElement, g: Gestures, camera: CameraHands): () => void {
  const at = (e: MouseEvent) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
  const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => { el.addEventListener(type, fn, o); return () => el.removeEventListener(type, fn, o); };
  const offs = [
    on('pointerdown', (e) => {
      try { el.setPointerCapture(e.pointerId); } catch { /* scripted events have no pointer to capture */ }
      g.down(e.pointerId, ...at(e), performance.now(), e.pointerType === 'mouse' ? (e.button === 0 ? 'mouse' : 'turn') : 'touch');
    }),
    on('pointermove', (e) => g.move(e.pointerId, ...at(e), performance.now())),
    on('pointerup', (e) => g.up(e.pointerId, performance.now())),
    on('pointercancel', (e) => g.cancel(e.pointerId)),
    on('contextmenu', (e) => e.preventDefault()),
    on('wheel', (e) => {
      e.preventDefault();
      if (!camera.free) return;
      const px = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      camera.grab();
      // Trackpad pinches arrive as ctrl+wheel with small numbers.
      camera.zoomTurn(...at(e), Math.exp(-px * (e.ctrlKey ? 0.01 : 0.0014)), 0);
    }, { passive: false }),
  ];
  const blur = () => g.cancelAll();
  window.addEventListener('blur', blur);
  return () => { offs.forEach((f) => f()); window.removeEventListener('blur', blur); };
}
