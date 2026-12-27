import { AC, LC, TC } from './body';
import { blendW, tidy, type Buf, type W } from './buf';
import { B } from './rig';
import { hullRadius, supportToRadius, type Ink, type Panel, type Tailor } from './tailor';
import { add, bell, cross, dot, len, lumps, mad, mix, mul, norm, num, path, step, sub, type V3 } from './vec';

/**
 * The finer half of dressmaking: open fronts, long tails, collars, hoods, pockets, belts and ties.
 * Everything here is sewn to a Panel the Tailor has already cut, so it fits and bends as the cloth does.
 */
export type Trunk = Panel & { hole: Map<number, number> };
/** A line of cloth, and for each point the one just inside it. */
export interface Edge { edge: number[]; next: number[] }
export const end = <T>(a: T[]): T => a[a.length - 1];
export const SIDES = [0, 1] as const;
const AXIS: V3 = [0, 0, -0.012];
const same = (b: Buf, i: number, j: number) => len(sub(b.verts[i].p, b.verts[j].p)) < 6e-4;
const clean = (b: Buf, pairs: [number, number][]): Edge => {
  const kept = pairs.filter(([i, j], k) => !same(b, i, j) && (k === 0 || !same(b, i, pairs[k - 1][0]))); return { edge: kept.map((p) => p[0]), next: kept.map((p) => p[1]) };
};
const below = (p: Panel, c: number): number => { let i = p.rows.length - 2; const e = p.buf.verts[end(p.rows)[c]].p; while (i > 0 && len(sub(p.buf.verts[p.rows[i][c]].p, e)) < 0.004) i--; return p.rows[i][c]; };

/** The neck edge of a closed piece, all the way round. */
export const neckEdge = (p: Panel): Edge => ({ edge: end(p.rows), next: end(p.rows).map((_, c) => below(p, c)) });
/** The long edge of an open front: up the wearer's left, round the neck and down the right, tails included. `under` stops the tucked-in right side at that height. */
export function rim(p: Panel, tail?: number[][][], under = -9): Edge {
  const n = TC, a = tail?.[0], z = tail && end(tail), out: [number, number][] = [];
  if (a) for (let i = a.length - 1; i > 0; i--) out.push([a[i][0], a[i][1]]);
  p.rows.forEach((r) => out.push([r[1], r[2]])); for (let c = 6; c <= n - 6; c++) out.push([end(p.rows)[c], below(p, c)]);
  [...p.rows].reverse().forEach((r) => { if (p.buf.verts[r[n - 1]].p[1] > under) out.push([r[n - 1], r[n - 2]]); });
  if (z && under < 0) for (let i = 1; i < z.length; i++) { const r = z[i]; out.push([r[r.length - 1], r[r.length - 2]]); }
  return clean(p.buf, out);
}
/** One front edge from the hem to where the neck begins. `s` 1 is the wearer's left. */
export function front(p: Panel, s: 1 | -1, tail?: number[][][]): Edge {
  const c = s > 0 ? 1 : TC - 1, seg = tail && (s > 0 ? tail[0] : end(tail)), out: [number, number][] = [];
  if (seg) for (let i = seg.length - 1; i > 0; i--) { const r = seg[i]; out.push(s > 0 ? [r[0], r[1]] : [r[r.length - 1], r[r.length - 2]]); }
  p.rows.forEach((r) => out.push([r[c], r[c + s]])); return clean(p.buf, out);
}

