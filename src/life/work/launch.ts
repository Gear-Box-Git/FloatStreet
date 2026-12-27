/** The harbour launch: it comes in for whoever is off to work, and brings them back. Nothing here is saved. */
import { JETTY_Y } from '@/world/berths';
import type { Id } from '@/core/types';
import type { Launch as Seen } from './contracts';

type Pt = [number, number];
/** Alongside the end of the jetty. People step on and off at STEP. */
export const MOORED = { x: 1.3, z: 17.15 }, STEP = { x: 1.05, y: JETTY_Y, z: 15.35 };
/** In from the west past the front of the houses, alongside, then round in a loop and off the way it came. */
const IN: Pt[] = [[-66, 12], [-44, 11], [-22, 12.5], [-9, 16], [-3, 17.1], [MOORED.x, MOORED.z]];
const OUT: Pt[] = [[MOORED.x, MOORED.z], [5, 17.3], [9.5, 19], [10.5, 23], [6, 25.6], [-3, 23.5], [-16, 17], [-36, 12.5], [-66, 12]];
/** A smooth line through points, as points a set distance apart. */
function smooth(p: Pt[]): Pt[] {
  const out: Pt[] = [], at = (i: number) => p[Math.max(0, Math.min(p.length - 1, i))];
  for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < 16; k++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], t = k / 16;
    out.push([0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t)) as Pt);
  }
  return [...out, p.at(-1)!];
}
interface Course { pts: Pt[]; along: number[]; length: number }
const course = (p: Pt[]): Course => { const pts = smooth(p), along = [0]; for (let i = 1; i < pts.length; i++) along.push(along[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, along, length: along.at(-1)! }; };
const COURSES = { in: course(IN), out: course(OUT) };
const CRUISE = 4.2, EASE = 0.55;

export class LaunchBoat {
  phase: 'gone' | 'in' | 'moored' | 'out' = 'gone';
  /** Aboard, or on the way to it, so nobody else counts on a seat. */
  booked: Id | null = null; aboard: Id | null = null;
  private s = 0; private v = 0; private idle = 0;
  readonly at: Seen = { x: IN[0][0], z: IN[0][1], heading: Math.PI / 2, speed: 0, on: null };
  get free(): boolean { return this.phase === 'gone' && !this.booked; }
  /** Send it for somebody waiting on the jetty, or home with them aboard. */
  call(id: Id, aboard: boolean): void { this.booked = id; this.aboard = aboard ? id : null; this.phase = 'in'; this.s = 0; this.v = CRUISE; this.idle = 0; this.place(); }
  leave(): void { if (this.phase === 'moored') { this.phase = 'out'; this.s = 0; this.v = 0; } }
  /** They changed their mind, or were called away. It does not wait about. */
  forget(id: Id): void { if (this.booked !== id && this.aboard !== id) return; if (this.aboard === id) this.aboard = null; if (this.booked === id) this.booked = null; this.leave(); }
  /** Where somebody sitting in the stern is, and which way they face. */
  seat(): { x: number; y: number; z: number; heading: number } { const { x, z, heading: h } = this.at; return { x: x - Math.sin(h) * 1.14, y: 0.17, z: z - Math.cos(h) * 1.14, heading: h }; }
  step(dt: number): void {
    if (this.phase === 'gone') return;
    if (this.phase === 'moored') { this.idle += dt; this.at.speed = 0; if (!this.booked && this.idle > 3) this.leave(); return; }
    const c = COURSES[this.phase], left = c.length - this.s, want = this.phase === 'in' ? Math.min(CRUISE, 0.25 + Math.sqrt(2 * EASE * left)) : CRUISE;
    this.v += Math.max(-1.6 * dt, Math.min(EASE * 1.6 * dt, want - this.v)); this.s += Math.min(left, this.v * dt); this.at.speed = this.v;
    if (this.s >= c.length - 0.01) { if (this.phase === 'in') { this.phase = 'moored'; this.idle = 0; this.v = 0; } else { this.phase = 'gone'; this.aboard = this.booked = null; this.at.speed = 0; } }
    this.place();
  }
  private place(): void {
    if (this.phase === 'gone') { this.at.on = null; return; }
    const c = COURSES[this.phase === 'out' ? 'out' : 'in'], s = this.phase === 'moored' ? c.length : this.s;
    let i = 1; while (i < c.along.length - 1 && c.along[i] < s) i++;
    const a = c.pts[i - 1], b = c.pts[i], t = (s - c.along[i - 1]) / Math.max(1e-6, c.along[i] - c.along[i - 1]);
    const want = Math.atan2(b[0] - a[0], b[1] - a[1]), gap = Math.atan2(Math.sin(want - this.at.heading), Math.cos(want - this.at.heading));
    Object.assign(this.at, { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, heading: this.s < 0.5 && this.phase === 'in' ? want : this.at.heading + gap * 0.35, on: this.aboard });
  }
}
