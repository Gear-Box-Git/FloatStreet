import { CanvasTexture, DataTexture, DoubleSide, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type BufferGeometry, type Object3D, type Texture } from 'three';
import { printCanvas, repeatOf, stamped } from '@/art/prints';
import type { Look } from '@/core/types';
import { LINE, SCORE, type Emblem } from '@/data/emblems';
import { hexOf } from '@/data/palette';

/** A house's own pennant: longer than the mood flag is tall, and narrowing to a blunt end, so nobody mixes the two up. */
export const PEN_W = 1.6, PEN_H = 0.95;
const TIP = 0.42, W = 384, H = 228;

/** From the pole out along +x, with UVs that leave the drawing square instead of squeezing it towards the tip. */
export function pennantShape(): BufferGeometry {
  const g = new PlaneGeometry(PEN_W, PEN_H, 16, 5), p = g.attributes.position, uv = g.attributes.uv;
  g.translate(PEN_W / 2, 0, 0);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) * (1 - (1 - TIP) * (p.getX(i) / PEN_W)); p.setY(i, y); uv.setY(i, y / PEN_H + 0.5); }
  return g;
}

/** Painted once per look and shared. A thrown-out one is simply sent to the graphics chip again if it is still flying. */
const cloths = new Map<string, Texture>();
const MOST = 32;
export function pennantCloth(l: Look | null, e: Emblem | null): Texture {
  const key = l && e && typeof document !== 'undefined' ? stamped(`${e.id}|${JSON.stringify([l.c, l.print && { print: l.print }])}`) : '';
  let t = cloths.get(key);
  if (t) return t;
  if (key) { t = new CanvasTexture(paint(l!, e!)); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; } else { t = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; }
  cloths.set(key, t);
  if (cloths.size > MOST) for (const [k, old] of cloths) if (k && k !== key) { old.dispose(); cloths.delete(k); break; }
  return t;
}
function paint(l: Look, e: Emblem): HTMLCanvasElement {
  const el = document.createElement('canvas'); el.width = W; el.height = H;
  const c = el.getContext('2d')!, [cloth, mark] = l.c.map(hexOf), size = H * 0.72, x = W * 0.06, y = (H - size) / 2;
  c.fillStyle = cloth; c.fillRect(0, 0, W, H);
  if (l.print) {
    // At arm's length a print would be a grey blur from the jetty, so it is flown larger than it is worn.
    const tile = Math.round(Math.min(H, Math.max(H * 0.45, (repeatOf(l.print) / PEN_H) * H * 1.6))), one = printCanvas(l.print, l.c[0], l.c[1], tile);
    for (let i = 0; i < W; i += tile) for (let j = 0; j < H; j += tile) c.drawImage(one, i, j);
    c.beginPath(); c.arc(x + size / 2, H / 2, size * 0.58, 0, Math.PI * 2); c.fill();
  }
  // The strip that is sewn round the rope.
  c.fillStyle = '#0000002b'; c.fillRect(0, 0, W * 0.025, H);
  c.save(); c.translate(x, y); c.scale(size / 100, size / 100); c.lineCap = c.lineJoin = 'round';
  c.fillStyle = c.strokeStyle = mark; c.fill(new Path2D(e.fill)); if (e.line) { c.lineWidth = LINE; c.stroke(new Path2D(e.line)); }
  c.fillStyle = c.strokeStyle = cloth; if (e.cut) c.fill(new Path2D(e.cut)); if (e.score) { c.lineWidth = SCORE; c.stroke(new Path2D(e.score)); }
  c.fillStyle = mark; if (e.over) c.fill(new Path2D(e.over));
  c.restore();
  return el;
}

/** One hanging still, for pictures. */
export function pennant(l: Look, e: Emblem, at: [number, number, number], scale: number): Object3D {
  const m = new Mesh(pennantShape(), new MeshStandardMaterial({ map: pennantCloth(l, e), side: DoubleSide, roughness: 0.85 }));
  m.position.set(...at); m.scale.setScalar(scale); m.castShadow = true;
  return m;
}
