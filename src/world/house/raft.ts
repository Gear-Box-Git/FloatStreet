import { DECK_H } from '@/build/contracts';
import { railGaps, accessLegs, STEP_COUNT, STEP_RUN, HOIST_DEPTH, WAY, type AccessLeg } from '@/build/access';
import { PLINTH, RISER } from '@/build/contracts';
import { roomRect } from '@/build/layout';
import type { Access, House, Side } from '@/core/types';
import { rectMinus } from './cells';
import { PLAIN } from './finishes';
import { FEEL, tone, type Mesher, type V3 } from './mesher';
import { deckShapes, railShapes } from './styles';
import { laid } from './walls';

const TRIM = `h:${PLAIN}`;
const HULL = 0.95;

/** Hull, fenders, bollards, planked deck and the railing around it. */
export function buildRaft(m: Mesher, house: House): void {
  const { w, d } = house.raft, x = house.exterior, hull = tone(x.hullLook.c[0]), lip = tone(x.hullLook.c[1]), black = tone(x.hullLook.c[2]);
  m.pick({ kind: 'exterior', id: 'hullLook' });
  m.box(TRIM, [0, -HULL, 0], [w, -0.085, d], hull, FEEL.gloss, 'ud');
  m.box(TRIM, [-0.02, -DECK_H - 0.06, -0.02], [w + 0.02, -DECK_H + 0.05, d + 0.02], tone(x.hullLook.c[0], -0.45), FEEL.gloss, 'd');
  // The lip is a frame, so its top shows as a white edge around the planks.
  const edge = 0.085, out = 0.05;
  m.box(TRIM, [-out, -0.09, -out], [w + out, 0.012, edge], lip); m.box(TRIM, [-out, -0.09, d - edge], [w + out, 0.012, d + out], lip);
  m.box(TRIM, [-out, -0.09, edge], [edge, 0.012, d - edge], lip); m.box(TRIM, [w - edge, -0.09, edge], [w + out, 0.012, d - edge], lip);
  const fender = (fx: number, fz: number) => m.spin([fx, 0, fz], [[0, -0.6], [0.07, -0.59], [0.115, -0.54], [0.12, -0.3], [0.115, -0.08], [0.075, -0.03], [0.03, -0.02], [0.025, 0.03], [0, 0.03]], 12, black, FEEL.rubber);
  const row = (len: number, put: (t: number) => void) => { const n = Math.max(2, Math.round(len / 2.6)); for (let i = 0; i < n; i++) put(((i + 0.5) * len) / n); };
  row(w, (t) => { fender(t, d + out + 0.1); fender(t, -out - 0.1); }); row(d, (t) => { fender(w + out + 0.1, t); fender(-out - 0.1, t); });

  m.pick({ kind: 'deck', id: house.id });
  const deck = deckShapes.get(x.deck), rooms = Object.values(house.rooms).filter((r) => r.level === 0 && !r.raised).map(roomRect);
  for (const r of rectMinus({ x: edge, z: edge, w: w - edge * 2, d: d - edge * 2 }, rooms)) laid(m, `h:${deck.finish}`, r, 0, x.deckLook, true);

  m.pick({ kind: 'exterior', id: 'railing' });
  const rail = railShapes.get(x.railing), gaps = railGaps(house), inset = 0.06;
  const side = (s: Side, len: number, at: (t: number) => V3) => {
    let from = inset;
    const stops = gaps.filter((g) => g.side === s).sort((a, b) => a.from - b.from);
    for (const g of [...stops, { from: len - inset, to: len }]) { if (g.from - from > 0.55) rail.draw(m, x.railingLook, at(from), at(Math.min(g.from, len - inset))); from = Math.max(from, g.to); }
  };
  side('n', w, (t) => [t, 0.012, inset]); side('s', w, (t) => [t, 0.012, d - inset]); side('w', d, (t) => [inset, 0.012, t]); side('e', d, (t) => [w - inset, 0.012, t]);
  m.pick({ kind: 'exterior', id: 'hullLook' });
  for (const bx of [0.42, w - 0.42]) for (const bz of [0.42, d - 0.42]) bollard(m, bx, bz, black);
  m.pick(null);
}
function bollard(m: Mesher, x: number, z: number, col: [number, number, number]): void {
  if (x < 0) return;
  m.spin([x, 0, z], [[0.13, 0], [0.13, 0.025], [0.07, 0.04], [0.065, 0.2], [0.09, 0.225], [0.09, 0.265], [0.06, 0.285], [0, 0.285]], 14, col, [0.3, 0.45, 0]);
  m.bar([x - 0.15, 0.17, z], [x + 0.15, 0.17, z], 0.022, 0.022, 8, col, [0.3, 0.45, 0]);
  m.footShade(x, 0.006, z, 0.2, 0.2, 0, 0.12, 0.5);
}