export interface Ribbon {
  /** Metres, or by how far along the edge, 0 to 1. */ width: number | ((t: number) => number); lift: number; ink: Ink;
  /** Hangs this far past the edge. */ over?: number; /** How much the far side drops back towards the body. */ hug?: number;
  segs?: number; smooth?: number; /** Stripes run along the strip, as on a button band. */ along?: boolean; /** Which way is out. Left alone it is away from the spine. */ out?: (p: V3) => V3; pleat?: (k: number, u: number) => number;
}
/** A strip laid along an edge, turned to face outwards whichever way the edge runs. Bindings, button bands, lapels and shawl collars. */
export function ribbon(t: Tailor, buf: Buf, e: Edge, o: Ribbon): number[][] {
  const { edge, next } = e, n = edge.length, P = edge.map((i) => buf.verts[i].p), loop = len(sub(P[0], P[n - 1])) < 1e-4, over = o.over ?? 0, segs = o.segs ?? 1;
  const nb = (k: number, d: number) => (loop ? (k + d + (n - 1) * 4) % (n - 1) : Math.max(0, Math.min(n - 1, k + d)));
  let ups = P.map((p, k) => { const d = norm(sub(P[nb(k, 1)], P[nb(k, -1)])), u = sub(buf.verts[next[k]].p, p); return norm(mad(u, d, -dot(u, d))); });
  let outs = P.map((p, k) => { const d = norm(sub(P[nb(k, 1)], P[nb(k, -1)])), q = norm(cross(d, ups[k])), f = o.out?.(p) ?? [p[0] - AXIS[0], 0.02, p[2] - AXIS[2]]; return dot(q, f as V3) < 0 ? mul(q, -1) : q; });
  // Where the front turns into the neck the columns crowd together, so borrow the direction from either side.
  const sure = edge.map((i, k) => len(sub(buf.verts[next[k]].p, P[k])) > 0.0055); if (sure.some(Boolean)) for (const l of [ups, outs]) l.forEach((_, k) => { if (sure[k]) return; let a = k, b = k; while (a > 0 && !sure[a]) a--; while (b < n - 1 && !sure[b]) b++; l[k] = !sure[a] ? l[b] : !sure[b] ? l[a] : norm(mix(l[a], l[b], (k - a) / (b - a))); });
  for (let r = 0; r < (o.smooth ?? 1); r++) { const s = (l: V3[]) => l.map((v, k) => norm(add(mul(v, 2), add(l[nb(k, 1)], l[nb(k, -1)])))); ups = s(ups); outs = s(outs); }
  const far = [0]; for (let k = 1; k < n; k++) far.push(far[k - 1] + len(sub(P[k], P[k - 1])));
  const b = t.buf(o.ink), c = t.rgb(o.ink), ik = o.ink.print && t.look.print ? t.rgb({ ...o.ink, colour: t.printInk }) : undefined, rows: number[][] = Array.from({ length: segs + 3 }, () => []);
  P.forEach((p, k) => {
    const w = typeof o.width === 'number' ? o.width : o.width(far[k] / (far[n - 1] || 1)), prof: [number, number][] = [[-over - 0.0008, -0.003], ...Array.from({ length: segs + 1 }, (_, i) => { const u = i / segs; return [w * u - over, o.lift - (o.hug ?? 0) * u * u + (o.pleat?.(k, u) ?? 0)] as [number, number]; }), [w - over + 0.0012, -0.003 - (o.hug ?? 0)]];
    prof.forEach(([a, h], j) => rows[j].push(b.v(mad(mad(p, ups[k], a), outs[k], h), c, buf.verts[edge[k]].w, o.along ? [a, far[k]] : [far[k], a], ik)));
  });
  b.sheet(rows, wrongWay(b, rows, 1, Math.floor(n / 3), outs[Math.floor(n / 3)])); return rows;
}
/** True if a sheet's face points away from `want`, so it needs turning over. */
export function wrongWay(b: Buf, rows: number[][], r: number, c: number, want: V3): boolean {
  let s = 0; const v = b.verts; for (let k = 0; k + 1 < rows[0].length; k += Math.max(1, Math.floor(rows[0].length / 7))) { const a = v[rows[r][k]].p, d = cross(sub(v[rows[r][k + 1]].p, a), sub(v[rows[r + 1][k]].p, a)); if (Math.abs(k - c) < rows[0].length / 6) s += dot(d, want); } return s < 0;
}
/** Turn the inside of an edge back so cloth has a thickness you can see. */
export function facing(t: Tailor, buf: Buf, e: Edge, ink: Ink, depth = 0.02, thick = 0.004): void {
  const b = t.buf({ ...ink, print: false }), c = t.rgb({ ...ink, shade: (ink.shade ?? 0) - 0.3 }), rows: number[][] = [[], [], []];
  e.edge.forEach((i, k) => { const v = buf.verts[i], up = norm(sub(buf.verts[e.next[k]].p, v.p)), inn = norm([AXIS[0] - v.p[0], 0, AXIS[2] - v.p[2]]); rows[0].push(b.v(v.p, v.c, v.w, v.uv)); rows[1].push(b.v(mad(v.p, inn, thick), c, v.w, v.uv)); rows[2].push(b.v(mad(mad(v.p, up, depth), inn, thick), c, v.w, v.uv)); });
  const m = Math.floor(e.edge.length / 3), p = buf.verts[e.edge[m]].p; b.sheet(rows, wrongWay(b, rows, 1, m, [AXIS[0] - p[0], 0, AXIS[2] - p[2]]));
}
/**
 * A front edge that looks straight from the front: from `x0` (metres from the middle, negative laps over) at share `q0`
 * up to the side of the neck. Returns body columns for a Split. `bow` curves it outwards.
 */
