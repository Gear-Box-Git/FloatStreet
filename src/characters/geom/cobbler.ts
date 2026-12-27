import { blendW, type W } from './buf';
import { LC } from './body';
import { B } from './rig';
import { applique, sheet, type Ink, type Tailor } from './tailor';
import { mad, mix, norm, num, path, step, sub, type V3 } from './vec';

/**
 * Shoes on a rounder last than the foot. Every column starts at the welt, rises up the wall, turns over
 * the toe and climbs to the mouth of the shoe; boots carry on up the leg. Because one function describes
 * the whole upper, straps, laces and toe caps can be sewn on anywhere without floating off it.
 */
export interface Last {
  /** Thickness of the sole, and how far the heel is lifted. */ sole: number; rise?: number;
  /** Length from the ankle to the toe, girth, height of the toe box. */ toe?: number; wide?: number; box: number;
  /** Where the opening ends in front (z, y) and how high it stands behind and at the sides. */ mouth: { z: number; front: number; back: number; side: number; wide?: number };
  /** Boots: metres above the ankle, and the slack round the leg at the bottom and top. */ shaft?: number; slack?: [number, number];
  /** The foot shows in the opening. */ bare?: boolean;
  /** Only a sole: straps come from `strapOn`. */ open?: boolean;
  surface?: Ink['surface']; welt?: number;
}
export interface Shoe {
  side: 0 | 1; /** +1 left, -1 right. */ s: number;
  /** The upper: a round from the toe (0) outwards, v 0 at the sole, 1 at the mouth, 2 at the top of a boot. */
  on(a: number, v: number, lift?: number): V3;
  /** Outline of the sole at a height. */ print(a: number, y: number, out?: number): V3;
  w(p: V3): W; mid: V3;
}
const TAU = Math.PI * 2;
/** How much a lifted heel raises a point of the foot. Nothing at the toes, nothing at the knee. */
export const heelLift = (t: Tailor, rise: number) => (p: V3): V3 => { const { k, ankle } = t.m; return [p[0], p[1] + rise * k * step(0.115 * k, -0.03 * k, p[2]) * step(ankle + 0.26 * k, ankle + 0.02 * k, p[1]), p[2]]; };
/** The body's leg at a height, seen from the bone: distance outwards for an angle from the front. */
export function calf(t: Tailor, side: 0 | 1, y: number): (a: number) => number {
  const cx = (side ? -1 : 1) * t.m.hip[0] * 0.96, r = Array.from({ length: LC }, (_, c) => { const p = t.limb('leg', side, y, c).p; return Math.hypot(p[0] - cx, p[2] + 0.012); });
  return (a) => { const f = ((((a / TAU + 0.25) * LC - 2) % LC) + LC) % LC, i = Math.floor(f); return num(r[i], r[(i + 1) % LC], f - i); };
}
export function cobble(t: Tailor, o: Last, extra: (shoe: Shoe) => void): void {
  const N = 2 * t.n(12, 8), turns = Array.from({ length: N + 1 }, (_, i) => (i / N) * TAU), { m } = t, { k, g } = m, z1 = o.toe ?? 0.2, z0 = -0.066, wide = o.wide ?? 1, rise = o.rise ?? 0, lift = heelLift(t, rise), top = o.shaft === undefined ? 0 : m.ankle / k + o.shaft, surface = o.surface ?? 'plastic';
  const bed = (o.sole - 0.003) * k, stand = (p: V3): V3 => { const q = lift(p), c = (p[0] < 0 ? -1 : 1) * m.hip[0] * 0.96, e = o.open ? 0 : 0.15 * step(m.ankle + 0.03 * k, m.ankle - 0.02 * k, p[1]); return [num(q[0], c, e), q[1] + bed * step(m.ankle + 0.26 * k, m.ankle + 0.02 * k, p[1]), num(q[2], 0.03 * k, e * 0.85)]; };
  if (o.bare || o.open) t.bare = { stand, hid: (p) => !o.open && (p[2] > (o.mouth.z + 0.012) * k || p[1] + bed < (Math.min(o.mouth.side, o.mouth.back) - 0.01) * k) };
  for (const side of [0, 1] as const) {
    const s = side ? -1 : 1, S = side ? 'R' : 'L', cx = s * (m.hip[0] * 0.96 + 0.003);
    const w = (p: V3): W => blendW(blendW([[B[`foot${S}`], 1]], [[B[`toe${S}`], 1]], step(0.085 * k, 0.13 * k, p[2])), [[B[`shin${S}`], 1]], step(m.ankle + 0.0 * k, m.ankle + 0.05 * k, p[1]));
    // Footprint: narrow heel, broad ball, round toe that leans towards the big toe.
    const print = (a: number, y: number, out = 0): V3 => {
      const c = Math.cos(a), sn = Math.sin(a), z = num(z0 - out, z1 + out, (1 + c) / 2), q = (z - z0) / (z1 - z0), hw = (num(0.035, 0.047, step(0.1, 0.72, q)) - 0.0035 * step(0.22, 0.42, q) * step(0.62, 0.42, q)) * wide + out, x = Math.sign(sn) * Math.abs(sn) ** 0.7 * hw;
      return [cx + s * (x * g + (0.003 * step(0.3, 0.6, q) - 0.012 * Math.max(0, q - 0.72)) * g), y * k, z * k];
    };
    const mz = o.mouth, mw = (mz.wide ?? 0.033) * wide;
    const mouth = (a: number): V3 => { const c = Math.cos(a), sn = Math.sin(a), y = c > 0 ? num(mz.side, mz.front, c ** 1.6) : num(mz.side, mz.back, Math.abs(c) ** 2); return [cx + s * Math.sign(sn) * Math.abs(sn) ** 0.85 * mw * g, y * k, num((mz.z - 0.057) / 2, c > 0 ? mz.z : -0.057, Math.abs(c)) * k]; };
    const cols = new Map<number, V3[]>(), col = (a: number): V3[] => {
      const hit = cols.get(a); if (hit) return hit; const O = print(a, o.sole, -0.002), E = mouth(a), f = step(-0.35, 0.75, Math.cos(a)), h1 = num(num(o.sole * k, E[1], 0.6), (o.sole + o.box) * k, f), d = Math.hypot(E[0] - O[0], E[2] - O[2]) || 1, inn = num(0.16, Math.min(0.5, (0.017 * k) / d), f);
      const P1 = mad(O, norm(sub(O, [cx, O[1], 0.06 * k])), 0.0015); P1[1] = num(O[1], h1, 0.5); const P2 = mix(O, E, inn); P2[1] = h1; const P3 = mix(O, E, num(0.6, 0.58, f)); P3[1] = num(h1, E[1], num(0.55, 0.42, f)); const out = [O, P1, P2, P3, E]; cols.set(a, out); return out;
    };
    const legs = new Map<number, (a: number) => number>(), base = (a: number, v: number): V3 => {
      if (v <= 1 || !top) return path(col(a), Math.min(1, v)).p; const q = Math.min(1, v - 1), E = col(a)[4], y = num(E[1], top * k, q), slack = o.slack ?? [0.006, 0.005]; let r = legs.get(y); if (!r) legs.set(y, (r = calf(t, side, y)));
      const rr = r(a) + num(slack[0], slack[1], q) * g, c: V3 = [cx + s * Math.sin(a) * rr, y, -0.012 + Math.cos(a) * rr]; return q < 0.3 ? mix([E[0], y, E[2]], c, step(0, 0.3, q)) : c;
    };
    const on = (a: number, v: number, h = 0): V3 => {
      if (!h) return lift(base(a, v)); const e = 0.03, p = base(a, v), v0 = Math.max(0, v - e), v1 = Math.min(top ? 2 : 1, v + e), da = sub(base(a + e, v), base(a - e, v)), dv = sub(base(a, v1), base(a, v0)), n = norm([da[1] * dv[2] - da[2] * dv[1], da[2] * dv[0] - da[0] * dv[2], da[0] * dv[1] - da[1] * dv[0]]); return lift(mad(p, n, h * -s * k * -1));
    };
    const mid: V3 = lift([cx, 0.045 * k, 0.05 * k]), shoe: Shoe = { side, s, on, print: (a, y, out) => lift(print(a, y, out)), w, mid }, ink: Ink = { colour: 0, surface }, end = top ? 2 : 1;
    // Rows crowd where the leather turns. A boot stops where a trouser leg already hides it.
    let vs = [0, 0.24, 0.5, 0.75, 1]; if (top) { const n = Math.max(1, Math.round(o.shaft! / 0.05)); vs = [0, 0.24, 0.5, 0.75, 1, 1.15, ...Array.from({ length: n }, (_, i) => 1.15 + (0.85 * (i + 1)) / n)]; if (o.shaft! > 0.1) vs.splice(-1, 0, 2 - 0.02 / o.shaft!); }
    const shown = vs.filter((v, i) => i < 6 || !t.hidden(side ? 'legR' : 'legL', base(0, vs[i - 1])[1] - 0.03, 3)), full = shown.length === vs.length;
    if (!o.open) sheet(t, shown.map((v) => turns.map((a) => on(a, v))), w, ink, mid);
    // Lining and a rolled edge at the mouth.
    if (full && !o.open) { const lip = turns.map((a) => on(a, end)), c: V3 = [cx, 0, lip.reduce((n, p) => n + p[2], 0) / lip.length], into = (p: V3, d: number, y: number): V3 => { const l = Math.hypot(p[0] - c[0], p[2] - c[2]) || 1; return [p[0] - ((p[0] - c[0]) / l) * d, p[1] - y, p[2] - ((p[2] - c[2]) / l) * d]; };
      sheet(t, [lip, lip.map((p) => into(p, 0.001, -0.002)), lip.map((p) => into(p, 0.004, -0.001))], w, { ...ink, shade: -0.1 }, mid); sheet(t, [lip.map((p) => into(p, 0.004, -0.001)), lip.map((p) => into(p, 0.005, 0.022 * k))], w, { colour: 0, shade: -0.55, surface }, mid, true); }
    // Sole: a slab with a rounded edge, and a separate block under a lifted heel.
    const sk: Ink = { colour: 1, surface }, wl = o.welt ?? 0.003, slab = (y: number, out: number) => turns.map((a) => lift(print(a, y, out)));
    sheet(t, [slab(0.001, -0.003), slab(0.003, wl), slab(o.sole - 0.002, wl), slab(o.sole + 0.0005, wl - 0.002), slab(o.sole + 0.001, -0.004), ...(o.open ? [turns.map((a) => lift([cx, (o.sole + 0.0005) * k, num(0, 0.12, (1 + Math.cos(a)) / 2) * k] as V3))] : [])], w, sk, lift([cx, o.sole * 0.5 * k, 0.06 * k]));
    const foot = slab(0.001, -0.003), across = (d: 1 | -1) => Array.from({ length: N / 2 + 1 }, (_, i) => foot[d > 0 ? i : N - i]); sheet(t, [across(1), across(-1)], w, sk, () => [0, -1, 0]);
    if (rise > 0.004) { const back = Array.from({ length: 15 }, (_, i) => num(Math.PI * 0.58, Math.PI * 1.42, i / 14)), ring = (q: number, out: number) => { const r = back.map((a) => { const p = lift(print(a, 0.004, out)); return [num(cx, p[0], num(0.93, 1, q)), p[1] * q, num(-0.03 * k, p[2], num(0.92, 1, q))] as V3; }); return [...r, r[0]]; };
      sheet(t, [ring(0, wl - 0.001), ring(0.12, wl), ring(1, wl)], w, { ...sk, shade: -0.08 }, [cx, rise * 0.4 * k, -0.03 * k]); }
    extra(shoe);
    if (top) t.covers.push((q, y) => q === (side ? 'legR' : 'legL') && y < (top - 0.012) * k);
  }
}

