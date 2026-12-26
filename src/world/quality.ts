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