export function vee(t: Tailor, x0: number, q0: number, o: { q1?: number; c1?: number; bow?: number; /** Where it runs below q0. */ low?: (q: number) => number } = {}): (q: number) => number {
  const q1 = o.q1 ?? 1.085, c1 = o.c1 ?? 6.2, y = (q: number) => t.torso(t.row(q), 4).p[1], x1 = t.torso(t.row(q1), c1).p[0], find = (q: number, x: number): number => { const r = t.row(q), a = Math.abs(x); let lo = 0, hi = 6.7; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (t.torso(r, m).p[0] < a) lo = m; else hi = m; } return Math.sign(x) * lo; };
  const y0 = y(q0), y2 = y(q1), known = new Map<number, number>(), work = (q: number) => { if (q <= q0) return find(q, o.low?.(q) ?? x0); const u = Math.min(1, (y(q) - y0) / (y2 - y0)); return find(q, num(x0, x1, u) + (o.bow ?? 0) * Math.sin(Math.PI * u) * t.m.g); };
  return (q) => { let c = known.get(q); if (c === undefined) known.set(q, (c = work(q))); return c; };
}

/** A dark back to a sheet that can be seen from behind, such as an apron. */
export function lining(t: Tailor, buf: Buf, rows: number[][], ink: Ink, keep?: (r: number, c: number) => boolean, flip = false): void {
  const b = t.buf({ ...ink, print: false }), c = t.rgb({ ...ink, shade: (ink.shade ?? 0) - 0.28 }), V = buf.verts, out = rows.map((r) => r.map((i) => { const v = V[i], n = norm([v.p[0], 0, v.p[2] + 0.012]); return b.v(mad(v.p, n, -0.0025), c, v.w, v.uv); })); b.sheet(out, !flip, keep);
}

