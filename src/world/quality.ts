import type { Quality } from './contracts';

export interface Tier { quality: Quality; /** Highest device pixels per CSS pixel. */ ratio: number; ao: boolean }
/** From best to cheapest. `auto` walks down this list and never climbs back by itself, so it cannot flicker. */
export const LADDER: Tier[] = [
  { quality: 'high', ratio: 1.75, ao: true },
  { quality: 'high', ratio: 1.5, ao: false },
  { quality: 'medium', ratio: 1.4, ao: false },
  { quality: 'medium', ratio: 1.15, ao: false },
  { quality: 'low', ratio: 1, ao: false },
  { quality: 'low', ratio: 0.75, ao: false },
];
export const stepFor = (q: Quality): number => LADDER.findIndex((t) => t.quality === q);
/** First guess before anything has been measured. */
export const guessStep = (cores: number, memoryGb: number): number => (cores >= 8 && memoryGb >= 6 ? 1 : cores >= 6 && memoryGb >= 4 ? 2 : 3);

/**
 * How often to draw. A 120 Hz screen gains nothing here but a flat battery, and once nobody has
 * touched the glass for a while, half of 60 is plenty for people pottering about.
 */
export class Pace {
  private owed = 0; private quiet = 0;
  constructor(private busyFps = 60, private restFps = 30, private after = 5) {}
  /** The player did something, or the camera is moving. */
  stir(): void { this.quiet = 0; }
  get resting(): boolean { return this.quiet > this.after; }
  /** Seconds to draw for, or 0 to leave the last picture up. */
  due(dt: number): number {
    this.quiet += dt; this.owed += dt;
    // A little early is fine: waiting for the exact moment would skip every other refresh.
    if (this.owed < 0.85 / (this.resting ? this.restFps : this.busyFps)) return 0;
    const span = this.owed; this.owed = 0;
    return span;
  }
}

/** Watches frame times and says when to step down. Slow start-up frames and long pauses do not count. */
export class FrameWatch {
  private settle = 2000; private spent = 0; private frames = 0;
  constructor(private slowMs = 26, private windowMs = 2500) {}
  /** Start again after a change or after the app was hidden. */
  reset(): void { this.settle = 2000; this.spent = 0; this.frames = 0; }
  sample(ms: number): boolean {
    if (ms > 400) { this.spent = 0; this.frames = 0; return false; }
    if (this.settle > 0) { this.settle -= ms; return false; }
    this.spent += ms; this.frames++;
    if (this.spent < this.windowMs) return false;
    const slow = this.spent / this.frames > this.slowMs;
    if (slow) this.reset(); else { this.spent = 0; this.frames = 0; }
    return slow;
  }
}
