import type { Body, Look } from '@/core/types';
import { Registry } from '@/core/registry';
import type { Surface } from '@/art/contracts';
import { AC, LC, TC, type BodySurf } from './body';
import { blendW, Buf, rgb, tidy, tint, type RGB, type W } from './buf';
import { bodyWrap, Shell, type Facing, type Wrap } from './fit';
import type { HeadSurf } from './head';
import { B, type Measures } from './rig';
import { add, cross, len, lumps, mad, mix, mul, norm, num, path, sat, step, sub, type V3 } from './vec';

/**
 * Cuts clothes out of the body's own surface. A garment is a run of the body's rows pushed outwards,
 * pulled taut where cloth would bridge a hollow, and left to hang where it would fall. Because it keeps
 * the body's columns and bones it fits every shape of person and bends with them.
 */
export interface Spot { p: V3; n: V3; w: W }
type Part = 'torso' | 'armL' | 'armR' | 'legL' | 'legR';
type Cover = (part: Part, at: number, c: number) => boolean;
export interface Ink { colour: 0 | 1 | 2 | string; shade?: number; print?: boolean; surface?: Surface }

export interface TorsoCut {
  /** Rows as shares of the trunk: 0 crotch, 0.44 waist, 0.8 armpit, 1 shoulder, 1.12 neck. By column, 0 = front. */
  hem: number; neck: (c: number) => number;
  /** Metres off the body, and how it grows towards the hem. */ ease: number; flare?: number;
  /** 0 clings, 1 bridges every hollow. */ taut?: number; /** 0 follows the body down, 1 hangs straight from the chest. */ drape?: number;
  /** Depth of soft folds, metres. */ folds?: number; ink: Ink; rows?: number;
  /** Open down the front. See Split. */ split?: Split; /** Cut only some columns, for aprons. */ only?: (c: number) => boolean; /** A clean edge for deep necklines that get a trim. */ even?: boolean;
}
/**
 * An open front: the body column each front edge runs along, by share of the trunk (0 is the middle, 7 the armhole).
 * `left` is the wearer's left, so positive is an open gap and negative laps across. `over` 1 puts the left side on top.
 */
export interface Split { left: (q: number) => number; right: (q: number) => number; over?: 1 | -1; lap?: number }
/** A finished sheet of cloth that details can be sewn to. */
export class Panel {
  constructor(readonly buf: Buf, readonly rows: number[][], readonly closed: boolean) {}
  /** The point on the front (or back) at a body x and height, lifted off the cloth. */
  at(x: number, y: number, lift = 0, back = false): Spot {
    const v = this.buf.verts, n = this.rows[0].length - 1, half = n / 2;
    const cs = Array.from({ length: Math.floor(half / 2) * 2 + 1 }, (_, i) => { const c = i - Math.floor(half / 2) + (back ? half : 0); return ((c % n) + n) % n; });
    const ring = cs.map((c) => { let r = 0; while (r < this.rows.length - 2 && v[this.rows[r + 1][c]].p[1] < y) r++; const a = v[this.rows[r][c]], b = v[this.rows[r + 1][c]], t = sat((y - a.p[1]) / (b.p[1] - a.p[1] || 1)); return { p: mix(a.p, b.p, t), w: blendW(a.w, b.w, t) }; });
    const s = back ? -1 : 1; let i = 0; while (i < ring.length - 2 && ring[i + 1].p[0] * s < x * s) i++;
    const a = ring[i], b = ring[i + 1], t = sat((x - a.p[0]) / (b.p[0] - a.p[0] || 1)), p = mix(a.p, b.p, t), e = sub(b.p, a.p), nrm = norm([-e[2] * s * Math.sign(e[0] * s || 1), 0.0, Math.abs(e[0]) * s]);
    return { p: add([x, y, p[2]], mul(nrm, lift)), n: nrm, w: blendW(a.w, b.w, t) };
  }
}