/* ----- Below the trunk ----- */
export interface TailCut { flare: number; ease?: number; ink: Ink; rows?: number; folds?: number; ruffle?: number; waves?: number; /** Columns with a slit. */ slits?: number[]; split?: boolean; /** How far slits and fronts swing open, metres. */ gape?: number; /** Metres the hem drops, by angle from the front. */ dip?: (a: number) => number; pleats?: number; /** Only these runs of columns, for aprons. */ spans?: [number, number][] }
/** Cloth that carries straight on from a trunk piece, so coats, tunics and dresses are cut in one length. Returns a sheet for each side of each slit. */
export function tail(t: Tailor, p: Panel, y1: number, o: TailCut): number[][][] {
  if (t.seated) o = { ...o, flare: o.flare * 0.3, ruffle: (o.ruffle ?? 0) * 0.5, gape: 0, pleats: (o.pleats ?? 0) * 0.5 };
  const { m } = t, n = o.rows ?? 8, b = p.buf, V = b.verts, top = p.rows[0], ease = (o.ease ?? 0.012) + t.level, N = 36, col = t.rgb(o.ink), ink = o.ink.print && t.look.print ? t.rgb({ ...o.ink, colour: t.printInk }) : undefined;
  const reach = (y: number, a: number): number => {
    let best = 0; const d: V3 = [Math.sin(a), 0, Math.cos(a)], see = (q: V3) => { best = Math.max(best, q[0] * d[0] + (q[2] + 0.01) * d[2]); };
    if (y > m.crotch - 0.01) { const r = t.rowAtY(y); for (let c = 0; c < TC; c++) see(t.torso(r, c).p); }
    if (y < m.crotch + 0.06) for (const s of SIDES) for (let c = 0; c < LC; c += 2) see(t.limb('leg', s, Math.max(y, m.ankle), c).p); return best;
  };
  const y0 = top.reduce((s, i) => s + V[i].p[1] / top.length, 0), hold = new Array<number>(N).fill(0), size: ((a: number) => number)[] = [];
  const us = t.rowsBy(Array.from({ length: n + 1 }, (_, i) => num(y0, y1, i / n))).map((y) => (y0 - y) / (y0 - y1));
  for (let i = 0; i <= n; i++) {
    const y = num(y0, y1, us[i]); for (let k = 0; k < N; k++) hold[k] = Math.max(hold[k] * (y < m.crotch ? 1 : 0.985), reach(y, (k / N) * Math.PI * 2));
    const now = Array.from({ length: N }, (_, k) => supportToRadius(hold, k, N)); size.push((a) => { const f = (((a / (Math.PI * 2)) % 1) + 1) % 1 * N, k = Math.floor(f); return num(now[k % N], now[(k + 1) % N], f - k); });
  }
  const cuts = [...(o.slits ?? [])], lo = o.split ? 1 : 0, hi = o.split ? TC - 1 : TC, stops = [lo, ...cuts, hi];
  const at = (c: number): { a: number; d: number } => { const q = V[top[c]].p, a = Math.atan2(q[0], q[2] + 0.01); return { a, d: Math.hypot(q[0], q[2] + 0.01) - size[0](a) - ease }; };
  const runs = o.spans ?? stops.slice(0, -1).map((from, s) => [from, stops[s + 1]] as [number, number]);
  const segs = runs.map(([from, to], s) => {
    const rows: number[][] = [[]]; for (let c = from; c <= to; c++) rows[0].push(b.v([...V[top[c]].p] as V3, V[top[c]].c, V[top[c]].w, V[top[c]].uv, V[top[c]].ink));
    for (let i = 1; i <= n; i++) {
      const u = us[i], row: number[] = [];
      for (let c = from; c <= to; c++) {
        const g = at(c), first = V[top[c]].p, y = num(first[1], y1 - (o.dip?.(g.a) ?? 0), u); let a = g.a;
        const edge = Math.min(c === from && (o.split || s > 0) ? 0 : c - from + (o.split || s > 0 ? 0 : 99), to - c + (o.split || s < stops.length - 2 ? 0 : 99)), away = c - from < to - c ? 1 : -1;
        const top2 = o.split && c > 0 && c < 7 ? 0.007 * step(7, 5, c) : 0, r = size[i](a) + ease + top2 + num(g.d, Math.max(g.d * 0.6, 0), u) + o.flare * num(u, u ** 1.7 * 0.8, Math.sin(a) ** 2) * (1 - 0.4 * Math.max(0, Math.cos(a)) ** 2) + (o.folds ?? 0) * step(0, 0.3, u) * (0.8 * lumps(Math.cos(a) * 3, y * 9, Math.sin(a) * 3) + Math.sin(a * 9 + 1)) + (o.ruffle ?? 0) * u ** 1.2 * Math.sin(a * (o.waves ?? 9) + 0.6) + (o.pleats ? 0.013 * step(0, 0.15, u) * (1 + 0.5 * u) * (c % 2 ? 1 : -1) * o.pleats : 0);
        // Front edges fall straight, however wide the coat grows.
        if (o.split && edge < 7 && Math.abs(first[0]) < r * 0.9) a = num(Math.asin(first[0] / r), a, step(0, 7, edge));
        if (o.gape && edge < 3) a += (away * o.gape * u ** 1.4 * [1, 0.6, 0.25][edge]) / r; const q: V3 = [Math.sin(a) * r, y + (o.ruffle ?? 0) * 0.4 * u * Math.cos(a * (o.waves ?? 9) + 0.6), Math.cos(a) * r - 0.01], uv = V[top[c]].uv, w = lapW(t, q);
        row.push(b.v(q, col, u < 0.2 ? blendW(V[top[c]].w, w, step(0, 0.2, u)) : w, [uv[0], uv[1] - (first[1] - y)], ink));
      }
      rows.push(row);
    }
    t.face(b, () => b.sheet(rows, true)); return rows;
  });
  // Legs high under a skirt can go. Near the hem they stay, because sitting down shows them, and so do hips beside a slit.
  const lim = y1 + 0.2 * m.k; if (!o.spans) t.hide((q, y, c) => { if (q !== 'legL' && q !== 'legR') return q === 'torso' && t.torso(y, c).p[1] < y0; return y > lim && y < y0 && (!cuts.length || Math.abs(Math.cos(((c + 2) / LC) * Math.PI * 2)) < 0.5); });
  return segs;
}
/** Bones for cloth over the lap. It folds at the hip along the same line the legs do, so nothing shows through when sitting. */
function lapW(t: Tailor, p: V3): W {
  const { m } = t, l = step(-0.09, 0.09, p[0] / m.g), d = m.hip[1] - p[1] + (Math.min(Math.abs(p[0]), 0.13 * m.g) - m.hip[0]) * 0.4 + (p[2] > 0 ? 0.02 : 0), h = step(-0.055 * m.k, 0.075 * m.k, d), knee = step(m.knee + 0.05, m.knee - 0.09, p[1]) * 0.85;
  return tidy([[B.hips, 1 - h], [B.thighL, h * l * (1 - knee)], [B.thighR, h * (1 - l) * (1 - knee)], [B.shinL, h * l * knee], [B.shinR, h * (1 - l) * knee]]);
}
export function hemTail(t: Tailor, p: Panel, segs: number[][][], ink: Ink, depth = 0.13 * t.m.k): void { for (const s of segs) facing(t, p.buf, { edge: end(s), next: s[s.length - 2] }, ink, depth, 0.009); }

