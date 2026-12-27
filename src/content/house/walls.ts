import { wallStyles } from '@/data/defs';
import { look } from '@/data/palette';
import { addFinish, joint, smooth } from '@/world/house/finishes';
import { wallShapes } from '@/world/house/styles';

/** Ten wall finishes. `ink` in a finish takes the look's second colour. */
const frac = (t: number) => t - Math.floor(t);
/** Bricks in a staggered bond with a pale joint. */
const bricks = (rows: number, cols: number) => (u: number, v: number, n: Parameters<NonNullable<Parameters<typeof addFinish>[0]['fn']>>[2]) => {
  const row = Math.floor(v * rows), fv = v * rows - row, uu = frac(u + (row % 2) * (0.5 / cols)) * cols, col = Math.floor(uu), m = Math.min(joint(fv, 0.12), joint(uu - col, 0.045));
  const on = smooth(0.55, 0.85, m), t = n.cell(row, col, 9);
  return { tint: 0.95 - 0.13 * (1 - on) + on * (0.12 * (t - 0.5) + 0.06 * (n.fbm(u, v, 24) - 0.5)), height: on * 0.8 + 0.12 * n.fbm(u, v, 32), rough: 1 - 0.25 * on * t, ink: 1 - on };
};
addFinish(
  { id: 'wallpaint', tile: [1.6, 1.6], rough: 0.8, bump: 0.12, size: 128, fn: (u, v, n) => ({ tint: 0.985 + 0.015 * n.fbm(u, v, 5), height: 0.3 * n.fbm(u, v, 24, 24, 2) }) },
  { id: 'brick', tile: [1.68, 1.2], rough: 0.78, bump: 2.2, size: 512, fn: bricks(8, 4) },
  { id: 'walltile', tile: [0.8, 0.8], rough: 0.3, bump: 1.8, size: 256, fn: (u, v, n) => {
    const x = u * 4, y = v * 4, m = Math.min(joint(frac(x), 0.05), joint(frac(y), 0.05)), on = smooth(0.4, 0.8, m);
    return { tint: 0.97 + on * 0.06 * (n.cell(Math.floor(x), Math.floor(y), 4) - 0.5), height: Math.min(1, m * 1.3), rough: on > 0.5 ? 1 : 2.6, ink: 1 - on }; } },
  { id: 'paper-stripe', tile: [0.4, 0.4], rough: 0.88, bump: 0.4, size: 128, fn: (u, v, n) => {
    const s = frac(u * 2), wide = smooth(0.01, 0.03, s) - smooth(0.47, 0.49, s), pin = smooth(0.7, 0.715, s) - smooth(0.755, 0.77, s);
    return { tint: 0.97 + 0.03 * n.fbm(u, v, 8), height: 0.2 * n.fbm(u, v, 40), ink: Math.max(wide * 0.55, pin * 0.7) }; } },
  { id: 'paper-sprig', tile: [0.56, 0.56], rough: 0.88, bump: 0.4, size: 256, fn: (u, v, n) => {
    let ink = 0;
    for (const [cx, cy, lean] of [[0.25, 0.27, 0.5], [0.75, 0.77, -0.5]]) {
      const x = u - cx, y = v - cy, r = Math.hypot(x, y - 0.06), a = Math.atan2(y - 0.06, x), petal = 0.052 + 0.022 * Math.cos(a * 5);
      const stem = Math.abs(x - lean * 0.25 * (y - 0.04) * (y - 0.04) * 8) < 0.007 && y < 0.03 && y > -0.15;
      const leaf = (s: number, ly: number) => { const p = (x - s * 0.042) * 0.8 + (y - ly) * 0.6 * s, q = -(x - s * 0.042) * 0.6 * s + (y - ly) * 0.8; return (p / 0.042) ** 2 + (q / 0.016) ** 2 < 1; };
      if (r < petal && r > 0.017) ink = 1; else if (stem || leaf(1, -0.06) || leaf(-1, -0.095)) ink = Math.max(ink, 0.6);
    }
    return { tint: 0.97 + 0.03 * n.fbm(u, v, 8), height: 0.2 * n.fbm(u, v, 40), ink }; } },
  { id: 'paper-scallop', tile: [0.48, 0.48], rough: 0.85, bump: 0.4, size: 256, fn: (u, v, n) => {
    // Rows of overlapping fans; the nearest row in front wins.
    let ink = 0;
    const rows = 4, cols = 2, y = v * rows;
    for (let k = 1; k >= -1; k--) {
      const row = Math.floor(y) + k, off = ((row % 2) + 2) % 2 ? 0.5 : 0, x = frac(u * cols + off) - 0.5, d = Math.hypot(x, (y - row) * 0.5);
      if (y >= row && d < 0.5) { const ring = (t: number, w: number) => 1 - smooth(w, w + 0.014, Math.abs(d - t)); ink = Math.max(ring(0.475, 0.018), ring(0.33, 0.012) * 0.8, ring(0.19, 0.012) * 0.8); break; }
    }
    return { tint: 0.97 + 0.03 * n.fbm(u, v, 8), height: 0.2 * n.fbm(u, v, 40), ink }; } },
  { id: 'panelling', tile: [0.62, 0.95], rough: 0.6, bump: 5, size: 256, fn: (u, v) => {
    const x = Math.min(u, 1 - u) * 0.62, y = Math.min(v, 1 - v) * 0.95, d = Math.min(x - 0.055, y - 0.13), groove = smooth(-0.004, 0.006, d) * (1 - smooth(0.022, 0.034, d));
    return { tint: 1 - 0.17 * groove, height: 0.6 - 0.5 * groove - (d > 0.034 ? 0.12 : 0) }; } },
  { id: 'boarding', tile: [0.6, 0.6], rough: 0.62, bump: 3, size: 256, fn: (u, v, n) => {
    const f = frac(u * 5), m = joint(f, 0.05), bead = 1 - smooth(0.012, 0.03, Math.abs(f - 0.13));
    return { tint: (0.95 + 0.05 * n.fbm(v, u, 3, 40, 3)) * (0.66 + 0.34 * m) * (1 - 0.1 * bead), height: m * 0.8 - bead * 0.25 + 0.08 * n.fbm(v, u, 3, 48, 2) }; } },
);
const PARTS: [string, string, string] = ['Wall', 'Detail', 'Detail'];
const add = (id: string, name: string, price: number, l: ReturnType<typeof look>, finish: string, more: { parts?: [string, string, string]; wainscot?: { finish: string; height: number }; /** The slot that colours a print. */ print?: 1 | 2 } = {}) => {
  wallStyles.add({ id, name, price, look: l, parts: more.parts ?? PARTS, ...(more.print ? { printable: true, printSlot: more.print } : {}) }); wallShapes.add({ id, finish, print: !!more.print, wainscot: more.wainscot });
};
add('paint', 'Paint', 10, look('chalk'), 'wallpaint', { parts: ['Paint', 'Paint', 'Paint'] });
add('brick', 'Glazed brick', 28, look('sage', 'white'), 'brick', { parts: ['Brick', 'Joints', 'Joints'] });
add('tile', 'Square tile', 26, look('white', 'pebble'), 'walltile', { parts: ['Tile', 'Grout', 'Grout'] });
add('stripe', 'Regency stripe', 22, look('cream', 'sage'), 'paper-stripe', { parts: ['Paper', 'Stripe', 'Stripe'] });
add('sprig', 'Sprig wallpaper', 24, look('cream', 'fern'), 'paper-sprig', { parts: ['Paper', 'Flowers', 'Flowers'] });
add('scallop', 'Scallop wallpaper', 24, look('tide', 'cream'), 'paper-scallop', { parts: ['Paper', 'Fans', 'Fans'] });
// Any print in the game goes on these two, and so does anything drawn at the print table.
add('papered', 'Any-print wallpaper', 24, look('cream', 'teal', 'teal', 'floral'), 'wallpaint', { parts: ['Paper', 'Print', 'Print'], print: 1 });
add('panel-paper', 'Panelling and paper', 38, look('tide', 'white', 'navy', 'floral'), 'wallpaint', { parts: ['Paper', 'Panels', 'Print'], print: 2, wainscot: { finish: 'panelling', height: 0.95 } });
add('panel', 'Half panelling', 34, look('sage', 'white'), 'wallpaint', { parts: ['Paint', 'Panels', 'Panels'], wainscot: { finish: 'panelling', height: 0.95 } });
add('board', 'Boat boarding', 24, look('white'), 'boarding', { parts: ['Boards', 'Boards', 'Boards'] });
