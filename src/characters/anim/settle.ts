import { Quaternion, Vector3 } from 'three';
import type { Poser } from './poser';

const q = new Quaternion(), r = new Quaternion(), v = new Vector3();
/** A turn as an axis times an angle, the short way round. */
function turnOf(a: Quaternion, out: Float32Array, i: number): void {
  const s = Math.hypot(a.x, a.y, a.z), w = a.w < 0 ? -1 : 1;
  if (s < 1e-7) { out[i] = out[i + 1] = out[i + 2] = 0; return; }
  const k = (2 * Math.atan2(s, a.w * w) * w) / s; out[i] = a.x * k; out[i + 1] = a.y * k; out[i + 2] = a.z * k;
}

/**
 * Carries a body from one movement into the next. When the movement changes it keeps the gap between
 * where every joint is and where the new movement wants it, and how fast the joint was going, and lets
 * the gap close like a soft spring. So nothing jumps and nothing stops dead, however often plans change.
 */
export class Settle {
  private gap: Float32Array; private rate: Float32Array; private was: Float32Array; private last: Quaternion[]; private hips = new Vector3(); private seen = 0; private soft = 0; private due: number | null = null; private left = 0;
  constructor(joints: number) { const n = joints * 3 + 3; this.gap = new Float32Array(n); this.rate = new Float32Array(n); this.was = new Float32Array(n); this.last = Array.from({ length: joints }, () => new Quaternion()); }

  /** The movement changes with the next frame. `seconds`: about how long the change should take. 0 forgets everything. */
  begin(seconds: number): void { if (seconds <= 0) { this.seen = 0; this.left = 0; this.due = null; } else this.due = seconds; }
  /** The body's own ground has moved by this much, though the body has not. */
  hop(y: number): void { this.hips.y -= y; }

  apply(p: Poser, dt: number): void {
    const { gap, rate, was, last } = this, n = last.length, h = n * 3;
    if (this.due !== null && this.seen > 0) {
      // Joints swing no faster than this into a change, or one quick step could throw an arm.
      const most = 5; this.soft = 5.2 / this.due; this.left = this.due * 2.2;
      for (let i = 0; i < n; i++) turnOf(q.copy(last[i]).multiply(r.copy(p.q[i]).invert()), gap, i * 3);
      v.copy(this.hips).sub(p.hips).toArray(gap, h);
      for (let i = 0; i < gap.length; i++) rate[i] = this.seen > 1 ? Math.max(-most, Math.min(most, was[i])) : 0;
    }
    this.due = null;
    if (this.left > 0 && dt > 0) {
      this.left -= dt; const w = this.soft, e = Math.exp(-w * dt);
      for (let i = 0; i < gap.length; i++) { const x = gap[i], c = rate[i] + w * x; gap[i] = (x + c * dt) * e; rate[i] = (rate[i] - w * c * dt) * e; }
    }
    if (this.left > 0) {
      for (let i = 0; i < n; i++) {
        const x = gap[i * 3], y = gap[i * 3 + 1], z = gap[i * 3 + 2], a = Math.hypot(x, y, z);
        if (a > 1e-5) p.q[i].premultiply(q.setFromAxisAngle(v.set(x / a, y / a, z / a), a));
      }
      p.hips.x += gap[h]; p.hips.y += gap[h + 1]; p.hips.z += gap[h + 2];
    }
    if (dt > 0) {
      if (this.seen) { for (let i = 0; i < n; i++) { turnOf(q.copy(p.q[i]).multiply(r.copy(last[i]).invert()), was, i * 3); } v.copy(p.hips).sub(this.hips).toArray(was, h); for (let i = 0; i < was.length; i++) was[i] /= dt; }
      this.seen = Math.min(2, this.seen + 1);
    } else if (!this.seen) this.seen = 1;
    for (let i = 0; i < n; i++) last[i].copy(p.q[i]); this.hips.copy(p.hips);
  }
}