export class Tailor {
  readonly bufs = new Map<string, Buf>();
  readonly covers: Cover[] = [];
  private pending: Cover[] = [];
  look!: Look; private shapeDefaults: Record<string, number> = {}; private printSlot = 1; tag = 0;
  /** Metres added so outer layers clear inner ones. */
  level = 0;
  /** Worn beneath a bib and straps, so it must lie flat. */
  tucked = false;
  /** A thick scarf goes round the neck over this, so a hood lies flat beneath it. */
  wrapped = false;
  /** Cut for someone who is always sitting: less cloth in the skirt, so it lies on the lap. */
  seated = false;
  /** A top with a buttoned coat over it: hoods stay in and long hems hang close. An apron counts for hems only. */
  under: '' | 'coat' | 'apron' = '';
  /** Set by shoes that show the foot: how it stands in them, and which points they cover. */
  bare: { stand(p: V3): V3; hid(p: V3): boolean } | null = null;
  /** Someone in a hat has no room for goggles on the forehead. */
  hatted = false;
  /** Set by boots that trousers tuck into: height of the top and its radius. */
  tuck: { y: number; r: number } | null = null;
  constructor(readonly bs: BodySurf, readonly m: Measures, readonly head: HeadSurf, readonly body: Body, readonly skin: RGB) {}
  begin(look: Look, defaults: Record<string, number>, printSlot: number, tag: number, level: number): void { this.look = look; this.shapeDefaults = defaults; this.printSlot = printSlot; this.tag = tag; this.level = level; }
  /** Things under this garment may now be left out. Called after each garment, outermost first. */
  end(): void { this.covers.push(...this.pending); this.pending = []; }
  /** Share of the usual detail. People in many layers get fewer sides to every cord, bead and button. */
  fine = 1;
  /** A number of sides or steps at that detail, never under `least`. */
  n(full: number, least = 3): number { return this.fine < 1 ? Math.max(Math.min(full, least), Math.round(full * this.fine)) : full; }
  hide(cover: Cover): void { this.pending.push(cover); }
  /** Outsides of finished layers, and the cloth of this one that will be measured for the next. */
  private shells: Shell[] = []; private faces: Facing[] = []; private marks = new Map<Buf, number>(); private bareWrap: Wrap | null = null;
  /** Notes that the triangles `make` adds are the outside of this layer, so what is under it has to stay inside them. */
  face<T>(b: Buf, make: () => T, arm?: 0 | 1): T { const from = b.tris.length, r = make(); for (let i = from; i < b.tris.length; i++) b.verts[b.tris[i]].base = true; if (b.tris.length > from) this.faces.push({ buf: b, from, to: b.tris.length, arm }); return r; }
  /** Heights of rows on the way down, with one brought level with each hem that hangs over them, so no face has to cross it. `more` adds one if none is near. */
  rowsBy(ys: number[], more = false): number[] { const out = [...ys]; for (const { hem } of this.shells) { if (hem === null || hem > ys[0] - 0.02 || hem < ys[ys.length - 1] + (more ? 0.003 : 0.02)) continue; let k = 1; for (let i = 1; i < ys.length - 1; i++) if (Math.abs(ys[i] - hem) < Math.abs(ys[k] - hem)) k = i; if (more && (k > ys.length - 2 || Math.abs(ys[k] - hem) > 0.02)) { if (out.every((y) => Math.abs(y - hem - 0.006) > 0.008)) { out.push(hem + 0.006); out.sort((a, b) => b - a); } } else if (k < ys.length - 1) out[k] = Math.min(out[k - 1] - 0.008, Math.max(out[k + 1] + 0.008, hem + 0.006)); } return out; }
  /** Begins a layer that lies under everything finished so far. */
  open(): void { this.marks = new Map([...this.bufs.values()].map((b) => [b, b.verts.length])); this.faces = []; }
  /** Ends it: settles it inside the layers over it, then measures it for the ones to come. */
  shut(last = false): void {
    for (const s of this.shells) for (const b of this.bufs.values()) s.hold(b.verts, this.marks.get(b) ?? 0);
    if (this.faces.length && !last) this.shells.push(new Shell(this.m, this.faces, (s) => this.armAxis(s), (this.bareWrap ??= bodyWrap(this.bs)))); this.faces = [];
  }
  /** Skin well inside a finished layer. */
  buried(p: V3, w: W): boolean { return this.shells.some((s) => s.covers(p, w)); }
  s(id: string): number { return this.look.shape[id] ?? this.shapeDefaults[id] ?? 0.5; }
  hidden(part: Part, at: number, c: number): boolean { return this.covers.some((f) => f(part, at, c)); }

  buf(ink: Ink): Buf {
    const print = ink.print ? this.look.print : null, key = `${ink.surface ?? 'fabric'}|${print ?? ''}`;
    let b = this.bufs.get(key); if (!b) this.bufs.set(key, (b = new Buf()));
    b.tag = this.tag * 4 + (typeof ink.colour === 'number' ? ink.colour : 3); return b;
  }
  /** Which of the three colours prints use. */
  get printInk(): 0 | 1 | 2 { return this.printSlot as 0 | 1 | 2; }
  rgb(ink: Ink): RGB { return vivid(rgb(typeof ink.colour === 'number' ? this.look.c[ink.colour] : ink.colour, ink.shade ?? 0)); }
  private inkOf(ink: Ink): RGB | undefined { return ink.print && this.look.print ? vivid(rgb(this.look.c[this.printSlot])) : undefined; }

  /* ----- Reading the body ----- */
  /** Trunk row for a share. */
  row(q: number): number { const a = this.bs.torso.at; let i = 0; while (i < a.length - 2 && a[i + 1] < q) i++; return i + sat((q - a[i]) / (a[i + 1] - a[i])); }
  /** Share of the trunk for a row: the other way round from `row`. */
  share(r: number): number { const a = this.bs.torso.at, i = Math.max(0, Math.min(a.length - 2, Math.floor(r))); return num(a[i], a[i + 1], r - i); }
  torso(r: number, c: number): Spot {
    const f = Math.floor(c); if (f !== c) { const a = this.torso(r, f), b = this.torso(r, f + 1), t = c - f; return { p: mix(a.p, b.p, t), n: norm(mix(a.n, b.n, t)), w: blendW(a.w, b.w, t) }; }
    return this.sheet(this.bs.torso.rows, r, ((c % TC) + TC) % TC);
  }
  private sheet(rows: number[][], r: number, c: number): Spot {
    const { p, n, w } = this.bs; let i = Math.max(0, Math.min(rows.length - 2, Math.floor(r))), j = i + 1;
    while (rows[i][c] < 0) i--; while (rows[j][c] < 0) j++; // span the armhole
    const t = sat((r - i) / (j - i)), a = rows[i][c], b = rows[j][c];
    return { p: mix(p[a], p[b], t), n: norm(mix(n[a], n[b], t)), w: blendW(w[a], w[b], t) };
  }
  limb(kind: 'arm' | 'leg', side: 0 | 1, d: number, c: number): Spot & { r: number } {
    const sh = (kind === 'arm' ? this.bs.arms : this.bs.legs)[side], up = kind === 'arm', a = sh.at; let i = 0;
    while (i < a.length - 2 && (up ? a[i + 1] < d : a[i + 1] > d)) i++;
    const r = i + sat((d - a[i]) / (a[i + 1] - a[i])), n = up ? AC : LC; return { ...this.sheet(sh.rows, r, ((c % n) + n) % n), r };
  }