/* ---------- Ways up to a raised door ---------- */
/** Steps, ramps and the parts of a hoist that stay still. */
export function buildAccess(m: Mesher, house: House): void {
  for (const a of Object.values(house.access)) {
    m.pick({ kind: 'access', id: a.id });
    const legs = accessLegs(house, a);
    if (a.kind === 'steps') steps(m, a); else if (a.kind === 'ramp') ramp(m, a, legs); else hoistFrame(m, a);
  }
  m.pick(null);
}

/** Boards across the way you walk, from `a` to `b` along a slope. */
function slab(m: Mesher, a: Access, p: V3, q: V3, w: number, thick: number, ends: boolean): void {
  const flat = Math.hypot(q[0] - p[0], q[2] - p[2]), dx = (q[0] - p[0]) / flat, dz = (q[2] - p[2]) / flat, sx = -dz, sz = dx, h = w / 2, board = tone(a.look.c[0]), dark = tone(a.look.c[0], -0.4);
  const at = (c: V3, s: number, down: number): V3 => [c[0] + sx * s, c[1] - down, c[2] + sz * s], len = Math.hypot(flat, q[1] - p[1]);
  m.poly('h:deck', [at(p, h, 0), at(q, h, 0), at(q, -h, 0), at(p, -h, 0)], [[0, 0], [0, len], [w, len], [w, 0]], board, dark);
  m.poly(TRIM, [at(p, -h, thick), at(q, -h, thick), at(q, h, thick), at(p, h, thick)], [[0, 0], [0, len], [w, len], [w, 0]], dark, FEEL.wood);
  for (const s of [-1, 1]) m.beam(TRIM, at(p, s * (h + 0.02), thick * 0.5 - 0.012), at(q, s * (h + 0.02), thick * 0.5 - 0.012), 0.045, thick + 0.04, tone(a.look.c[0], -0.12));
  if (ends) m.poly(TRIM, [at(q, h, thick), at(q, -h, thick), at(q, -h, 0), at(q, h, 0)], [[0, 0], [w, 0], [w, thick], [0, thick]], board, FEEL.wood);
}
function ramp(m: Mesher, a: Access, legs: AccessLeg[]): void {
  const post = tone(a.look.c[2]), hand = tone(a.look.c[1]), h = a.width / 2 + 0.02, lift = 0.015;
  const railing = (list: V3[]) => {
    for (let i = 0; i < list.length - 1; i++) {
      const p = list[i], q = list[i + 1], up = (v: V3, y: number): V3 => [v[0], v[1] + y, v[2]], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / 1.15));
      for (let k = i ? 1 : 0; k <= n; k++) { const c = p.map((v, j) => v + ((q[j] - v) * k) / n) as V3; m.beam(TRIM, up(c, -0.06), up(c, 0.9), 0.05, 0.05, post, FEEL.paint); }
      m.bar(up(p, 0.92), up(q, 0.92), 0.028, 0.028, 8, hand, FEEL.wood); for (const y of [0.32, 0.62]) m.bar(up(p, y), up(q, y), 0.012, 0.012, 6, tone('pebble'), FEEL.steel, false);
    }
  };
  const trestle = (x: number, y: number, z: number, side: Side) => {
    if (y < 0.13) return;
    const [dx, dz] = WAY[side], sx = -dz, sz = dx;
    for (const s of [-1, 1]) m.beam(TRIM, [x + sx * s * (h - 0.05), 0, z + sz * s * (h - 0.05)], [x + sx * s * (h - 0.05), y - 0.05, z + sz * s * (h - 0.05)], 0.07, 0.07, tone(a.look.c[0], -0.25));
    m.beam(TRIM, [x - sx * h, y - 0.1, z - sz * h], [x + sx * h, y - 0.1, z + sz * h], 0.05, 0.08, tone(a.look.c[0], -0.25));
  };
  legs.forEach((l, i) => {
    const [dx, dz] = WAY[l.dir], p: V3 = [l.a.x, l.a.y + lift, l.a.z], q: V3 = [l.b.x, l.b.y + (i === legs.length - 1 ? 0.004 : lift), l.b.z], len = Math.hypot(q[0] - p[0], q[2] - p[2]);
    slab(m, a, p, q, a.width, 0.07, true);
    const n = Math.max(1, Math.round(len / 1.3));
    for (let k = l.kind === 'landing' ? 0 : 1; k <= n; k++) { const t = Math.min(k / n, 1 - 0.05 / len) + (k === 0 ? 0.05 / len : 0); trestle(p[0] + dx * len * t, p[1] + (q[1] - p[1]) * t - 0.03, p[2] + dz * len * t, l.dir); }
    m.footShade((p[0] + q[0]) / 2, 0.008, (p[2] + q[2]) / 2, dx ? len : a.width, dx ? a.width : len, 0, 0.18, 0.5);
    if (!a.rail) return;
    const sx = -dz, sz = dx, edge = (c: V3, s: number): V3 => [c[0] + sx * s * h, c[1], c[2] + sz * s * h];
    if (l.kind !== 'landing') { for (const s of [-1, 1]) railing([edge(p, s), edge(q, s)]); return; }
    // A landing keeps its rail on the far edge and on the side away from the turn.
    const next = legs[i + 1];
    const [nx, nz] = WAY[next.dir], away = nx * sx + nz * sz > 0 ? -1 : 1;
    railing([edge(p, away), edge(q, away), edge(q, -away)]);
  });
}
function steps(m: Mesher, a: Access): void {
  const [dx, dz] = WAY[a.dir], h = a.width / 2, wood = tone(a.look.c[0]), dark = tone(a.look.c[0], -0.4);
  for (let i = 0; i < STEP_COUNT; i++) {
    const y = PLINTH - i * RISER, n0 = i * STEP_RUN, n1 = n0 + STEP_RUN + 0.02, sx = Math.abs(dz) * h, sz = Math.abs(dx) * h;
    const x = [a.x + dx * n0 - sx, a.x + dx * n1 + sx].sort((p, q) => p - q), z = [a.z + dz * n0 - sz, a.z + dz * n1 + sz].sort((p, q) => p - q);
    m.box('h:deck', [x[0], 0, z[0]], [x[1], y - 0.045, z[1]], tone(a.look.c[0], -0.12), dark, 'ud');
    m.box('h:deck', [x[0] - 0.02, y - 0.045, z[0] - (dz ? 0 : 0.02)], [x[1] + 0.02, y + 0.004, z[1] + 0.02], wood, dark);
  }
  const n = (STEP_RUN * STEP_COUNT) / 2;
  m.footShade(a.x + dx * n, 0.008, a.z + dz * n, dx ? n * 2 : a.width, dx ? a.width : n * 2, 0, 0.22, 0.6);
}