/** A strap or panel lying on the upper, given as angles by heights. */
export function sew(t: Tailor, shoe: Shoe, a: [number, number] | ((v: number) => [number, number]), v: [number, number] | ((q: number) => [number, number]), lift: number, ink: Ink, nu = 8, nv = 2): void {
  applique(t, (x, y, h) => { const vv = typeof v === 'function' ? v(x) : v, vy = num(vv[0], vv[1], y), aa = typeof a === 'function' ? a(vy) : a; return shoe.on(num(aa[0], aa[1], x), vy, h); }, nu, nv, lift, shoe.w, { surface: 'plastic', ...ink });
}
/** A strap over the bare foot. `at` gives rings of the foot (1 at the ankle, 7 at the toes) and columns round it (3.5 on top, 9 outside, 20 or -2 inside) for q along the strap. */
export function strapOn(t: Tailor, shoe: Shoe, at: (q: number) => [number, number], wide: number, lift: number, ink: Ink, n = 10): void {
  const rows = t.bs.feet[shoe.side], { p, n: nr } = t.bs, stand = t.bare?.stand ?? ((x: V3) => x), R = 7;
  const read = (j: number, c: number, h: number): V3 => { const jj = Math.max(0, Math.min(R - 0.001, j)), i = Math.floor(jj), cc = ((c % LC) + LC) % LC, k = Math.floor(cc), u = jj - i, v = cc - k, id = (r: number, q: number) => rows[r][q % LC], pt = (l: number[] | V3[], g: (x: number) => V3) => (void l, mix(mix(g(id(i, k)), g(id(i, k + 1)), v), mix(g(id(i + 1, k)), g(id(i + 1, k + 1)), v), u)); return stand(mad(pt(p, (x) => p[x]), norm(pt(nr, (x) => nr[x])), h * t.m.k)); };
  applique(t, (x, y, h) => { const [j, c] = at(x), e = 0.02, a = read(...at(Math.max(0, x - e)), 0), b = read(...at(Math.min(1, x + e)), 0), o = read(j, c, h), up = norm(sub(read(j, c, 0.01), read(j, c, 0))), d = norm(sub(b, a)), side: V3 = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; return mad(o, side, (y - 0.5) * wide * t.m.k); }, n, 1, lift, shoe.w, { surface: 'plastic', ...ink }, 0.001);
}
/** A small square buckle with its pin. */
export function buckle(t: Tailor, o: V3, out: V3, along: V3, r: number, w: (p: V3) => W, ink: Ink): void {
  const u = norm(along), n = norm(out), v: V3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], P = (x: number, y: number): V3 => mad(mad(mad(o, u, x * r), v, y * r), n, r * 0.35), i: Ink = { surface: 'plastic', ...ink };
  t.grid([[1.15, 1.25, -0.3], [1.15, 1.25, 0.25], [0.7, 0.75, 0.25], [0.7, 0.75, -0.3]].map(([a, b, h]) => [[1, 1], [-1, 1], [-1, -1], [1, -1], [1, 1]].map(([x, y]) => mad(P(x * a, y * b), n, h * r))), w, i); t.cord([P(-0.9, 0), P(0.9, 0)], r * 0.17, w, i, 4, 1);
}
/** Laces zig-zag between two rows of eyelets and finish in a bow. `half` is the gap as an angle. */
export function lace(t: Tailor, shoe: Shoe, v0: number, v1: number, n: number, half: (v: number) => number, ink: Ink, bow = true, lift = 0.006, r = 0.0026): void {
  const at = (a: number, v: number, h = lift) => shoe.on(a, v, h), i: Ink = { surface: 'plastic', ...ink }, gap = (v1 - v0) / n, under = (v: number) => t.hidden('legL', at(0, v)[1] + 0.016, 3); // laces under a trouser leg would push through it
  for (let j = 0; j < n; j++) for (const d of [1, -1]) { const v = v0 + j * gap; if (under(v + gap)) continue; const h = half(v), h2 = half(v + gap); t.cord([at(-d * h, v, lift * 0.5), at(-d * h * 0.4, v + gap * 0.3, lift + (d > 0 ? 0.001 : 0)), at(d * h2 * 0.4, v + gap * 0.7, lift + (d > 0 ? 0.001 : 0)), at(d * h2, v + gap, lift * 0.5)], r, shoe.w, i, 3, 3); }
  t.cord([at(-half(v0), v0, lift * 0.4), at(0, v0, lift), at(half(v0), v0, lift * 0.4)], r, shoe.w, i, 3, 2);
  if (!bow || under(v1)) return; const h = half(v1), c = at(0, v1, lift + 0.003), g = t.m.g, k = t.m.k;
  for (const d of [1, -1]) {
    const e = at(d * h * 1.6, v1 - gap * 0.5, lift + 0.006), f = at(d * h * 1.3, v1 + gap * 0.25, lift + 0.007), end = at(d * h * 1.05, v1 - gap * 1.5, lift + 0.003);
    t.cord([c, f, [e[0] + d * shoe.s * 0.004 * g, e[1], e[2] + 0.004 * k], at(d * h * 0.8, v1 - gap * 0.6, lift + 0.003), c], r, shoe.w, i, 3, 7); t.cord([c, at(d * h * 0.5, v1 - gap * 0.7, lift + 0.003), end], r, shoe.w, i, 3, 3);
  }
  t.disc({ p: at(0, v1, lift + 0.003), n: norm(sub(at(0, v1, 0.02), at(0, v1, 0.0))), w: shoe.w(c) }, r * 1.9, 0.003, i);
}
/** Socks: from inside the shoe, up over the ankle to a ribbed top. In a boot only the part near the top is made. */
export function hose(t: Tailor, high: number, from: number, ink: Ink): void {
  if (high < 0.03) return; const { m, bs } = t, { k } = m;
  for (const side of [0, 1] as const) {
    const y1 = m.ankle + (from + 0.012 + high * 0.2) * k, S = side ? 'legR' : 'legL', cx = (side ? -1 : 1) * m.hip[0] * 0.96; if (t.hidden(S, y1, 3)) continue;
    const row = (y: number, h: number) => Array.from({ length: LC + 1 }, (_, c) => { const q = t.limb('leg', side, y, c); return [q.p[0] + q.n[0] * h, y, q.p[2] + q.n[2] * h] as V3; });
    const n = 1 + Math.round(high * 2), deep = from > 0.03, y0 = m.ankle + (deep ? from * k - 0.02 : 0.004), rib = Math.min(0.022 * k, (y1 - y0) * 0.5), low = (deep ? [] : [2, 1]).map((j) => Array.from({ length: LC + 1 }, (_, c) => { const i = bs.feet[side][j][c % LC], p = mad(bs.p[i], bs.n[i], 0.002); return [num(p[0], cx, 0.15), p[1], num(p[2], 0.02, 0.15)] as V3; }));
    const S1 = side ? 'R' : 'L', w = (p: V3): W => (p[1] < m.ankle ? [[B[`foot${S1}`], 1]] : t.limb('leg', side, p[1], 4).w);
    sheet(t, [...low, ...Array.from({ length: n + 1 }, (_, i) => row(num(y0, y1 - rib, i / n), 0.003)), row(y1 - rib + 0.001, 0.0046), row(y1 - 0.002, 0.0046), row(y1, 0.001)], w, ink, [cx, (y0 + y1) / 2, -0.012]);
  }
}