  /* ----- Trunk ----- */
  trunk(cut: TorsoCut): Panel & { hole: Map<number, number> } {
    if (this.tucked) cut = { ...cut, ease: Math.min(cut.ease, 0.0065), taut: (cut.taut ?? 0.6) * 0.3, drape: 0.1, flare: 0, folds: (cut.folds ?? 0) * 0.4 };
    const { bs } = this, [h0, h1] = bs.hole, low = this.row(cut.hem), n1 = cut.rows ?? 7, taut = cut.taut ?? 0.6, drape = cut.drape ?? 0.4, ease = cut.ease + this.level;
    const sp = cut.split, along = (r: number, c: number): number => {
      const s = c > TC / 2 ? c - TC : c; if (!sp || Math.abs(s) >= 7) return c; const q = this.share(r), L = sp.left(q), R = sp.right(q); return s === 0 ? (L + R) / 2 : s > 0 ? num(L, 7, (s - 1) / 6) : num(R, -7, (-s - 1) / 6);
    }, near = (r: number, c: number) => ((Math.round(along(r, c)) % TC) + TC) % TC;
    const neck = Array.from({ length: TC + 1 }, (_, c) => this.row(cut.neck(sp && (c < 7 || c > TC - 7) ? ((x) => (x > TC / 2 ? x - TC : x))(along(this.row(1.06), c)) : c > TC / 2 ? c - TC : c)));
    const topMax = Math.max(...neck), short = topMax < h0; // stops below the arms, like trousers
    const list = short ? Array.from({ length: n1 + 1 }, (_, i) => num(low, topMax, i / n1)) : [...Array.from({ length: n1 }, (_, i) => num(low, h0, i / n1)), ...Array.from({ length: h1 - h0 + 1 }, (_, i) => h0 + i)];
    if (topMax > h1) for (let i = 1; i <= 3; i++) list.push(num(h1, topMax, i / 3));
    const at = list.map((r) => neck.map((n) => Math.min(r, n)));
    // Above the shoulder every column glides to its own neck height, so collars are even.
    for (let i = list.length - 3; i < list.length && topMax > h1; i++) for (let c = 0; c <= TC; c++) if (neck[c] > h1) at[i][c] = num(h1, neck[c], (i - (list.length - 4)) / 3);
    const isHole = (r: number, c: number) => bs.torso.rows[Math.floor(r)]?.[c] < 0 && Number.isInteger(r);
    const spots = at.map((row) => row.map((r, c) => this.torso(r, along(r, c)))), pos = spots.map((row, i) => row.map((s, c) => mad(s.p, s.n, ease * (topMax > h1 ? num(1, sp || cut.even ? 0.75 : 0.35, step(h1, topMax, list[i])) : 1) + (cut.flare ?? 0) * Math.max(0, 1 - i / n1) ** 1.5 * (isHole(at[i][c], c % TC) ? 0 : 1))));
    const bodyR = (p: V3) => Math.hypot(p[0], p[2] + 0.008), scaleTo = (p: V3, r: number) => { const k = r / (bodyR(p) || 1); p[0] *= k; p[2] = (p[2] + 0.008) * k - 0.008; };
    const holeIdx = list.map((r) => Array.from({ length: TC + 1 }, (_, c) => r > h0 && r < h1 && isHole(r, c % TC)));
    // Bridge hollows across each row.
    pos.forEach((row, i) => { if (list[i] > h1) return; const pts = row.filter((_, c) => !holeIdx[i][c] && c < TC); const hull = hullRadius(pts); row.forEach((p) => { const r = bodyR(p); scaleTo(p, Math.max(r, num(r, hull(p), taut))); }); });
    // Hang from the widest point above.
    const slip = num(1.6, 0.12, drape), from = short ? 0 : list.indexOf(h0) + 1;
    for (let i = from - 1; i >= 0; i--) pos[i].forEach((p, c) => { const up = pos[i + 1][c], want = bodyR(up) - Math.abs(up[1] - p[1]) * slip, r = bodyR(p); if (want > r) scaleTo(p, num(r, want, 0.35 + 0.65 * drape)); });
    if (cut.folds) pos.forEach((row, i) => { if (list[i] >= h0) return; row.forEach((p, c) => { const a = ((c % TC) / TC) * Math.PI * 2, y = p[1], k = 1 - i / n1; scaleTo(p, bodyR(p) + cut.folds! * (0.55 * lumps(Math.cos(a) * 3.4, y * 22, Math.sin(a) * 3.4) + 0.5 * k * Math.sin(a * 7 + y * 9))); }); });
    relax(pos, 2, 0.4, (r, c) => holeIdx[r][c] || (!!sp && c % TC === 0));
    pos.forEach((row, i) => row.forEach((p, c) => { if (list[i] > h1) return; const s = spots[i][c], d = (p[0] - s.p[0]) * s.n[0] + (p[1] - s.p[1]) * s.n[1] + (p[2] - s.p[2]) * s.n[2]; if (d < ease * 0.8) { const q = mad(p, s.n, ease * 0.8 - d); p[0] = q[0]; p[1] = q[1]; p[2] = q[2]; } }));
    // Whatever an outer layer hides lies flat, so it cannot bulge out past the edge.
    pos.forEach((row, i) => row.forEach((_, c) => { if (this.hidden('torso', at[i][c], near(at[i][c], c))) row[c] = mad(spots[i][c].p, spots[i][c].n, 0.003); else if (sp?.over) { const e = c > TC / 2 ? c - TC : c; if (e * sp.over > 0 && e * sp.over < 7) row[c] = mad(row[c], spots[i][c].n, (sp.lap ?? 0.004) * step(7, 5.6, along(at[i][c], c) * sp.over)); } }));
    // Rows that ran out of cloth at a scooped neck or a V fold onto the edge itself.
    if (sp || cut.even) for (let i = 1; i < pos.length; i++) for (let c = 0; c <= TC; c++) if (at[i][c] === at[i - 1][c]) pos[i][c] = [...pos[i - 1][c]] as V3;
    pos.forEach((row) => { row[TC] = row[0]; });
    // Bodies tilt at the hips but hems are cut level.
    const level = pos[0].reduce((a, p) => a + p[1] / (TC + 1), 0); if (!short) { const drop = pos[0].map((p) => (level - p[1]) * 0.85), m = Math.min(5, n1); for (let i = 0; i < m; i++) pos[i].forEach((p, c) => { if (c < TC) p[1] += drop[c] * (1 - i / m); }); }
    // Flat pattern: u round the chest, v up each column.
    const b = this.buf(cut.ink), col = this.rgb(cut.ink), ink = this.inkOf(cut.ink), h = short ? list.length - 1 : list.indexOf(h0), us = [0]; for (let c = 1; c <= TC; c++) us.push(us[c - 1] + len(sub(pos[h][c], pos[h][c - 1])));
    const vs = pos.map(() => new Array<number>(TC + 1).fill(0)); for (let c = 0; c <= TC; c++) { vs[h][c] = 1; for (let i = h - 1; i >= 0; i--) vs[i][c] = vs[i + 1][c] - len(sub(pos[i][c], pos[i + 1][c])); for (let i = h + 1; i < pos.length; i++) vs[i][c] = vs[i - 1][c] + len(sub(pos[i][c], pos[i - 1][c])); }
    const hole = new Map<number, number>(), rows = pos.map((row, i) => row.map((p, c) => { const id = b.v(p, col, spots[i][c].w, [us[c], vs[i][c]], ink), body = Number.isInteger(at[i][c]) ? bs.torso.rows[at[i][c]][c % TC] : -1; if (body >= 0 && c < TC) hole.set(body, id); return id; }));
    const gone = (r: number, c: number) => [[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]].every(([i, j]) => this.hidden('torso', at[i][j], near(at[i][j], j)));
    this.face(b, () => b.sheet(rows, false, (r, c) => { if ((sp && (c === 0 || c === TC - 1)) || (cut.only && !cut.only(c))) return false; const e = c >= TC / 2 ? TC - 1 - c : c; return !(list[r] >= h0 && list[r] < h1 && e >= 7 && e < 11) && !gone(r, c); }));
    const lo = low + 0.5; this.pending.push((part, r, c) => {
      if (part !== 'torso' || r <= lo || r >= neck[Math.round(c) % TC] - (sp || cut.even ? 0.35 : topMax > h1 ? 2.1 : 0.7) || (cut.only && !(cut.only(Math.floor(c)) && cut.only((Math.floor(c) + TC - 1) % TC)))) return false; if (!sp) return true;
      const x = c > TC / 2 ? c - TC : c, q = this.share(r), L = sp.left(q), R = sp.right(q); return x > L + 0.15 || x < R - 0.15;
    });
    return Object.assign(new Panel(b, rows, true), { hole });
  }

