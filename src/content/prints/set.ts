import { addPrintArt, INK, WASH } from '@/art/prints';
import { rng } from '@/core/util';

/**
 * Twenty-four prints, drawn as if for a small harbour print shop. Each is one square that tiles.
 * INK takes the print colour and WASH is a paler version of the cloth. Work in units of the
 * square's side: the helpers below scale and wrap, so a shape hanging off one edge comes back on the other.
 */
type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
/** Draw something at (x, y), repeated wherever it crosses an edge. `r` is how far it reaches. */
function at(c: C, x: number, y: number, r: number, turn: number, draw: () => void): void {
  for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
    if (x + dx < -r || x + dx > 1 + r || y + dy < -r || y + dy > 1 + r) continue;
    c.save(); c.translate(x + dx, y + dy); c.rotate(turn); draw(); c.restore();
  }
}
const disc = (c: C, x: number, y: number, rx: number, ry = rx, a = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); c.fill(); };
const path = (c: C, d: string) => c.fill(new Path2D(d));
const line = (c: C, d: string, w: number) => { c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D(d)); };
const add = (id: string, name: string, repeat: number, draw: (c: C) => void) => addPrintArt(name, { id, repeat, draw(c, size) { c.scale(size, size); c.fillStyle = c.strokeStyle = INK; draw(c); } });
const wash = (c: C) => { c.fillStyle = c.strokeStyle = WASH; };
const ink = (c: C) => { c.fillStyle = c.strokeStyle = INK; };

/** Scatter that keeps its distance, even across the seams, so nothing piles up. */
function scatter(seed: number, n: number, gap: number): { x: number; y: number; r: number }[] {
  const rand = rng(seed), out: { x: number; y: number; r: number }[] = [], near = (a: number) => Math.min(Math.abs(a), 1 - Math.abs(a));
  for (let tries = 0; out.length < n && tries < 4000; tries++) {
    const p = { x: rand(), y: rand(), r: rand() }, g = gap * (tries > 2000 ? 0.8 : 1);
    if (out.every((q) => Math.hypot(near(p.x - q.x), near(p.y - q.y)) > g)) out.push(p);
  }
  return out;
}
const petals = (c: C, n: number, r: number, w: number) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; disc(c, Math.sin(a) * r * 0.58, -Math.cos(a) * r * 0.58, w, r * 0.44, a); } };