/* ----- Sleeves ----- */
export interface Arm { to: number; ease: number; end?: number; loose?: (u: number) => number; folds?: number; ink: Ink; rows?: number; cuff?: { width: number; lift?: number; ink: Ink; over?: number } | null }
export function sleeves(t: Tailor, p: Trunk, o: Arm): number[][][] {
  return SIDES.map((s) => { const a = t.sleeve(s, p, o.to, o), e = a.length - 1; if (o.cuff) t.band(p.buf, a[e], a[e - 1], o.cuff.width, o.cuff.lift ?? 0.0025, o.cuff.ink, s === 0, o.cuff.over ?? 0); t.hem(p.buf, a[e], a[e - 1], o.cuff?.ink ?? o.ink, 0.004, 0.022, s === 0); return a; });
}
/** Where an arm leaves the cloth, for pieces with no sleeve. */
export function armhole(t: Tailor, p: Trunk, side: 0 | 1, o: Omit<Ribbon, 'out'>): void {
  const loop = t.bs.arms[side].rows[0], ids = Array.from({ length: AC + 1 }, (_, c) => p.hole.get(loop[c % AC])!), mid = ids.slice(0, AC).reduce<V3>((a, i) => mad(a, p.buf.verts[i].p, 1 / AC), [0, 0, 0]), ax = t.armAxis(side), b = p.buf;
  // Inwards is away from the middle of the hole and back towards the neck.
  const next = ids.map((i, c) => { const v = b.verts[i], s = loop[c % AC], n = t.bs.n[s], r = sub(v.p, mid), k = mad(mad(r, ax, -dot(r, ax) - 0.03), n, 0); return b.v(mad(v.p, norm(mad(k, n, -dot(k, n))), 0.01), v.c, v.w); });
  const normal = new Map(ids.map((i, c) => [b.verts[i].p, t.bs.n[loop[c % AC]]])); ribbon(t, b, { edge: ids, next }, { smooth: 2, ...o, out: (q) => normal.get(q) ?? [q[0], 0, q[2]] });
}