  /** Tube of cloth down an arm. `to` is the share of the whole arm, 1 = wrist. */
  sleeve(side: 0 | 1, on: { hole: Map<number, number>; buf: Buf } | null, to: number, o: { ease: number; end?: number; loose?: (t: number) => number; folds?: number; ink: Ink; rows?: number }): number[][] {
    const { bs, m } = this, L = m.upper + m.fore, last = to * L, ease = o.ease + this.level, b = this.buf(o.ink), col = this.rgb(o.ink), ink = this.inkOf(o.ink), part: Part = side ? 'armR' : 'armL', n = this.n(o.rows ?? Math.max(4, Math.round(to * 13)), 4);
    const ds = Array.from({ length: n + 1 }, (_, i) => (i / n) ** 1.3 * last), loop = bs.arms[side].rows[0], out: number[][] = [], us: number[] = [];
    // Crowd rows round the elbow, where cloth has to bend.
    if (last > m.upper * 1.2) for (let i = 1; i < n; i++) ds[i] = num(ds[i], m.upper, 0.45 * Math.max(0, 1 - Math.abs(ds[i] - m.upper) / (m.upper * 0.7)));
    ds.forEach((d, i) => {
      const t = i / n, row: number[] = [], sp = Array.from({ length: AC + 1 }, (_, c) => this.limb('arm', side, d, c)), centre = sp.slice(0, AC).reduce<V3>((a, s) => mad(a, s.p, 1 / AC), [0, 0, 0]), axis = this.armAxis(side);
      for (let c = 0; c <= AC; c++) {
        const s = sp[c], extra = ease + (o.end ?? 0) * t * t + (o.loose?.(t) ?? 0);
        let p = i === 0 && on ? on.buf.verts[on.hole.get(loop[c % AC])!].p : mad(s.p, s.n, extra);
        if (i > 0 && o.folds) { const a = (c / AC) * Math.PI * 2, near = 0.35 + 0.65 * Math.exp(-(((d - m.upper) / 0.07) ** 2)); p = add(p, mul(norm(sub(p, centre)), o.folds * near * step(0, 2, i) * (Math.sin(d * 95 + Math.cos(a) * 2.2) * 0.6 + lumps(Math.cos(a) * 2, d * 40, Math.sin(a) * 2) * 0.7))); }
        if (i > 0) p = mad(p, axis, -0.004 * Math.cos((c / AC) * Math.PI * 2) * t); // hems dip under the arm
        if (us.length <= c) us.push(c === 0 ? 0 : us[c - 1] + 0.016 * m.g);
        row.push(b.v([...p] as V3, col, s.w, [us[c], d], ink));
      }
      row[AC] = b.v(b.verts[row[0]].p, col, sp[AC].w, [us[AC], d], ink); out.push(row);
    });
    this.face(b, () => b.sheet(out, side === 1, (r, c) => ![[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]].every(([i, j]) => this.hidden(part, ds[i], j % AC))), side);
    const lim = last - 0.018; this.pending.push((q, d) => q === part && d < lim);
    return out;
  }
  armAxis(side: 0 | 1): V3 { const e = this.bs.rig.bind[B[side ? 'swingR' : 'swingL']].elements; return [-e[4], -e[5], -e[6]]; }

