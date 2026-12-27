import type { BufferGeometry } from 'three';
import type { ClothingLayer, Outfit, Resident } from '@/core/types';
import { clothing, hairs, type Customisable } from '@/data/defs';
import { buildBody, type BodySurf } from './body';
import { Buf, rgb, skinRgb, tint, type RGB } from './buf';
import { Barber, hairStyles } from './barber';
import { buildEyes, buildHead, EXPRESSIONS, headSurf, type HeadPart } from './head';
import { makeRig, measure, type Measures, type Rig } from './rig';
import { garments, Tailor } from './tailor';
import { thin } from './thin';
import { num, sat } from './vec';

/** Most triangles a person may use, and what a wheelchair may add. */
export const LIMIT = 13800, CHAIR = 3200;
/** Furthest thinning may move a point, in metres. Layers keep more room than this between them. */
export const SLIP = 0.008;

/** Turns a resident into meshes. No screen needed, so tests can check fit and budgets. */
export const TAGS = ['skin', 'hair', 'beard', 'hat', 'scarf', 'top', 'coat', 'legs', 'shoes', 'glasses', 'dress', 'aid'] as const;
export type Tag = (typeof TAGS)[number];
export interface Part { /** `people:skin` or `art:fabric|stripe`. */ key: string; geometry: BufferGeometry }
export interface Built { parts: Part[]; m: Measures; rig: Rig }
/** Fresh off the table, with how it went. */
export interface Sewn extends Built { /** Triangles before any were thinned out. */ raw: number; /** Furthest that thinning moved anything, in metres. */ slip: number }

const defaults = (d?: Customisable) => Object.fromEntries((d?.sliders ?? []).map((s) => [s.id, s.def]));
export const outfitOf = (r: Resident): Outfit => r.outfits[r.wearing] ?? r.outfits.everyday ?? {};
/** Layers that show, outermost first, so what they cover can be left out. */
const ORDER: ClothingLayer[] = ['scarf', 'coat', 'dress', 'top', 'legs', 'shoes', 'hat', 'glasses'];
const LEVEL: Record<ClothingLayer, number> = { scarf: 0, coat: 0.016, dress: 0, top: 0.004, legs: 0, shoes: 0, hat: 0, glasses: 0 };
/** Layers of cloth on the body, which have to stay inside one another. */
const WORN = new Set<ClothingLayer>(['scarf', 'coat', 'dress', 'top', 'legs']);

/** Tops that need room under a coat, and tops that have to lie flat under a bib. */
const THICK: Record<string, number> = { 'top-jumper': 0.008, 'top-hoodie': 0.01, 'top-waistcoat': 0.009, 'top-sailor': 0.004 };
const FLAT = new Set(['top-jumper', 'top-shirt', 'top-hoodie', 'top-waistcoat', 'top-kurta', 'top-pyjama', 'top-blouse', 'top-sailor', 'top-polo', 'top-wrap', 'top-rash']);

interface Bare { bs: BodySurf; heads: HeadPart[]; m: Measures; rig: Rig }
const bare = new Map<string, Bare>();
/** Bodies are kept for a while: changing a shirt should not sculpt a face again. */
function bareBody(r: Resident): Bare {
  const key = JSON.stringify([r.body, r.hair.look.c[0]]), hit = bare.get(key); if (hit) return hit;
  const m = measure(r.body), rig = makeRig(m), bs = buildBody(m, rig), skin = { base: skinRgb(r.body.skin), hair: rgb(r.hair.look.c[0]), brow: tint(rgb(r.hair.look.c[0], -0.25), tint(skinRgb(r.body.skin), [0, 0, 0], 0.6), 0.2) };
  const heads = [{}, ...EXPRESSIONS.map((e) => ({ [e]: 1 }))].map((x) => buildHead(r.body, m, bs, x, skin)), b = { bs, heads, m, rig };
  bare.set(key, b); if (bare.size > 14) bare.delete(bare.keys().next().value!);
  return b;
}