add('stripe', 'Deckchair stripe', 0.2, (c) => { c.fillRect(0, 0.0, 1, 0.25); c.fillRect(0, 0.5, 1, 0.25); });
add('stripe-pin', 'Pinstripe', 0.12, (c) => { for (let i = 0; i < 4; i++) c.fillRect(i / 4 + 0.09, 0, 0.06, 1); });
add('stripe-breton', 'Breton', 0.16, (c) => { for (let i = 0; i < 2; i++) c.fillRect(0, i / 2 + 0.16, 1, 0.17); });
add('dots', 'Dots', 0.18, (c) => { for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) disc(c, x, y, 0.13); });
add('dots-scatter', 'Rain on the deck', 0.24, (c) => { for (const p of scatter(3, 34, 0.13)) at(c, p.x, p.y, 0.05, 0, () => disc(c, 0, 0, 0.018 + p.r * 0.026)); });
// Packed small flowers with leaves in the gaps, tone on tone, as on Mara's yellow dress.
add('floral', 'Hedgerow', 0.26, (c) => {
  const flowers = scatter(11, 19, 0.185);
  wash(c); for (const p of scatter(29, 40, 0.115)) at(c, p.x, p.y, 0.06, p.r * TAU, () => disc(c, 0, 0, 0.018, 0.034));
  ink(c); for (const p of scatter(41, 44, 0.1)) at(c, p.x, p.y, 0.06, p.r * TAU, () => { disc(c, 0, 0, 0.0125, 0.034); disc(c, 0.024, 0.008, 0.009, 0.022, 0.9); });
  for (const p of flowers) at(c, p.x, p.y, 0.13, p.r * TAU, () => {
    c.fillStyle = '#000'; disc(c, 0, 0, 0.088); ink(c); petals(c, 5, 0.092, 0.034);
    c.fillStyle = '#000'; disc(c, 0, 0, 0.022); wash(c); disc(c, 0, 0, 0.015);
  });
});
add('daisy', 'Daisies', 0.34, (c) => { for (const [x, y, t] of [[0.25, 0.25, 0.1], [0.75, 0.75, 0.4]]) at(c, x, y, 0.2, t, () => { petals(c, 9, 0.19, 0.036); c.fillStyle = '#000'; disc(c, 0, 0, 0.056); wash(c); disc(c, 0, 0, 0.042); }); wash(c); for (const [x, y] of [[0.75, 0.25], [0.25, 0.75]]) disc(c, x, y, 0.025); });
add('check', 'Gingham', 0.14, (c) => { c.fillStyle = '#800'; c.fillRect(0, 0, 0.5, 1); c.fillRect(0, 0, 1, 0.5); ink(c); c.fillRect(0, 0, 0.5, 0.5); });
add('chequer', 'Chequerboard', 0.24, (c) => { c.fillRect(0, 0, 0.5, 0.5); c.fillRect(0.5, 0.5, 0.5, 0.5); });
add('tartan', 'Ferry tartan', 0.3, (c) => {
  const bands: [number, number, number][] = [[0, 0.3, 0.34], [0.36, 0.05, 0.5], [0.59, 0.05, 0.5], [0.8, 0.02, 0.9]];
  for (const way of [0, 1]) for (const [p, w, a] of bands) { c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgb(${Math.round(a * 255)},0,0)`; if (way) c.fillRect(0, p, 1, w); else c.fillRect(p, 0, w, 1); }
  c.globalCompositeOperation = 'source-over'; c.fillStyle = WASH; c.fillRect(0, 0.475, 1, 0.022); c.fillRect(0.475, 0, 0.022, 1);
});
add('waves', 'Low tide', 0.26, (c) => { for (let r = 0; r < 4; r++) { const y = r / 4 + 0.125, o = r % 2 ? 0.25 : 0; if (r % 2) wash(c); else ink(c); line(c, `M${-0.5 + o} ${y}` + [0, 1, 2, 3].map(() => 'q.125 -.13 .25 0t.25 0').join(''), 0.035); } });
// Rolling crests with a curl, the old way of drawing the sea.
add('crests', 'Rough crossing', 0.3, (c) => { for (let r = 0; r < 2; r++) for (let i = 0; i < 2; i++) at(c, i / 2 + r * 0.25, r / 2 + 0.38, 0.4, 0, () => { line(c, 'M-.25 .06C-.12 .08 -.06 -.17 .08 -.15C.19 -.13 .17 .02 .08 .01C.03 0 .05 -.06 .09 -.055', 0.032); wash(c); line(c, 'M-.2 .12C-.08 .12 0 .1 .25 .1', 0.018); ink(c); }); });
add('gulls', 'Gulls', 0.38, (c) => { for (const [i, p] of [[0.22, 0.2, -0.12], [0.72, 0.34, 0.15], [0.3, 0.66, 0.1], [0.8, 0.84, -0.2]].entries()) at(c, p[0], p[1], 0.2, p[2], () => { const s = i % 2 ? 0.8 : 1; c.scale(s, s); path(c, 'M0 .03C-.03 -.03 -.09 -.075 -.18 -.045C-.11 -.035 -.06 0 -.02 .055Q0 .075 .02 .055C.06 0 .11 -.035 .18 -.045C.09 -.075 .03 -.03 0 .03Z'); }); wash(c); for (const p of scatter(8, 7, 0.26)) disc(c, p.x, p.y, 0.012); });
add('anchors', 'Anchors', 0.32, (c) => { for (const [x, y, t] of [[0.25, 0.26, -0.25], [0.75, 0.76, 0.25]]) at(c, x, y, 0.22, t, () => { line(c, 'M0 -.1V.14M-.07 -.06H.07M-.125 .04C-.12 .11 -.06 .145 0 .145C.06 .145 .12 .11 .125 .04', 0.034); line(c, 'M0 -.1a.033 .033 0 1 1 .001 0', 0.022); path(c, 'M-.165 .06L-.12 -.01L-.085 .065ZM.165 .06L.12 -.01L.085 .065Z'); }); });
add('boats', 'Paper boats', 0.36, (c) => { for (const [x, y, t] of [[0.25, 0.27, -0.06], [0.75, 0.77, 0.08]]) at(c, x, y, 0.25, t, () => { path(c, 'M-.18 .05H.18L.11 .13H-.11Z'); path(c, 'M.012 -.15L.13 .025H.012Z'); wash(c); path(c, 'M-.012 -.11L-.1 .025H-.012Z'); line(c, 'M-.2 .175q.05 -.04 .1 0t.1 0t.1 0t.1 0', 0.016); ink(c); }); });
add('fish', 'Shoal', 0.3, (c) => { for (let r = 0; r < 4; r++) for (let i = 0; i < 2; i++) at(c, i / 2 + (r % 2) * 0.25 + 0.12, r / 4 + 0.125, 0.16, 0, () => { if (r % 2) c.scale(-1, 1); path(c, 'M.12 0C.07 -.065 -.02 -.065 -.075 -.012L-.135 -.055Q-.115 0 -.135 .055L-.075 .012C-.02 .065 .07 .065 .12 0Z'); wash(c); disc(c, 0.07, -0.012, 0.011); ink(c); }); });
add('scallops', 'Scallops', 0.24, (c) => { for (let r = 4; r >= -1; r--) for (let i = -1; i < 3; i++) { const x = i / 2 + (r & 1 ? 0.25 : 0) + 0.25, y = r / 4; c.fillStyle = '#000'; disc(c, x, y, 0.25); for (const [R, w] of [[0.232, 0.03], [0.165, 0.026], [0.1, 0.026]]) { c.lineWidth = w; if (R < 0.12) wash(c); else ink(c); c.beginPath(); c.arc(x, y, R, 0, Math.PI); c.stroke(); } } });
// Two lemons on a slant with leaves, for Theo.
add('lemons', 'Theo’s lemons', 0.36, (c) => { for (const [x, y, t] of [[0.24, 0.26, 0.5], [0.74, 0.76, -0.6]]) at(c, x, y, 0.24, t, () => { path(c, 'M0 -.165C.02 -.15 .025 -.135 .06 -.12C.125 -.09 .125 .07 .055 .11C.025 .125 .02 .145 0 .16C-.02 .145 -.025 .125 -.055 .11C-.125 .07 -.125 -.09 -.06 -.12C-.025 -.135 -.02 -.15 0 -.165Z'); wash(c); c.save(); c.rotate(0.15); disc(c, -0.052, -0.02, 0.015, 0.055, 0.1); c.restore(); path(c, 'M.01 -.165C.05 -.235 .13 -.225 .165 -.18C.12 -.14 .06 -.135 .01 -.165Z'); ink(c); }); wash(c); for (const [x, y, t] of [[0.72, 0.24, 0.8], [0.24, 0.76, -0.5]]) at(c, x, y, 0.12, t, () => { path(c, 'M0 -.09C.05 -.04 .05 .04 0 .09C-.05 .04 -.05 -.04 0 -.09Z'); }); });
add('ferns', 'Ferns', 0.34, (c) => { for (const [x, y, up] of [[0.25, 0.5, 1], [0.75, 0, -1]]) at(c, x, y, 0.5, up < 0 ? Math.PI : 0, () => { line(c, 'M0 .44V-.42', 0.016); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const Y = 0.36 - i * 0.088, l = 0.13 * Math.sin(((i + 1.6) / 11) * Math.PI) + 0.025; disc(c, s * l * 0.62, Y - l * 0.42, 0.019, l * 0.62, s * 0.95); } }); });
add('leaves', 'Laurel', 0.3, (c) => { for (const p of scatter(19, 15, 0.215)) at(c, p.x, p.y, 0.14, p.r * TAU, () => { path(c, 'M0 -.105C.056 -.05 .056 .045 0 .1C-.056 .045 -.056 -.05 0 -.105Z'); c.strokeStyle = '#000'; line(c, 'M0 .1V-.06', 0.01); ink(c); }); });
add('terrazzo', 'Terrazzo', 0.4, (c) => { const rand = rng(77); for (const [i, p] of scatter(23, 46, 0.115).entries()) { if (i % 3 === 0) wash(c); else ink(c); const r = 0.022 + p.r * 0.034, n = 4 + (i % 3); const pts = Array.from({ length: n }, (_, j) => { const a = (j / n) * TAU + rand() * 0.7, q = r * (0.75 + rand() * 0.6); return `${(Math.cos(a) * q).toFixed(3)} ${(Math.sin(a) * q).toFixed(3)}`; }); at(c, p.x, p.y, 0.09, 0, () => path(c, `M${pts.join('L')}Z`)); } });
add('zigzag', 'Chevron', 0.2, (c) => { for (const y of [0.18, 0.68]) line(c, `M-.25 ${y + 0.12}L0 ${y - 0.12}L.25 ${y + 0.12}L.5 ${y - 0.12}L.75 ${y + 0.12}L1 ${y - 0.12}L1.25 ${y + 0.12}`, 0.13); });
add('knots', 'Fisherman’s knit', 0.16, (c) => { for (const x of [0.25, 0.75]) for (let i = -1; i < 5; i++) { const y = i / 4; if (x < 0.5) ink(c); else wash(c); disc(c, x - 0.085, y + 0.12, 0.05, 0.13, -0.6); disc(c, x + 0.085, y + 0.12, 0.05, 0.13, 0.6); } });
add('stars', 'Night watch', 0.32, (c) => { for (const [i, p] of scatter(31, 15, 0.215).entries()) at(c, p.x, p.y, 0.09, p.r, () => { const R = i % 3 ? 0.036 : 0.07; if (i % 3 === 2) wash(c); else ink(c); c.beginPath(); for (let j = 0; j < 10; j++) { const a = (j / 10) * TAU, q = j % 2 ? R * 0.45 : R; c.lineTo(Math.sin(a) * q, -Math.cos(a) * q); } c.fill(); }); });