  /** Trouser or skirt-short leg below a trunk piece. `hem` is a height in metres. */
  leg(side: 0 | 1, on: { hole: Map<number, number>; buf: Buf }, hem: number, o: { ease: number; /** Least radius down the leg, 0 hip to 1 hem. */ width?: (t: number) => number; folds?: number; ink: Ink; rows?: number }): number[][] {
    const { bs, m } = this, s = side ? -1 : 1, b = this.buf(o.ink), col = this.rgb(o.ink), ink = this.inkOf(o.ink), part: Part = side ? 'legR' : 'legL', ease = o.ease + this.level, loop = bs.legs[side].rows[0], top = m.crotch + 0.012 * m.k, n = o.rows ?? 11;
    const ys = [NaN, ...this.rowsBy(Array.from({ length: n }, (_, i) => num(top, hem, i / (n - 1))))], out: number[][] = [];
    ys.forEach((y, i) => {
      const t = i === 0 ? 0 : (top - y) / (top - hem), cx = s * m.hip[0] * num(1, 0.96, t), cz = -0.012, row: number[] = [], w = o.width?.(t) ?? 0;
      for (let c = 0; c <= LC; c++) {
        const k = c % LC, sp = i === 0 ? null : this.limb('leg', side, y, k), a = ((k + 2) / LC) * Math.PI * 2; let p: V3, wt: W;
        if (!sp) { const id = loop[k], g = on.hole.get(id); p = g !== undefined ? [...on.buf.verts[g].p] : mad(bs.p[id], bs.n[id], ease); wt = bs.w[id]; }
        else {
          p = mad(sp.p, sp.n, ease); wt = sp.w; const d: V3 = [p[0] - cx, 0, p[2] - cz], r = Math.hypot(d[0], d[2]), want = Math.max(r, num(r, w, step(0, 0.25, t)));
          const fold = o.folds ? o.folds * step(0.02, 0.2, t) * (lumps(Math.cos(a) * 2.2, y * 26, Math.sin(a) * 2.2 + side * 4) + (t > 0.8 ? Math.sin(y * 120 + Math.cos(a) * 1.5) * (t - 0.8) * 4 : 0)) : 0, q = (want + fold) / (r || 1);
          p = [cx + d[0] * q, p[1], cz + d[2] * q]; if (p[0] * s < 0.0025) p[0] = s * 0.0025;
          if (this.tuck && y < this.tuck.y - 0.02) p = mad(sp.p, sp.n, 0.003); // inside a boot
        }
        row.push(b.v(p, col, wt, [(k === c ? c : LC) * 0.024 * m.g, i === 0 ? top + 0.03 : y], ink));
      }
      out.push(row);
    });
    relaxRows(b, out.slice(0, 5), 2);
    b.sheet(out, side === 0, (r, c) => ![[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]].every(([i, j]) => this.hidden(part, i === 0 ? top + 0.03 : ys[i], j % LC)));
    const lim = hem + 0.02; this.pending.push((q, y) => q === part && y > lim);
    return out;
  }

  /** Skirt from a height down to a hem. Radius follows the hips and thighs, then flares. */
  skirt(y0: number, y1: number, o: { ease: number; flare: number; ruffle?: number; waves?: number; ink: Ink; rows?: number; puff?: number; start?: number }): number[][] {
    const { m } = this, N = 36, n = o.rows ?? 7, b = this.buf(o.ink), col = this.rgb(o.ink), ink = this.inkOf(o.ink), out: number[][] = [];
    const reach = (y: number, a: number): number => {
      let best = 0; const d: V3 = [Math.sin(a), 0, Math.cos(a)], see = (p: V3) => { best = Math.max(best, p[0] * d[0] + (p[2] + 0.01) * d[2]); };
      if (y > m.crotch - 0.01) { const r = this.rowAtY(y); for (let c = 0; c < TC; c += 1) see(this.torso(r, c).p); }
      if (y < m.crotch + 0.06) for (const s of [0, 1] as const) for (let c = 0; c < LC; c += 2) see(this.limb('leg', s, Math.max(y, m.ankle), c).p);
      return best;
    };
    // Skirts never narrow on the way down, so sample the widest line first.
    const hold = new Array<number>(N).fill(0), ys = this.rowsBy(Array.from({ length: n + 1 }, (_, i) => num(y0, y1, i / n)));
    for (let i = 0; i <= n; i++) {
      const y = ys[i], t = (y0 - y) / (y0 - y1), row: number[] = [];
      for (let k = 0; k < N; k++) hold[k] = Math.max(hold[k] * (y < m.crotch ? 1 : 0.985), reach(y, (k / N) * Math.PI * 2));
      for (let c = 0; c <= N; c++) {
        const k = c % N, a = (k / N) * Math.PI * 2;
        const wave = (o.ruffle ?? 0) * t ** 1.3 * Math.sin(a * (o.waves ?? 9) + 0.6) + (o.puff ?? 0) * Math.sin(Math.PI * Math.min(1, t * 1.6)), r = supportToRadius(hold, k, N) + o.ease + this.level + (o.start ?? 0) + o.flare * t + wave;
        const p: V3 = [Math.sin(a) * r, y + (o.ruffle ?? 0) * 0.5 * t * Math.cos(a * (o.waves ?? 9) + 0.6), Math.cos(a) * r - 0.01];
        row.push(b.v(p, col, this.skirtW(p), [(c / N) * 1.0, y], ink));
      }
      out.push(row);
    }
    this.face(b, () => b.sheet(out, true));
    const lim = y1 + 0.03; this.pending.push((q, y, c) => (q === 'legL' || q === 'legR') ? y > lim && y < y0 : q === 'torso' ? this.torso(y, c).p[1] < y0 - 0.02 : false);
    return out;
  }
  rowAtY(y: number): number { const n = this.bs.torso.rows.length - 1; let lo = 0, hi = n; for (let i = 0; i < 14; i++) { const r = (lo + hi) / 2; if ((this.torso(r, 0).p[1] + this.torso(r, TC / 2).p[1]) / 2 < y) lo = r; else hi = r; } return (lo + hi) / 2; }
  /** Cloth that hangs round both legs: the sides go with their own leg and the middle with the bones made for it. `t` is how much of it hangs free of the hips. */
  hangW(p: V3, t: number): W {
    const { m } = this, x = p[0] / m.g, l = step(0.02, 0.14, x), r = step(0.02, 0.14, -x), mid = 1 - l - r, f = step(-0.05, 0.05, p[2] + 0.01), knee = step(m.knee + 0.05, m.knee - 0.09, p[1]) * 0.85, up = t * (1 - knee), low = t * knee;
    return tidy([[B.hips, 1 - t], [B.thighL, up * l], [B.shinL, low * l], [B.thighR, up * r], [B.shinR, low * r], [B.skirtF, up * mid * f], [B.hemF, low * mid * f], [B.skirtB, up * mid * (1 - f)], [B.hemB, low * mid * (1 - f)]]);
  }
  skirtW(p: V3): W { const { m } = this; return this.hangW(p, step(m.hip[1] + 0.05 * m.k, m.hip[1] - 0.12 * m.k, p[1] - 0.02 * step(0.03, -0.03, p[2]))); }
  /** What is sewn to the front of trousers, which go with the legs. */
  legsW(p: V3): W {
    const { m } = this, l = step(-0.09, 0.09, p[0] / m.g), t = step(m.hip[1] + 0.05 * m.k, m.hip[1] - 0.12 * m.k, p[1] - 0.02 * step(0.03, -0.03, p[2])), knee = step(m.knee + 0.05, m.knee - 0.09, p[1]) * 0.85;
    return tidy([[B.hips, 1 - t], [B.thighL, t * l * (1 - knee)], [B.thighR, t * (1 - l) * (1 - knee)], [B.shinL, t * l * knee], [B.shinR, t * (1 - l) * knee]]);
  }