export function buildPerson(r: Resident): Sewn {
  const { bs, heads, m, rig } = bareBody(r), skin = skinRgb(r.body.skin), head = headSurf(r.body, m), out = outfitOf(r), t = new Tailor(bs, m, head, r.body, skin), parts: Part[] = [];
  const hides = new Set(Object.values(out).flatMap((p) => (p ? clothing.find(p.def)?.hides ?? [] : []))), hat = out.hat && garments.find(out.hat.def)?.hair;
  t.hatted = !!out.hat; t.seated = r.aids.some((a) => a.def === 'aid-wheelchair');
  const bib = !!(out.legs && !hides.has('legs') && garments.find(out.legs.def)?.over); let order = bib ? ORDER.map((l) => (l === 'top' ? 'legs' : l === 'legs' ? 'top' : l)) : ORDER;
  if (out.shoes && garments.find(out.shoes.def)?.tuck) order = ['shoes', ...order.filter((l) => l !== 'shoes')];
  const many = order.filter((l) => out[l] && !hides.has(l)).length; t.fine = many < 4 ? 1 : many < 5 ? 0.85 : many < 6 ? 0.6 : 0.5;
  for (const layer of order) {
    const p = out[layer]; if (!p || hides.has(layer) || !garments.has(p.def)) continue;
    const def = clothing.get(p.def); t.open(); t.wrapped = out.scarf?.def === 'scarf-knit'; t.tucked = layer === 'top' && bib && FLAT.has(p.def); t.under = (layer !== 'top' && layer !== 'dress') || !out.coat || hides.has('coat') ? '' : out.coat.def === 'coat-apron' ? 'apron' : 'coat'; t.begin(p.look, defaults(def), def.printSlot ?? 1, TAGS.indexOf(layer), LEVEL[layer] + (layer === 'coat' ? Math.max(THICK[out.top?.def ?? ''] ?? 0, bib ? 0.01 : 0) : layer === 'scarf' ? (out.coat ? 0.034 + (t.wrapped ? (THICK[out.top?.def ?? ''] ?? 0) + (out.coat.def === 'coat-duffle' ? 0.012 : 0) : 0) : out.top ? 0.022 : 0.004) : 0)); garments.get(p.def).cut(t); t.end();
    if (WORN.has(layer)) t.shut(layer === 'legs' && !bib);
  }
  for (const b of t.bufs.values()) b.drop();

  for (const a of r.aids) if (garments.has(a.def)) { t.begin(a.look, {}, 1, TAGS.indexOf('aid'), 0); garments.get(a.def).cut(t); t.end(); }

  /* Skin: everything cloth does not already hide. */
  const s = new Buf(), nailC = tint(skin, [Math.min(1, skin[0] * 1.35 + 0.1), skin[1] * 1.2 + 0.05, skin[2] * 1.2 + 0.05], 0.55), palm: RGB = tint(skin, [0.72, 0.42, 0.3], 0.42);
  const hiddenV = new Uint8Array(bs.p.length), mark = (rows: number[][], at: number[], part: Parameters<Tailor['hidden']>[0]) => rows.forEach((row, i) => row.forEach((id, c) => { if (id >= 0 && c < row.length - 1 && t.hidden(part, part === 'torso' ? i : at[i], c)) hiddenV[id] = 1; }));
  mark(bs.torso.rows, bs.torso.at, 'torso'); for (const i of [0, 1] as const) { mark(bs.arms[i].rows.slice(1), bs.arms[i].at.slice(1), i ? 'armR' : 'armL'); mark(bs.legs[i].rows.slice(1), bs.legs[i].at.slice(1), i ? 'legR' : 'legL'); }
  bs.p.forEach((p, i) => { if (p[1] > m.crotch && !hiddenV[i] && t.buried(p, bs.w[i])) hiddenV[i] = 1; });
  const bare = t.bare; if (out.shoes) bs.feet.flat(2).forEach((i) => { if (!bare || bare.hid(bs.p[i])) hiddenV[i] = 1; });
  if (out.legs || out.dress) bs.crotch.flat().forEach((i) => { hiddenV[i] = 1; });
  const handSet = new Set(bs.hands.flat(2)), start = bs.arms.map((a) => a.rows[a.rows.length - 1]);
  bs.p.forEach((p, i) => {
    let c = skin; if (bs.nails.has(i)) c = nailC;
    else if (handSet.has(i) && !start.some((r) => r.includes(i))) c = tint(skin, palm, Math.max(0, -bs.n[i][0] * Math.sign(p[0]) * 0.75 - bs.n[i][1] * 0.35));
    s.v(bare && p[1] < m.knee ? bare.stand(p) : p, c, bs.w[i]);
  });
  for (const q of bs.quads) if (!q.every((i) => hiddenV[i])) s.quad(q[0], q[1], q[2], q[3]);
  const style = hairStyles.find(r.hair.def), h0 = heads[0], n = s.verts.length, full = hat === 'hide' || (hat !== 'tuck' && !!style && !style.bare), veil = hat === 'hide', crown = typeof hat === 'object' && !hat.open ? hat : null, o = head.place([0, 0, 0]);
  h0.p.forEach((p, i) => s.v(p, h0.c[i], h0.w[i]));
  h0.faces.forEach((f, i) => { if ((full || (crown && f.every((j) => { const z = (h0.p[j][2] - o[2]) / head.scale; return (h0.p[j][1] - o[1]) / head.scale > num(crown.front, crown.back, sat((8 - z) / 17)) + 1.8; }))) && h0.scalp[i]) return; if (veil && f.every((j) => (h0.p[j][2] - m.chin[2]) / head.scale < 2.2)) return; if (f.length === 3) s.tri(f[0] + n, f[1] + n, f[2] + n); else s.quad(f[0] + n, f[1] + n, f[2] + n, f[3] + n); });
  EXPRESSIONS.forEach((e, k) => heads[k + 1].p.forEach((p, i) => { const q = h0.p[i]; s.morph(e, i + n, [p[0] - q[0], p[1] - q[1], p[2] - q[2]]); }));
  parts.push({ key: 'people:skin', geometry: s.geometry([...EXPRESSIONS]) });
  const eyes = new Buf(); buildEyes(eyes, r.body, m); parts.push({ key: 'people:eyes', geometry: eyes.geometry() });

  /* Hair */
  const hair = new Buf(), curl = new Buf(), plait = new Buf(), under = { p: bs.p, quads: bs.quads, pad: out.coat ? 3.2 : out.top ? 1.4 : out.dress ? 0.6 : 0.2 };
  for (const [h, tag] of [[hat === 'hide' || hat === 'tuck' ? null : r.hair, 'hair'], [r.beard, 'beard']] as const) {
    if (!h || !hairStyles.has(h.def)) continue;
    const b = new Barber(head, h.look, defaults(hairs.find(h.def)), skin, TAGS.indexOf(tag), tag === 'hair' && typeof hat === 'object' ? hat : null, under, t.fine); hairStyles.get(h.def).grow(b); hair.append(b.straight); curl.append(b.curly); plait.append(b.plaited);
  }
  for (const b of [hair, curl, plait]) b.drop();
  if (hair.tris.length) parts.push({ key: 'people:hair', geometry: hair.geometry() }); if (curl.tris.length) parts.push({ key: 'people:curl', geometry: curl.geometry() }); if (plait.tris.length) parts.push({ key: 'people:plait', geometry: plait.geometry() });
  // Woven cloth is drawn for sofas; people wear a finer thread. Prints keep their true size.
  for (const [key, b] of t.bufs) if (key === 'fabric|') for (const v of b.verts) v.uv = [v.uv[0] * 2.6, v.uv[1] * 2.6];
  for (const [key, b] of t.bufs) if (b.tris.length) parts.push({ key: `art:${key}`, geometry: b.geometry() });
  const count = () => parts.reduce((n, p) => n + p.geometry.index!.count / 3, 0), raw = count(), room = LIMIT + (t.seated ? CHAIR : 0);
  // Busy outfits get thinned until they fit; the face, which people look at, keeps every point.
  const slip = thin(parts.filter((p) => p.key !== 'people:eyes').map((p) => ({ g: p.geometry, care: p.key === 'people:skin' ? (y, z) => (y > m.chin[1] - 0.01 && z > m.chin[2] ? 6 : 2.5) : undefined, thread: /\|./.test(p.key) ? 0.3 : undefined })), room - parts.find((p) => p.key === 'people:eyes')!.geometry.index!.count / 3, SLIP);
  return { parts, m, rig, raw, slip };
}