/* ----- Things sewn on ----- */
/** A point on the cloth by the front edge, `inset` metres in from it. */
export function byEdge(p: Panel, e: Edge, y: number, inset: number, lift: number): { p: V3; n: V3; w: W } {
  const V = p.buf.verts; let k = 0, d = 9; e.edge.forEach((i, j) => { const h = Math.abs(V[i].p[1] - y); if (h < d) { d = h; k = j; } });
  const j = V[e.edge[k]].p[1] < y ? Math.min(e.edge.length - 1, k + 1) : Math.max(0, k - 1), a = V[e.edge[k]], b = V[e.edge[j]], u = Math.abs(b.p[1] - a.p[1]) < 1e-5 ? 0 : Math.max(0, Math.min(1, (y - a.p[1]) / (b.p[1] - a.p[1]))), q = mix(a.p, b.p, u), dir = norm(sub(V[e.next[k]].p, a.p));
  let n = norm(cross(dir, [0, 1, 0])); if (dot(n, [q[0], 0, q[2] + 0.02]) < 0) n = mul(n, -1); return { p: mad(mad(q, dir, inset), n, lift), n, w: blendW(a.w, b.w, u) };
}
export function buttons(t: Tailor, p: Panel, e: Edge, o: { from: number; to: number; n: number; inset: number; lift: number; r?: number; ink: Ink }): void {
  for (let i = 0; i < o.n; i++) t.disc(byEdge(p, e, num(o.from, o.to, o.n < 2 ? 0 : i / (o.n - 1)), o.inset, o.lift), o.r ?? 0.0058, 0.003, { surface: 'plastic', ...o.ink });
}
/** A sewn pocket by its middle x and lowest height. Leaves itself out where another layer covers it. */
export function pocket(t: Tailor, p: Panel, x: number, y: number, w: number, h: number, ink: Ink, o: { lift?: number; flap?: Ink; point?: number; tilt?: number; back?: boolean; trim?: Ink } = {}): void {
  const g = t.m.g, k = t.m.k, back = !!o.back, c = Math.round((Math.atan2(x, 0.1) / (Math.PI * 2)) * TC); if (t.hidden('torso', t.rowAtY(y + h * k * 0.5), ((back ? 18 - c : c) + TC) % TC)) return;
  const lift = o.lift ?? 0.004, s = Math.sign(x) || 1, grid = (a: number, b: number, wide: number, pt: number, R: number) => Array.from({ length: R + 1 }, (_, r) => [-1, -0.5, 0, 0.5, 1].map((u) => [x * g + u * wide * 0.5 * g * (r === 0 ? 0.9 : 1), y + num(a, b, r / R) * k - (r === 0 ? pt * bell(u, 1.1) * k : 0) + (o.tilt ?? 0) * u * s * r / R * k] as [number, number]));
  t.patch(p, grid(0, h, w, o.point ?? 0.004, 3), lift, ink, back, 0.003, 2); if (o.trim) t.patch(p, grid(h - 0.012, h + 0.002, w * 1.02, 0, 1), lift + 0.002, o.trim, back, 0.003);
  if (o.flap) { t.patch(p, grid(h - 0.028, h + 0.008, w * 1.06, 0.008, 2), lift + 0.0035, o.flap, back, 0.004); }
}
/** A belt pulled round whatever the panel is doing at that height. */
export function belt(t: Tailor, p: Panel, y: number, w: number, lift: number, ink: Ink): V3 {
  const V = p.buf.verts, ring = (h: number): V3[] => Array.from({ length: TC }, (_, c) => { let i = 0; while (i < p.rows.length - 2 && V[p.rows[i + 1][c]].p[1] < h) i++; const a = V[p.rows[i][c]].p, b = V[p.rows[i + 1][c]].p; return mix(a, b, Math.max(0, Math.min(1, (h - a[1]) / (b[1] - a[1] || 1)))); });
  const wt = (q: V3): W => t.torso(t.rowAtY(q[1]), (((Math.atan2(q[0], q[2] + 0.01) / (Math.PI * 2)) * TC + TC) % TC)).w, hull = [-0.5, 0, 0.5].map((u) => hullRadius(ring(y + u * w)));
  const line = (u: number, h: number) => Array.from({ length: TC + 1 }, (_, c) => { const a = (c / TC) * Math.PI * 2, d: V3 = [Math.sin(a), 0, Math.cos(a) - 0.008], r = Math.max(...hull.map((f) => f(d))) + h; return [Math.sin(a) * r, y + u * w, Math.cos(a) * r - 0.008] as V3; });
  t.grid([line(-0.5, -0.004), line(-0.48, lift), line(0.48, lift), line(0.5, -0.004)], wt, ink); return line(0, lift)[0];
}
/** Belt loops, or the ends of a drawstring: a knot with two tails. */
export function knot(t: Tailor, at: V3, size: number, drop: number, ink: Ink, bow = 0, spread = 0.35, on?: Panel): void {
  const row = (q: V3): W => (q[1] < t.m.crotch + 0.1 * t.m.k ? t.skirtW(q) : t.torso(t.rowAtY(q[1]), 0).w), w0 = row(at), w = (): W => w0, r = size;
  t.cord([add(at, [-r * 0.9, 0, 0]), add(at, [0, 0.001, r * 0.45]), add(at, [r * 0.9, 0, 0])], (u) => r * (0.45 + 0.4 * bell(u - 0.5, 0.6)), w, ink, 6, 5);
  for (const s of [1, -1]) {
    const L = drop * (s > 0 ? 1 : 0.86), pts: V3[][] = Array.from({ length: 6 }, (_, i) => { const u = i / 5, x = at[0] + s * (r * 0.3 + spread * L * u ** 0.8 * 0.5), y = at[1] - r * 0.2 - L * u, z = Math.max(at[2] + r * 0.15 - 0.004 * u, on && y > on.buf.verts[on.rows[0][0]].p[1] ? on.at(x, y, 0.005).p[2] : -1), h = r * (0.42 + 0.35 * Math.min(1, u * 3)); return [[x - h, y - s * h * 0.2 * u, z], [x, y, z + 0.0035], [x + h, y + s * h * 0.2 * u, z], [x + h * 0.9, y, z - 0.004], [x - h * 0.9, y, z - 0.004], [x - h, y - s * h * 0.2 * u, z]] as V3[]; });
    t.grid(pts, w, ink, true);
    if (bow) t.cord([add(at, [0, 0, r * 0.3]), add(at, [s * bow * 0.55, bow * 0.3, r * 0.5]), add(at, [s * bow, bow * 0.02, r * 0.3]), add(at, [s * bow * 0.6, -bow * 0.22, r * 0.35]), add(at, [0, 0, r * 0.3])], (u) => r * (0.32 + 0.42 * Math.sin(Math.PI * u)), w, ink, 6, 10, 0.6);
  }
}
/**
 * A hood at rest: it stands up behind the neck, folds over and hangs down the back.
 * The hollow shows its lining. Over a coat it lies on top of the coat.
 */
