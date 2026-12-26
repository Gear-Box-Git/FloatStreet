import type { ArtService } from '@/art/contracts';
import { accessLegs } from '@/build/access';
import { PLINTH, STOREY, WALL_H, WALL_T, type HouseLayout, type WallSegment } from '@/build/contracts';
import { roomRect } from '@/build/layout';
import type { House } from '@/core/types';
import { porches, roofs, shapeOf } from '@/data/defs';
import { Cells, cornersOf, edgesOf, type Edge } from './cells';
import { PLAIN } from './finishes';
import { FEEL, tone, type Mesher, type V3 } from './mesher';
import { drawRoof } from './roofs';
import { porchShapes, roofShapes, sidingShapes, type RoofJob } from './styles';
import { between, drawOpening, Face, holesOf, isOutside, panel } from './walls';

const TRIM = `h:${PLAIN}`, T2 = WALL_T / 2;

/** Heights shared by the walls, bands and roofs. */
export interface Storeys { ground: Cells; upper: Cells; lift: number; groundTop: number; upperTop: number }
export function storeysOf(house: House): Storeys {
  const rooms = Object.values(house.rooms), low = rooms.filter((r) => r.level === 0), high = rooms.filter((r) => r.level === 1);
  const lift = low.some((r) => r.raised) ? PLINTH : 0, groundTop = (high.length ? STOREY : WALL_H) + lift;
  return { ground: new Cells(low.map(roomRect)), upper: new Cells(high.map(roomRect)), lift, groundTop, upperTop: groundTop + WALL_H };
}

/** The whole outside of a house, up to the storey given: siding, trims, windows, porch and roofs. */
export function buildShell(m: Mesher, art: ArtService, house: House, layout: HouseLayout, upTo: 'roof' | 'ground'): void {
  const t = storeysOf(house), x = house.exterior, sid = sidingShapes.get(x.siding), body = tone(x.sidingLook.c[0]), groove = tone(x.sidingLook.c[0], -0.45), trim = tone(x.sidingLook.c[1]);
  const storeys = [{ level: 0, cells: t.ground, y0: 0, y1: t.groundTop }, ...(upTo === 'roof' && !t.upper.empty ? [{ level: 1, cells: t.upper, y0: t.groundTop, y1: t.upperTop }] : [])];
  for (const st of storeys) {
    m.pick({ kind: 'exterior', id: 'siding' });
    const segs = layout.walls.filter((w) => w.level === st.level && w.kind === 'wall' && isOutside(house, w));
    for (const seg of segs) {
      const f = new Face(seg, st.y0, seg.side === 's' || seg.side === 'e' ? 1 : -1, T2), H = st.y1 - st.y0;
      panel(m, f, `h:${sid.finish}`, -T2, seg.length + T2, 0, H, holesOf(seg.openings, seg.y - st.y0), body, groove);
      const low = seg.openings.filter((o) => o.kind === 'door' && seg.y - st.y0 < 0.1);
      if (st.level === 0) for (const [p, q] of between(-T2, seg.length + T2, low)) { f.strip(m, p, q, 0, 0.13, 0.018, trim); f.shadeFloor(m, p, q, 0.008, 0.6, 0.5); }
      f.shadeDown(m, 0, seg.length, H, 0.5, 0.34);
      if (st.level === 0 && upTo === 'roof' && !t.upper.empty) f.shadeUp(m, 0, seg.length, 0.13, 0.5, 0.12);
    }
    const band = (e: Edge, y0: number, y1: number, out: number) => {
      const corner = (cx: number, cz: number) => cornersOf(st.cells).find((c) => c.x === cx && c.z === cz && (e.side === 'n' || e.side === 's' ? c.sz === (e.side === 's' ? 1 : -1) : c.sx === (e.side === 'e' ? 1 : -1)));
      const grow = (cx: number, cz: number) => { const c = corner(cx, cz); return !c ? 0 : c.kind === 'out' ? T2 + out : -T2; };
      new Face(e, 0, e.side === 's' || e.side === 'e' ? 1 : -1, T2).strip(m, -grow(e.x0, e.z0), e.length + grow(e.x1, e.z1), y0, y1, out, trim);
    };
    for (const e of edgesOf(st.cells)) { if (st.level === 1) band(e, st.y0 - 0.08, st.y0 + 0.08, 0.035); band(e, st.y1 - 0.14, st.y1 - 0.005, 0.026); }
    for (const c of cornersOf(st.cells)) {
      // Boards lap the corner from both sides; notches get a slim bead.
      const near = c.kind === 'out' ? T2 + 0.024 : T2 + 0.045, far = c.kind === 'out' ? 0.085 : -T2 + 0.01, xs = [c.x + c.sx * near, c.x - c.sx * far].sort((a, b) => a - b), zs = [c.z + c.sz * near, c.z - c.sz * far].sort((a, b) => a - b);
      m.box(TRIM, [xs[0], st.y0, zs[0]], [xs[1], st.y1 - 0.002, zs[1]], trim, FEEL.paint, 'ud');
    }
    for (const seg of segs) for (const o of seg.openings) { drawOpening(m, art, seg, o); if (o.kind === 'door' && st.level === 0) doorLamp(m, seg, o.t + o.w / 2 + 0.28, trim); }
  }
  m.pick({ kind: 'exterior', id: 'porch' });
  porch(m, house, layout, t);
  m.pick({ kind: 'exterior', id: 'roof' });
  const def = roofs.find(x.roof), job = (cells: Cells, y: number, beside?: Cells): RoofJob => ({
    m, cells, beside, y, look: x.roofLook, shape: roofShapes.get(x.roof), s: (id) => (def ? shapeOf(def, x.roofLook, id) : 0.5), siding: { finish: sid.finish, colour: body, trim: groove },
  });
  drawRoof(job(t.upper.empty ? t.ground : new Cells(Object.values(house.rooms).filter((r) => r.level === 0).map(roomRect), t.upper), t.groundTop, t.upper.empty ? undefined : t.upper), art, house);
  if (upTo === 'roof' && !t.upper.empty) drawRoof(job(t.upper, t.upperTop), art, house);
  m.pick(null);
}

