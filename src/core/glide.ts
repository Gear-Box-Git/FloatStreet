/**
 * Follow something that moved steadily from `a` to `b` during this frame, closing in at `rate` a second.
 * Counting the way it went, not only where it ended up, keeps a late frame from showing as a lurch.
 */
export function glide(at: number, a: number, b: number, rate: number, dt: number): number {
  const e = Math.exp(-rate * dt), v = (b - a) / dt;
  return b - ((a - at) * e + (v / rate) * (1 - e));
}