export function hood(t: Tailor, p: Panel, o: { size: number; ink: Ink; lining: Ink; from?: number; ease: number }): void {
  const k = t.m.k, g = t.m.g, first = o.from ?? 2, V = p.buf.verts, cols = Array.from({ length: TC + 1 - first * 2 }, (_, i) => first + i), big = 0.75 + o.size * 0.5, ease = o.ease + (t.hidden('torso', t.row(0.9), 18) ? 0.03 : t.level);
  const N = t.wrapped ? 6 : 8, tall = t.m.pit - t.m.crotch, info = cols.map((c) => { const e = V[end(p.rows)[c]].p, s = bell(c - 18, 17), b = bell(c - 18, 9.5), rise = num(0.012, 0.05, s) * k * big, drop = (0.03 + 0.135 * big * b ** 1.2) * k, fat = num(0.010, 0.036, s) * g * big * (t.wrapped ? 0.25 : 1), d = norm([e[0], 0, e[2] + 0.022]); return { c, e, s, b, rise, drop, fat, d }; });
  const outer = Array.from({ length: N + 1 }, (_, i) => { const u = i / N; return info.map(({ c, e, s, b, rise, drop, fat, d }) => {
    // From the fold down to the back, narrowing to a soft point. It follows the body down, so the sides rest on the shoulders and do not cut into them.
    const y = e[1] + rise * Math.cos(Math.min(1, u * 2.2) * Math.PI * 0.5) - drop * step(0.12, 1.05, u), over = mad([e[0], y, e[2]], d, fat * Math.sin(Math.min(1, u * 1.9 + 0.12) * Math.PI * 0.5) * 1.15), cc = 18 + (c - 18) * num(1, 0.55, step(0.35, 1, u) * b), q = t.torso(t.row(num(1.05, 1.1, s) - (drop * step(0.12, 1.05, u)) / tall), cc), lie = mad(q.p, q.n, ease * num(1, 0.3, step(0.72, 1, u)) + fat * num(1, 0.55, step(0.72, 1, u) * (1 - b)) * 0.95 * Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.72)) ** 0.8);
    return mix(over, lie, step(0.25, 0.7, u));
  }); });
  const wt = (q: V3): W => { let best = info[0], d = 9; for (const i of info) { const l = Math.hypot(i.e[0] - q[0], (i.e[2] - q[2]) * 0.6); if (l < d) { d = l; best = i; } } return blendW(V[end(p.rows)[best.c]].w, t.torso(t.row(0.95), best.c).w, step(0.02, -0.06, q[1] - best.e[1])); };
  t.grid(outer, wt, o.ink, true);
  // The seam down the middle of the back, then the hollow.
  t.cord(outer.slice(1).map((r) => mad(r[Math.floor(r.length / 2)], [0, 0, -1], 0.0004)), 0.0014, wt, { ...o.ink, shade: -0.12, print: false }, 4, 10);
  const inner = [0, 0.3, 0.65, 1].map((u) => info.map(({ e, rise, d }, i) => mad(add(mix(outer[0][i], add(e, [0, -0.004, 0]), u), [0, -rise * 0.35 * Math.sin(Math.PI * u), 0]), d, 0.004 * Math.sin(Math.PI * u) - 0.001 * u)));
  t.grid(inner, wt, o.lining, false, (r) => -0.12 * r);
}
/** A cord that lies on the front of a panel. */
export function lace(t: Tailor, p: Panel, pts: [number, number][], r: number, lift: number, ink: Ink, back = false): void {
  const on = pts.map(([x, y]) => p.at(x, y, lift, back)); t.cord(on.map((q) => q.p), r, (q) => on.reduce((a, b) => (len(sub(b.p, q)) < len(sub(a.p, q)) ? b : a)).w, ink, 5, pts.length * 2);
}
/** A run of stitches or piping round a panel at a share of the trunk, following its columns. */
export function seam(t: Tailor, p: Panel, q: (c: number) => number, r: number, lift: number, ink: Ink, from = 0, to = TC): void {
  const V = p.buf.verts, pts: V3[] = [], w: W[] = [], n = p.rows.length;
  for (let c = from; c <= to; c++) { const cc = ((c % TC) + TC) % TC, y = num(t.m.crotch, t.m.pit, q(c)); let i = 0; while (i < n - 2 && V[p.rows[i + 1][cc]].p[1] < y) i++; const a = V[p.rows[i][cc]], b = V[p.rows[i + 1][cc]], u = Math.max(0, Math.min(1, (y - a.p[1]) / (b.p[1] - a.p[1] || 1))), v = mix(a.p, b.p, u); if (t.hidden('torso', t.rowAtY(y), cc)) continue; pts.push(mad(v, norm([v[0], 0, v[2] + 0.01]), lift)); w.push(blendW(a.w, b.w, u)); }
  if (pts.length > 2) t.cord(pts, r, (v) => w[pts.reduce((k, s, i) => (len(sub(s, v)) < len(sub(pts[k], v)) ? i : k), 0)], ink, 3, Math.round(pts.length * 1.3));
}
/** Flat webbing that lies on the trunk: `line` is points along it as [share of the trunk, column]. It is read off the body all the way, so it neither bridges a hollow nor stands off a shoulder, and bends with the skin under it. `over` is room for clothes beneath, along its length. */
export function webbing(t: Tailor, line: readonly (readonly [number, number])[], half: number, lift: number, ink: Ink, per = 3, over: (t: number) => number = () => 0): void {
  const flat = line.map(([q, c]) => [q, c, 0] as V3), n = t.n((line.length - 1) * per, line.length), on = Array.from({ length: n + 1 }, (_, i) => { const [q, c] = path(flat, i / n).p; return t.torso(t.row(q), c); }), w = new Map<V3, W>();
  const rows = on.map((s, i) => { const a = on[Math.max(0, i - 1)].p, b = on[Math.min(n, i + 1)].p, side = norm(cross(norm(sub(b, a)), s.n)); const o = over(i / n), low = o ? o - 0.006 : -0.0006; return [[-1, low], [-0.8, o + lift * 0.8], [0, o + lift], [0.8, o + lift * 0.8], [1, low]].map(([x, up]) => { const q = mad(mad(s.p, side, x * half), s.n, up); w.set(q, s.w); return q; }); });
  t.grid(rows, (q) => w.get(q)!, ink);
}