  /* ----- Finishing ----- */
  /** Turn an open edge back on itself so cloth has thickness. `inward` leads back under the cloth. */
  hem(buf: Buf, edge: number[], next: number[], ink: Ink, thick = 0.004, depth = 0.014, flip = false): void {
    const b = this.buf(ink), c = tint(this.rgb(ink), [0, 0, 0], 0.45), rows: number[][] = [[], []];
    const mid = edge.reduce<V3>((a, i) => mad(a, buf.verts[i].p, 1 / edge.length), [0, 0, 0]);
    edge.forEach((i, k) => {
      const v = buf.verts[i], up = norm(sub(buf.verts[next[k]].p, v.p)), inn = norm(sub(mid, v.p)), p = mad(v.p, inn, thick);
      rows[0].push(b.v(v.p, buf.verts[i].c, v.w, v.uv, v.ink)); rows[1].push(b.v(mad(mad(p, up, depth), inn, 0.002), c, v.w, v.uv, v.ink && c));
    });
    b.sheet(rows, !flip);
  }
  /** Round-edged band laid along an edge: collars, cuffs, waistbands. */
  band(buf: Buf, edge: number[], next: number[], width: number, lift: number, ink: Ink, flip = false, over = 0): number[][] {
    const b = this.buf(ink), c = this.rgb(ink), ik = this.inkOf(ink), nrm = edgeNormals(buf, edge, next), prof: [number, number][] = [[-0.001 - over, -0.003], [-over, lift], [width - over, lift], [width + 0.002 - over, -0.002]];
    let u = 0; const rows = prof.map(() => [] as number[]);
    edge.forEach((i, k) => {
      const v = buf.verts[i], up = norm(sub(buf.verts[next[k]].p, v.p)); if (k) u += len(sub(v.p, buf.verts[edge[k - 1]].p));
      prof.forEach(([a, h], j) => rows[j].push(b.v(mad(mad(v.p, up, a), nrm[k], h), c, v.w, [u, a], ik)));
    });
    b.sheet(rows, flip); return rows;
  }
  /** Flat patch sewn to a panel: outline as rows of [x, y], left to right and bottom to top. */
  patch(on: Panel, grid: [number, number][][], lift: number, ink: Ink, back = false, round = 0.003, press = 0): void {
    const b = this.buf(ink), c = this.rgb(ink), ik = this.inkOf(ink), R = grid.length - 1, C = grid[0].length - 1;
    const spots = grid.map((row) => row.map(([x, y]) => on.at(x, y, lift, back)));
    // Ironed flat, so it does not repeat every fold of the cloth beneath.
    for (let i = 0; i < press; i++) for (let k = 0; k <= C; k++) for (let r = 1; r < R; r++) spots[r][k].p[2] = Math.max(spots[r][k].p[2], (spots[r - 1][k].p[2] + spots[r + 1][k].p[2]) / 2);
    const rows = spots.map((row, r) => row.map((s, k) => b.v(s.p, c, s.w, grid[r][k], ik)));
    const x0 = grid[0][0][0] < grid[0][C][0]; b.sheet(rows, back ? x0 : !x0);
    // Skirt round the rim so the patch has an edge.
    const rim = [...rows[0].map((_, i) => [0, i]), ...rows.slice(1).map((_, i) => [i + 1, C]), ...rows[0].slice(1).map((_, i) => [R, C - 1 - i]), ...rows.slice(1).map((_, i) => [R - 1 - i, 0])];
    const lowRim = rim.map(([r, k]) => { const [x, y] = grid[r][k], s = on.at(x, y, Math.min(0, lift - round - 0.004), back); return b.v(s.p, tint(c, [0, 0, 0], 0.25), s.w, [x, y], ik); });
    b.sheet([lowRim, rim.map(([r, k]) => rows[r][k])], back ? x0 : !x0);
  }
  button(on: Panel, x: number, y: number, r: number, lift: number, ink: Ink, back = false): void { const s = on.at(x, y, lift, back); this.disc(s, r, 0.003, ink); }
  disc(s: Spot, r: number, h: number, ink: Ink): void {
    const b = this.buf(ink), c = this.rgb(ink), u = norm(cross([0, 1, 0], s.n)), v = cross(s.n, u), rows: number[][] = [], N = this.n(8, 6);
    for (const [q, z] of [[1, -0.003], [0.94, h * 0.8], [0, h]]) rows.push(Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * Math.PI * 2; return b.v(add(mad(s.p, s.n, z), add(mul(u, Math.cos(a) * r * q), mul(v, Math.sin(a) * r * q))), c, s.w, [0, 0]); }));
    b.sheet(rows);
  }
  /** Round cord through points, each with its own bones. */
  cord(pts: V3[], r: number | ((t: number) => number), w: (p: V3) => W, ink: Ink, sides = 7, seg = pts.length * 3, flat = 1): void {
    const b = this.buf(ink), c = this.rgb(ink), ik = this.inkOf(ink), rows: number[][] = []; let side: V3 | null = null; sides = this.n(sides); seg = this.n(seg, pts.length - 1);
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, { p, d } = path(pts, t), rr = typeof r === 'number' ? r : r(t); side = norm(side ? sub(side, mul(d, side[0] * d[0] + side[1] * d[1] + side[2] * d[2])) : Math.abs(d[1]) > 0.8 ? cross(d, [1, 0, 0]) : cross(d, [0, 1, 0]));
      const up = cross(d, side), wt = w(p); rows.push(Array.from({ length: sides + 1 }, (_, k) => { const a = (k / sides) * Math.PI * 2; return b.v(add(p, add(mul(side!, Math.cos(a) * rr), mul(up, Math.sin(a) * rr * flat))), c, wt, [a * rr, t * 0.5], ik); }));
    }
    b.sheet(rows);
  }
  /** Any grid of points, for shapes that do not follow the body. */
  grid(pts: V3[][], w: (p: V3) => W, ink: Ink, flip = false, shade?: (r: number, c: number) => number): number[][] {
    const b = this.buf(ink), c = this.rgb(ink), ik = this.inkOf(ink); let v = 0;
    const rows = pts.map((row, r) => { if (r) v += len(sub(row[0], pts[r - 1][0])); let u = 0; return row.map((p, k) => { if (k) u += len(sub(p, row[k - 1])); const d = shade?.(r, k) ?? 0; return b.v(p, d ? tint(c, d < 0 ? [0, 0, 0] : [1, 1, 1], Math.abs(d)) : c, w(p), [u, v], ik); }); });
    b.sheet(rows, flip); return rows;
  }
  headW = (): W => [[B.head, 1]];
}

