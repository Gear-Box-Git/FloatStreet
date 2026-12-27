import { decks, floorStyles } from '@/data/defs';
import { look } from '@/data/palette';
import { addFinish, boards, joint, smooth } from '@/world/house/finishes';
import { deckShapes, floorShapes } from '@/world/house/styles';

/** Seven floors and three decks. */
const frac = (t: number) => t - Math.floor(t);
addFinish(
  { id: 'plank', tile: [4.2, 1.12], rough: 0.5, bump: 1.5, size: 512, fn: (u, v, n) => boards(u, v, n, 8, 3, { gap: 0.035, end: 0.004, vary: 0.2, grain: 0.3, dark: 0.45 }) },
  { id: 'deck', tile: [4.8, 1.28], rough: 0.68, bump: 2.4, size: 512, fn: (u, v, n) => boards(u, v, n, 8, 3, { gap: 0.05, end: 0.004, vary: 0.22, grain: 0.36, dark: 0.3 }) },
  { id: 'deck-broad', tile: [4, 1.6], rough: 0.72, bump: 2.6, size: 512, fn: (u, v, n) => boards(u, v, n, 6, 2, { gap: 0.045, end: 0.004, vary: 0.13, grain: 0.42, dark: 0.26 }) },
  { id: 'floortile', tile: [1, 1], rough: 0.32, bump: 1.5, size: 256, fn: (u, v, n) => {
    const m = Math.min(joint(frac(u * 2), 0.018), joint(frac(v * 2), 0.018)), on = smooth(0.3, 0.8, m);
    return { tint: 0.97 + 0.05 * (n.cell(Math.floor(u * 2), Math.floor(v * 2), 2) - 0.5) + 0.05 * (n.fbm(u, v, 5) - 0.5), height: Math.min(1, m * 1.3), rough: on > 0.5 ? 1 : 2.4, ink: 1 - on }; } },
  { id: 'check', tile: [1, 1], rough: 0.36, bump: 1.4, size: 256, fn: (u, v, n) => {
    const x = Math.floor(u * 2), y = Math.floor(v * 2), m = Math.min(joint(frac(u * 2), 0.012), joint(frac(v * 2), 0.012));
    return { tint: (0.93 + 0.12 * n.fbm(u, v, 6)) * (0.78 + 0.22 * m), height: m, ink: (x + y) % 2 ? 1 : 0 }; } },
  { id: 'parquet', tile: [1.2, 1.2], rough: 0.48, bump: 1.4, size: 512, fn: (u, v, n) => {
    const x = u * 4, y = v * 4, i = Math.floor(x), j = Math.floor(y), turn = (i + j) % 2 === 1, a = turn ? frac(y) : frac(x), b = turn ? frac(x) : frac(y), k = Math.floor(b * 4);
    const m = Math.min(joint(frac(b * 4), 0.05), joint(a, 0.012)), tone = n.cell(i * 5 + k, j, 6), g = n.fbm(turn ? v : u, turn ? u : v, 6, 72, 3, k);
    return { tint: (0.9 + 0.2 * (tone - 0.5) + 0.26 * (g - 0.5)) * (0.55 + 0.45 * m), height: m * 0.7 + g * 0.15, rough: 0.85 + 0.15 * g, ink: 0.5 * n.cell(j, i * 5 + k, 8) }; } },
  { id: 'carpet', tile: [0.5, 0.5], rough: 1, bump: 1.6, size: 256, fn: (u, v, n) => { const p = n.fbm(u, v, 48, 48, 2); return { tint: 0.84 + 0.2 * p + 0.06 * n.fbm(u, v, 5), height: p }; } },
  { id: 'terrazzo', tile: [1.1, 1.1], rough: 0.3, bump: 0.2, size: 512, fn: (u, v, n) => {
    // Angular chips: the nearest of a scatter of points, kept only where it is close.
    let near = 9, next = 9, pick = 0;
    const c = 18, x = u * c, y = v * c, i = Math.floor(x), j = Math.floor(y);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const p = (i + a + c) % c, q = (j + b + c) % c, d = Math.hypot(i + a + n.cell(p, q, 1) - x, j + b + n.cell(p, q, 2) - y); if (d < near) { next = near; near = d; pick = n.cell(p, q, 3); } else if (d < next) next = d; }
    const chip = next - near > 0.12 && near < 0.2 + 0.28 * pick ? 1 : 0;
    return { tint: chip ? 0.78 + 0.3 * n.cell(Math.floor(pick * 999), 1) : 0.96 + 0.04 * n.fbm(u, v, 12), ink: chip * (pick > 0.35 ? 0.85 : 0.2) }; } },
);
const turn = [{ id: 'turn', name: 'Direction', def: 0, low: 'Across', high: 'Front to back' }];
const BOARDS: [string, string, string] = ['Boards', 'Boards', 'Boards'];
const add = (id: string, name: string, price: number, l: ReturnType<typeof look>, parts: [string, string, string], finish: string, isBoards = false) => {
  floorStyles.add({ id, name, price, look: l, parts, ...(isBoards ? { sliders: turn } : {}) }); floorShapes.add({ id, finish, boards: isBoards });
};
add('plank', 'Oak boards', 12, look('oak'), BOARDS, 'plank', true);
add('tile', 'Big tiles', 16, look('white', 'chalk'), ['Tile', 'Grout', 'Grout'], 'floortile');
add('check', 'Chequerboard', 20, look('white', 'slate'), ['Light', 'Dark', 'Dark'], 'check');
add('parquet', 'Parquet', 24, look('oak'), BOARDS, 'parquet', true);
add('carpet', 'Carpet', 14, look('sage'), ['Carpet', 'Carpet', 'Carpet'], 'carpet');
// A painted floor. Any print goes on it, the player's own as well.
floorStyles.add({ id: 'stencilled', name: 'Any-print floor', price: 22, look: look('cream', 'slate', 'slate', 'chequer'), parts: ['Ground', 'Print', 'Print'], printable: true }); floorShapes.add({ id: 'stencilled', finish: 'wallpaint', print: true });
add('terrazzo', 'Terrazzo', 26, look('cream', 'coral'), ['Ground', 'Chips', 'Chips'], 'terrazzo');

const deck = (id: string, name: string, price: number, l: ReturnType<typeof look>, finish: string) => {
  decks.add({ id, name, price, look: l, parts: BOARDS, sliders: turn }); deckShapes.add({ id, finish, boards: true });
};
deck('deck-plank', 'Oak decking', 30, look('oak', 'white', 'oak'), 'deck');
deck('deck-broad', 'Broad boards', 34, look('sand', 'pebble', 'sand'), 'deck-broad');
deck('deck-parquet', 'Deck squares', 42, look('amber', 'walnut', 'amber'), 'parquet');