/** A small brass lantern beside the front door. */
function doorLamp(m: Mesher, seg: WallSegment, u: number, trim: [number, number, number]): void {
  if (u > seg.length - 0.15 || seg.openings.some((o) => u > o.t - o.w / 2 - 0.12 && u < o.t + o.w / 2 + 0.12)) return;
  const f = new Face(seg, seg.y, seg.side === 's' || seg.side === 'e' ? 1 : -1, T2), at = (v: number, out: number): V3 => f.at(u, v, T2 + out), brass = tone('amber');
  f.strip(m, u - 0.055, u + 0.055, 1.7, 1.92, 0.018, trim);
  m.bar(at(1.87, 0.01), at(1.87, 0.11), 0.014, 0.014, 6, brass, FEEL.brass, false);
  m.spin(at(1.82, 0.11), [[0.085, 0], [0.075, 0.025], [0.03, 0.05], [0.014, 0.075], [0, 0.08]], 12, brass, FEEL.brass);
  m.glow(at(1.775, 0.11), 0.05);
}

function porch(m: Mesher, house: House, layout: HouseLayout, t: Storeys): void {
  const style = porchShapes.get(house.exterior.porch), def = porches.find(house.exterior.porch), look = house.exterior.porchLook;
  const doors = layout.walls.filter((w) => w.level === 0 && isOutside(house, w)).flatMap((w) => w.openings.filter((o) => o.kind === 'door').map((o) => ({ w, o })));
  const front = doors.sort((a, b) => 'swen'.indexOf(a.w.side) - 'swen'.indexOf(b.w.side))[0];
  if (!front) return;
  const { w } = front, flat = w.side === 'n' || w.side === 's', p = flat ? w.x0 + front.o.t : w.z0 + front.o.t;
  const edge = edgesOf(t.ground).find((e) => e.side === w.side && (flat ? e.z0 === w.z0 && p > e.x0 && p < e.x1 : e.x0 === w.x0 && p > e.z0 && p < e.z1));
  if (!edge) return;
  const start = flat ? edge.x0 : edge.z0, sign = w.side === 's' || w.side === 'e' ? 1 : -1, f = new Face(edge, 0, sign, T2);
  const reach = w.side === 's' ? house.raft.d - edge.z0 : w.side === 'n' ? edge.z0 : w.side === 'e' ? house.raft.w - edge.x0 : edge.x0;
  const clear: [number, number][] = [[p - start - 0.62, p - start + 0.62]];
  for (const a of Object.values(house.access)) for (const l of accessLegs(house, a)) {
    const [u0, u1] = (flat ? [l.a.x, l.b.x] : [l.a.z, l.b.z]).sort((x, y) => x - y);
    clear.push([u0 - start - a.width / 2 - 0.15, u1 - start + a.width / 2 + 0.15]);
  }
  style.draw({ m, look, s: (id) => (def ? shapeOf(def, look, id) : 0.5), at: (u, y, out) => f.at(u, y, T2 + out), length: edge.length, door: p - start, top: t.groundTop - (t.upper.empty ? 0.14 : 0.12), room: reach - T2 - 0.2, clear });
}