/** Garments register a cutter under the same id as their def. */
export interface GarmentCut {
  id: string; cut(t: Tailor): void;
  /** Worn over the top, like dungarees. */ over?: boolean;
  /** Hats: what happens to hair above the line (head centimetres, front and back). */
  hair?: 'hide' | /** Every hair is wrapped up inside, but ears and neck still show. */ 'tuck' | { front: number; back: number; out: number; /** A ring with no crown: hair above it is left as it is. */ open?: boolean };
  /** Boots that trousers go into: they are cut first and hide the cloth inside. */ tuck?: boolean;
}
export const garments = new Registry<GarmentCut>('garments');

/* ----- Cloth helpers ----- */
/** Small bright things wash out in sunlight, so dye clothes a little deeper than walls. */
const vivid = (c: RGB): RGB => { const l = c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07; return c.map((x) => Math.max(x * 0.4, Math.min(1, l + (x - l) * 1.3))) as RGB; };
export function hullRadius(pts: V3[]): (p: V3) => number {
  const q = pts.map((p) => [p[0], p[2] + 0.008] as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list: [number, number][]) => { const h: [number, number][] = []; for (const p of list) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const hull = [...half(q), ...half([...q].reverse())];
  return (p) => {
    const dx = p[0], dz = p[2] + 0.008, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l; let best = 0;
    for (let i = 0; i < hull.length; i++) { const a = hull[i], b = hull[(i + 1) % hull.length], ex = b[0] - a[0], ez = b[1] - a[1], den = ux * ez - uz * ex; if (Math.abs(den) < 1e-9) continue; const t = (a[0] * ez - a[1] * ex) / den, s = (a[0] * uz - a[1] * ux) / den; if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6) best = Math.max(best, t); }
    return best || l;
  };
}
/** Turn "how far does it reach this way" into the outline that touches all of them. */
export function supportToRadius(h: number[], k: number, n: number): number { let r = Infinity; for (let d = -7; d <= 7; d++) r = Math.min(r, h[(k + d + n) % n] / Math.cos((d / n) * Math.PI * 2)); return r; }
function relax(pos: V3[][], rounds: number, amount: number, skip: (r: number, c: number) => boolean): void {
  const n = pos[0].length - 1;
  for (let k = 0; k < rounds; k++) {
    const old = pos.map((r) => r.map((p) => [...p] as V3));
    for (let r = 1; r + 1 < pos.length; r++) for (let c = 0; c < n; c++) {
      if (skip(r, c)) continue; const l = (c + n - 1) % n, e = (c + 1) % n; if (skip(r, l) || skip(r, e) || skip(r - 1, c) || skip(r + 1, c)) continue;
      const m = mul(add(add(old[r][l], old[r][e]), add(old[r - 1][c], old[r + 1][c])), 0.25), q = mix(old[r][c], m, amount); pos[r][c][0] = q[0]; pos[r][c][2] = q[2];
    }
  }
}
function relaxRows(b: Buf, rows: number[][], rounds: number): void {
  const n = rows[0].length - 1;
  for (let k = 0; k < rounds; k++) for (let r = 1; r + 1 < rows.length; r++) {
    const old = rows[r].map((i) => b.verts[i].p);
    for (let c = 0; c < n; c++) { const m = mul(add(add(old[(c + n - 1) % n], old[(c + 1) % n]), add(b.verts[rows[r - 1][c]].p, b.verts[rows[r + 1][c]].p)), 0.25); b.verts[rows[r][c]].p = mix(old[c], m, 0.4); }
    b.verts[rows[r][n]].p = b.verts[rows[r][0]].p;
  }
}
function edgeNormals(b: Buf, edge: number[], next: number[]): V3[] {
  const n = edge.length, loop = len(sub(b.verts[edge[0]].p, b.verts[edge[n - 1]].p)) < 1e-4, mid = edge.reduce<V3>((a, i) => mad(a, b.verts[i].p, 1 / n), [0, 0, 0]);
  return edge.map((i, k) => {
    const a = b.verts[edge[loop ? (k + n - 2) % (n - 1) : Math.max(0, k - 1)]].p, c = b.verts[edge[loop ? (k + 1) % (n - 1) : Math.min(n - 1, k + 1)]].p, t = sub(c, a), up = sub(b.verts[next[k]].p, b.verts[i].p), q = norm(cross(t, up)), out = sub(b.verts[i].p, mid);
    return q[0] * out[0] + q[1] * out[1] + q[2] * out[2] < 0 ? mul(q, -1) : q;
  });
}

