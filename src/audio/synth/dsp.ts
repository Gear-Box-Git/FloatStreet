/** Small building blocks for making sound out of arithmetic. No Web Audio here, so all of it runs in Node and in a worker. */
export interface Sample {
  sr: number;
  /** One array per channel. */
  ch: Float32Array[];
  /** Seconds. Present on sounds that can be held for as long as needed. */
  loop?: [number, number];
}
export type Rand = () => number;
export const TAU = Math.PI * 2;
export const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
export const secs = (sr: number, s: number): Float32Array => new Float32Array(Math.max(1, Math.round(sr * s)));

/** Second-order filter (RBJ cookbook). `set` may be called while running to sweep it. */
export class Biquad {
  private b0 = 1; private b1 = 0; private b2 = 0; private a1 = 0; private a2 = 0;
  private z1 = 0; private z2 = 0;
  constructor(private type: 'lp' | 'hp' | 'bp' | 'peak', private sr: number, f: number, q = 0.707, gainDb = 0) { this.set(f, q, gainDb); }
  set(f: number, q = 0.707, gainDb = 0): this {
    const w = TAU * Math.min(f, this.sr * 0.47) / this.sr, c = Math.cos(w), al = Math.sin(w) / (2 * q);
    let b0: number, b1: number, b2: number, a0 = 1 + al, a2 = 1 - al;
    if (this.type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; }
    else if (this.type === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; }
    else if (this.type === 'bp') { b0 = al; b1 = 0; b2 = -al; }
    else { const A = 10 ** (gainDb / 40); b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = (-2 * c) / a0; this.a2 = a2 / a0;
    return this;
  }
  run(x: number): number {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}
export function filter(buf: Float32Array, ...fs: Biquad[]): Float32Array {
  for (let i = 0; i < buf.length; i++) { let v = buf[i]; for (const f of fs) v = f.run(v); buf[i] = v; }
  return buf;
}

/** Adds a ringing sine that fades by 60 dB in `t60` seconds: one mode of a struck thing. */
export function ring(out: Float32Array, sr: number, at: number, f: number, amp: number, t60: number, phase = 0): void {
  if (f >= sr * 0.46) return;
  const start = Math.round(at * sr), w = TAU * f / sr, r = 10 ** (-3 / (t60 * sr)), k = 2 * r * Math.cos(w), r2 = r * r;
  let y1 = amp * Math.sin(phase - w) / r, y2 = amp * Math.sin(phase - 2 * w) / r2;
  const end = Math.min(out.length, start + Math.round(t60 * 1.2 * sr));
  for (let i = start; i < end; i++) { const y = k * y1 - r2 * y2; y2 = y1; y1 = y; out[i] += y; }
}
/** Modes as [frequency ratio, level, seconds to fade]. */
export function strike(out: Float32Array, sr: number, at: number, f: number, amp: number, modes: readonly (readonly [number, number, number])[]): void {
  for (const [ratio, a, t] of modes) ring(out, sr, at, f * ratio, amp * a, t);
}

export interface Hiss { at?: number; dur: number; amp: number; attack?: number; from: number; to?: number; q?: number; type?: 'lp' | 'hp' | 'bp'; curve?: number }
/** A burst of filtered noise that can sweep in pitch. */
export function hiss(out: Float32Array, sr: number, rand: Rand, o: Hiss): void {
  const start = Math.round((o.at ?? 0) * sr), n = Math.round(o.dur * sr), att = Math.max(1, (o.attack ?? 0.003) * sr), to = o.to ?? o.from;
  const f = new Biquad(o.type ?? 'bp', sr, o.from, o.q ?? 1), curve = o.curve ?? 2;
  for (let i = 0; i < n && start + i < out.length; i++) {
    const t = i / n;
    if (o.to !== undefined && i % 32 === 0) f.set(o.from * (to / o.from) ** t, o.q ?? 1);
    const e = i < att ? i / att : (1 - (i - att) / Math.max(1, n - att)) ** curve;
    out[start + i] += f.run(rand() * 2 - 1) * e * o.amp;
  }
}
export interface Glide { at?: number; dur: number; from: number; to?: number; amp: number; attack?: number; curve?: number; harmonics?: readonly number[]; vibrato?: [number, number] }
/** A steady tone that can slide, with chosen harmonics. */
export function glide(out: Float32Array, sr: number, o: Glide): void {
  const start = Math.round((o.at ?? 0) * sr), n = Math.round(o.dur * sr), att = Math.max(1, (o.attack ?? 0.005) * sr), to = o.to ?? o.from, hs = o.harmonics ?? [1];
  let ph = 0;
  for (let i = 0; i < n && start + i < out.length; i++) {
    const t = i / n;
    let f = o.from * (to / o.from) ** t;
    if (o.vibrato) f *= 1 + o.vibrato[1] * Math.sin(TAU * o.vibrato[0] * i / sr);
    ph += TAU * f / sr;
    let v = 0;
    for (let h = 0; h < hs.length; h++) if (hs[h] && f * (h + 1) < sr * 0.45) v += hs[h] * Math.sin(ph * (h + 1));
    const e = i < att ? i / att : (1 - (i - att) / Math.max(1, n - att)) ** (o.curve ?? 1.6);
    out[start + i] += v * e * o.amp;
  }
}

export const peak = (ch: Float32Array[]): number => { let p = 0; for (const c of ch) for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > p) p = a; } return p; };
export function scale(ch: Float32Array[], g: number): void { for (const c of ch) for (let i = 0; i < c.length; i++) c[i] *= g; }
/** Loudest 80 ms, as RMS. A fairer measure of how loud a short sound seems than its peak. */
export function loudest(ch: Float32Array[], sr: number): number {
  const win = Math.max(1, Math.round(sr * 0.08)), hop = win >> 1; let best = 0;
  for (let s = 0; s === 0 || s + win <= ch[0].length; s += hop) {
    let e = 0; for (const c of ch) for (let i = s; i < Math.min(c.length, s + win); i++) e += c[i] * c[i];
    best = Math.max(best, e / win / ch.length);
  }
  return Math.sqrt(best);
}
/** Bring to a loudness without letting the peak pass `max`. */
export function level(ch: Float32Array[], sr: number, rms: number, max = 0.9): void {
  const r = loudest(ch, sr), p = peak(ch);
  if (r > 0 && p > 0) scale(ch, Math.min(rms / r, max / p));
}
export function dcBlock(buf: Float32Array): Float32Array {
  let x1 = 0, y1 = 0;
  for (let i = 0; i < buf.length; i++) { const x = buf[i]; y1 = x - x1 + 0.996 * y1; x1 = x; buf[i] = y1; }
  return buf;
}
/** Short ramps so nothing starts or stops with a click. */
export function edges(buf: Float32Array, sr: number, inS = 0.001, outS = 0.008): Float32Array {
  const a = Math.min(buf.length >> 1, Math.round(inS * sr)), b = Math.min(buf.length >> 1, Math.round(outS * sr));
  for (let i = 0; i < a; i++) buf[i] *= i / a;
  for (let i = 0; i < b; i++) buf[buf.length - 1 - i] *= i / b;
  return buf;
}
/** Blend the end of a stretch into what came before its start, so it can repeat without a seam. Returns loop points in seconds. */
export function seamless(ch: Float32Array[], sr: number, from: number, to: number, fade: number, equalPower = false): [number, number] {
  const a = Math.round(from * sr), b = Math.round(to * sr), n = Math.min(a, Math.round(fade * sr));
  for (const c of ch) for (let i = 0; i < n; i++) {
    const t = i / n, up = equalPower ? Math.sin(t * Math.PI / 2) : t, down = equalPower ? Math.cos(t * Math.PI / 2) : 1 - t;
    c[b - n + i] = c[b - n + i] * down + c[a - n + i] * up;
  }
  return [a / sr, b / sr];
}