/* ---------- Hoist ---------- */
const across = (a: Access) => { const [dx, dz] = WAY[a.dir]; return { dx, dz, sx: -dz, sz: dx }; };
function hoistFrame(m: Mesher, a: Access): void {
  const { dx, dz, sx, sz } = across(a), h = a.width / 2 + 0.12, metal = tone(a.look.c[1]), dark = tone('ink'), at = (n: number, s: number, y: number): V3 => [a.x + dx * n + sx * s, y, a.z + dz * n + sz * s];
  // Twin mast beside the platform, the drive box at its foot, and buttons at sitting height.
  for (const n of [0.3, 0.62]) { m.beam(TRIM, at(n, h, 0), at(n, h, 1.62), 0.07, 0.07, metal, [0.5, 0.4, 0]); m.beam(TRIM, at(n, h - 0.05, 0.05), at(n, h - 0.05, 1.56), 0.022, 0.03, tone('pebble', -0.3), [0.9, 0.3, 0]); }
  m.beam(TRIM, at(0.22, h, 1.65), at(0.7, h, 1.65), 0.1, 0.08, metal, [0.5, 0.4, 0]);
  m.beam(TRIM, at(0.3, h + 0.12, 0.22), at(0.62, h + 0.12, 0.22), 0.2, 0.44, tone(a.look.c[2]), FEEL.gloss);
  m.beam(TRIM, at(HOIST_DEPTH + 0.1, h, 0), at(HOIST_DEPTH + 0.1, h, 0.95), 0.06, 0.06, metal, [0.5, 0.4, 0]);
  const c = at(HOIST_DEPTH + 0.1, h, 1.02); m.box(TRIM, [c[0] - 0.08, c[1] - 0.1, c[2] - 0.08], [c[0] + 0.08, c[1] + 0.12, c[2] + 0.08], tone(a.look.c[2]), FEEL.gloss);
  const f = at(HOIST_DEPTH + 0.185, h, 1.05), g = at(HOIST_DEPTH + 0.185, h, 0.96);
  m.bar(f, [f[0] + dx * 0.02, f[1], f[2] + dz * 0.02], 0.028, 0.026, 10, tone('fern'), FEEL.gloss); m.bar(g, [g[0] + dx * 0.02, g[1], g[2] + dz * 0.02], 0.028, 0.026, 10, tone('red'), FEEL.gloss);
  const mid = at(HOIST_DEPTH / 2, 0, 0), w = dx ? HOIST_DEPTH : a.width, d = dx ? a.width : HOIST_DEPTH;
  m.box(TRIM, [mid[0] - w / 2 - 0.03, 0, mid[2] - d / 2 - 0.03], [mid[0] + w / 2 + 0.03, 0.025, mid[2] + d / 2 + 0.03], dark, FEEL.rubber, 'd');
  m.footShade(mid[0], 0.008, mid[2], w + 0.1, d + 0.1, 0, 0.2, 0.55);
}
/** The part that goes up and down, drawn at its lowest. */
export function buildHoistPlatform(m: Mesher, a: Access): void {
  const { dx, dz, sx, sz } = across(a), h = a.width / 2, metal = tone(a.look.c[1]), at = (n: number, s: number, y: number): V3 => [a.x + dx * n + sx * s, y, a.z + dz * n + sz * s];
  m.pick({ kind: 'access', id: a.id });
  const mid = at(HOIST_DEPTH / 2 + 0.01, 0, 0), w = dx ? HOIST_DEPTH - 0.04 : a.width, d = dx ? a.width : HOIST_DEPTH - 0.04;
  m.box(TRIM, [mid[0] - w / 2, 0.028, mid[2] - d / 2], [mid[0] + w / 2, 0.075, mid[2] + d / 2], tone(a.look.c[0]), FEEL.wood);
  m.box(TRIM, [mid[0] - w / 2 + 0.06, 0.075, mid[2] - d / 2 + 0.06], [mid[0] + w / 2 - 0.06, 0.082, mid[2] + d / 2 - 0.06], tone('slate'), FEEL.rubber, 'd');
  for (const s of [-1, 1]) {
    const o = s * (h - 0.03);
    for (const n of [0.08, HOIST_DEPTH - 0.08]) m.bar(at(n, o, 0.06), at(n, o, 0.94), 0.02, 0.02, 8, metal, [0.5, 0.35, 0]);
    m.bar(at(0.06, o, 0.95), at(HOIST_DEPTH - 0.06, o, 0.95), 0.026, 0.026, 8, tone(a.look.c[2]), FEEL.gloss); m.bar(at(0.08, o, 0.5), at(HOIST_DEPTH - 0.08, o, 0.5), 0.013, 0.013, 6, metal, [0.5, 0.35, 0], false);
  }
  for (const n of [0.3, 0.62]) m.beam(TRIM, at(n, h - 0.02, 0.4), at(n, h + 0.09, 0.4), 0.09, 0.12, tone('ink'), FEEL.gloss);
  m.pick(null);
}