/* ----- Extras for skirts, shoes, hats and scarves ----- */
/** A grid that works out for itself which side faces away from `mid`, so mirrored pieces need no flags. */
export function sheet(t: Tailor, pts: V3[][], w: (p: V3) => W, ink: Ink, mid: V3 | ((p: V3) => V3), inside = false, shade?: (r: number, c: number) => number): number[][] {
  let s = 0; for (let r = 0; r + 1 < pts.length; r++) for (let c = 0; c + 1 < pts[r].length; c++) { const p = pts[r][c], n = cross(sub(pts[r + 1][c + 1], p), sub(pts[r + 1][c], pts[r][c + 1])), d = typeof mid === 'function' ? mid(p) : sub(p, mid); s += n[0] * d[0] + n[1] * d[1] + n[2] * d[2]; }
  return t.grid(pts, w, ink, s < 0 !== inside, shade);
}
/** A raised patch on any surface `at(x, y, lift)`, x and y from 0 to 1, with its edges turned down. */
export function applique(t: Tailor, at: (x: number, y: number, h: number) => V3, nx: number, ny: number, lift: number, w: (p: V3) => W, ink: Ink, sink = 0.002): void {
  nx = t.n(nx); ny = t.n(ny, 2); const xs = [0, ...Array.from({ length: nx + 1 }, (_, i) => i / nx), 1], ys = [0, ...Array.from({ length: ny + 1 }, (_, i) => i / ny), 1], pts = ys.map((y, r) => xs.map((x, c) => at(x, y, r === 0 || c === 0 || r === ny + 2 || c === nx + 2 ? -sink : lift)));
  const up = sub(at(0.5, 0.5, 0.01), at(0.5, 0.5, 0)); sheet(t, pts, w, ink, () => up);
}
/** Reads finished cloth as a surface: r along its rows, c round its columns, lifted off along its own normal. */
export function cloth(b: Buf, rows: number[][], mid: (p: V3) => V3): (r: number, c: number, lift?: number) => Spot {
  const R = rows.length - 1, C = rows[0].length - 1, loop = len(sub(b.verts[rows[R][0]].p, b.verts[rows[R][C]].p)) < 1e-4, id = (r: number, c: number) => rows[Math.max(0, Math.min(R, r))][loop ? ((c % C) + C) % C : Math.max(0, Math.min(C, c))];
  const flat = (r: number, c: number): V3 => { const i = Math.max(0, Math.min(R - 1, Math.floor(r))), j = Math.floor(c), u = sat(r - i), v = c - j, P = (x: number, y: number) => b.verts[id(x, y)].p; return mix(mix(P(i, j), P(i, j + 1), v), mix(P(i + 1, j), P(i + 1, j + 1), v), u); };
  return (r, c, lift = 0) => { const p = flat(r, c), i = Math.max(0, Math.min(R - 1, Math.floor(r))), n = norm(cross(sub(flat(r, c + 0.6), flat(r, c - 0.6)), sub(flat(Math.min(R, r + 0.5), c), flat(Math.max(0, r - 0.5), c)))), m = mid(p), s = n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0 ? -1 : 1; return { p: mad(p, n, lift * s), n: mul(n, s), w: blendW(b.verts[id(i, Math.round(c))].w, b.verts[id(i + 1, Math.round(c))].w, sat(r - i)) }; };
}
/** A small ball: beads, bobbles, berries. */
export function bead(t: Tailor, o: V3, r: number, w: W, ink: Ink, sides = 7, rows = 5, squash: V3 = [1, 1, 1]): void {
  const tiny = t.fine < 0.75 && r < 0.008; sides = t.n(sides, tiny ? 4 : 5); rows = t.n(rows, tiny ? 2 : 3);
  t.grid(Array.from({ length: rows + 1 }, (_, i) => { const e = (i / rows) * Math.PI; return Array.from({ length: sides + 1 }, (_, j) => { const a = ((j % sides) / sides) * Math.PI * 2; return [o[0] + Math.sin(e) * Math.sin(a) * r * squash[0], o[1] - Math.cos(e) * r * squash[1], o[2] + Math.sin(e) * Math.cos(a) * r * squash[2]] as V3; }); }), () => w, ink);
}
/** Outline that clears hips and legs from `y0` down to `y1`: metres out from the middle for a row share and an angle from the front. */
export function skirtForm(t: Tailor, y0: number, y1: number, rows = 8): (q: number, a: number) => number {
  const N = 36, { m } = t, hold = new Array<number>(N).fill(0), table: number[][] = [];
  for (let i = 0; i <= rows; i++) {
    const y = num(y0, y1, i / rows), pts: V3[] = [];
    if (y > m.crotch - 0.01) { const r = t.rowAtY(y); for (let c = 0; c < TC; c++) pts.push(t.torso(r, c).p); }
    if (y < m.crotch + 0.06) for (const s of [0, 1] as const) for (let c = 0; c < LC; c += 2) pts.push(t.limb('leg', s, Math.max(y, m.ankle), c).p);
    for (let k = 0; k < N; k++) { const a = (k / N) * Math.PI * 2, sn = Math.sin(a), cs = Math.cos(a); let best = 0; for (const p of pts) best = Math.max(best, p[0] * sn + (p[2] + 0.01) * cs); hold[k] = Math.max(hold[k] * (y < m.crotch ? 1 : 0.985) * (1 - 0.035 * Math.max(0, cs)), best); } // in front it falls in towards the lap
    table.push(hold.map((_, k) => supportToRadius(hold, k, N)));
  }
  return (q, a) => { const f = (((a / (Math.PI * 2)) % 1) + 1) % 1 * N, c = Math.floor(f), g = sat(q) * rows, i = Math.min(rows - 1, Math.floor(g)), at = (r: number) => num(table[r][c % N], table[r][(c + 1) % N], f - c); return num(at(i), at(i + 1), g - i); };
}
