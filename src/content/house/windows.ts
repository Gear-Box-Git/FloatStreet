import { openingDrawers, type Kit } from '@/art/contracts';
import { openings, type OpeningDef } from '@/data/defs';
import { look } from '@/data/palette';

/** Eight windows. Origin is the bottom centre of the hole, +z is outdoors, and glass faces both ways. */
type Size = { w: number; h: number; wall: number };
const PAINT = { surface: 'paint', colour: 0, round: 0 } as const;
const GLASS = { surface: 'glass', colour: 1, round: 0 } as const;

/** Casing on both faces of the wall, a deep sill outside and a shelf inside. */
function casing(k: Kit, { w, h, wall }: Size, sill = true): void {
  const t = 0.085;
  for (const s of [1, -1]) {
    const z = s * (wall / 2 + 0.014), d = 0.036;
    for (const x of [-1, 1]) k.box([t, h + 0.02, d], [x * (w / 2 + t / 2 - 0.015), h / 2, z], PAINT);
    k.box([w + t * 2 + 0.03, t + 0.02, d + 0.012], [0, h + t / 2, z], PAINT);
    if (!sill) k.box([w + t * 2 - 0.03, t, d], [0, -t / 2 + 0.01, z], PAINT);
  }
  if (sill) { k.box([w + 0.26, 0.05, 0.13], [0, -0.02, wall / 2 + 0.045], PAINT); k.box([w + 0.2, 0.07, 0.03], [0, -0.075, wall / 2 + 0.012], PAINT); k.box([w + 0.24, 0.04, 0.12], [0, -0.015, -wall / 2 - 0.04], PAINT); }
}
/** Moving frame and panes. `cols` and `rows` count the panes. */
function sash(k: Kit, w: number, h: number, x: number, y: number, z: number, cols: number, rows: number, bar = 0.028, edge = 0.05): void {
  for (const s of [-1, 1]) { k.box([edge, h, 0.045], [x + s * (w / 2 - edge / 2), y + h / 2, z], PAINT); k.box([w - edge * 2, edge, 0.045], [x, y + h / 2 + s * (h / 2 - edge / 2), z], PAINT); }
  for (let i = 1; i < cols; i++) k.box([bar, h - edge * 2, 0.034], [x - w / 2 + (w * i) / cols, y + h / 2, z], PAINT);
  for (let i = 1; i < rows; i++) k.box([w - edge * 2, bar, 0.034], [x, y + (h * i) / rows, z], PAINT);
  k.box([w - edge, h - edge, 0.012], [x, y + h / 2, z], GLASS);
}
const add = (d: Omit<OpeningDef, 'kind' | 'parts' | 'look' | 'price'> & Partial<OpeningDef>, draw: (k: Kit, s: Size) => void): void => {
  openings.add({ kind: 'window', price: 20, parts: ['Frame', 'Glass', 'Frame'], look: look('white', 'ink', 'white'), ...d });
  openingDrawers.add({ id: d.id, draw });
};

add({ id: 'win-sash', name: 'Sash window', w: 1.3, h: 1.25, sill: 0.9 }, (k, s) => { casing(k, s); sash(k, s.w, s.h, 0, 0, 0.012, 2, 2); });
add({ id: 'win-small', name: 'Small window', w: 0.8, h: 0.8, sill: 1.35, price: 14 }, (k, s) => { casing(k, s); sash(k, s.w, s.h, 0, 0, 0.012, 2, 2, 0.024, 0.042); });
add({ id: 'win-shutter', name: 'Shuttered window', w: 1, h: 1.25, sill: 0.9, price: 32, parts: ['Frame', 'Glass', 'Shutters'], look: look('white', 'ink', 'harbour') }, (k, s) => {
  casing(k, s); sash(k, s.w, s.h, 0, 0, 0.012, 2, 2);
  const w = 0.36, h = s.h + 0.12, z = s.wall / 2 + 0.03, o = { surface: 'paint', colour: 2, round: 0 } as const;
  for (const side of [-1, 1]) {
    const x = side * (s.w / 2 + 0.075 + w / 2 + 0.012);
    for (const e of [-1, 1]) { k.box([0.05, h, 0.045], [x + e * (w / 2 - 0.025), s.h / 2, z], o); k.box([w - 0.1, 0.06, 0.045], [x, s.h / 2 + e * (h / 2 - 0.03), z], o); }
    k.box([w - 0.1, 0.05, 0.045], [x, s.h / 2, z], o);
    k.box([w - 0.08, h - 0.08, 0.012], [x, s.h / 2, z - 0.012], { ...o, shade: -0.18 });
    for (let i = 0; i < 14; i++) { const y = s.h / 2 - h / 2 + 0.1 + (i * (h - 0.2)) / 13; if (Math.abs(y - s.h / 2) > 0.045) k.box([w - 0.1, 0.05, 0.008], [x, y, z + 0.006], { ...o, rot: [-0.5, 0, 0] }); }
  }
});
add({ id: 'win-wide', name: 'Picture window', w: 2.2, h: 1.35, sill: 0.8, price: 45 }, (k, s) => {
  casing(k, s);
  const side = 0.52, mid = s.w - side * 2;
  sash(k, mid, s.h, 0, 0, 0.012, 1, 1);
  for (const x of [-1, 1]) sash(k, side, s.h, x * (s.w - side) / 2, 0, 0.012, 1, 3);
});
add({ id: 'win-tall', name: 'Tall window', w: 0.9, h: 1.8, sill: 0.45, price: 34 }, (k, s) => { casing(k, s); sash(k, s.w / 2, s.h, -s.w / 4, 0, 0.012, 1, 4, 0.024, 0.042); sash(k, s.w / 2, s.h, s.w / 4, 0, 0.012, 1, 4, 0.024, 0.042); });
add({ id: 'win-lattice', name: 'Cottage window', w: 1.1, h: 1.1, sill: 1, price: 30 }, (k, s) => {
  casing(k, s); sash(k, s.w, s.h, 0, 0, 0.012, 1, 1);
  const w = s.w - 0.1, h = s.h - 0.1, step = 0.25;
  // Diagonal bars, trimmed to the frame.
  for (const way of [1, -1]) for (let c = -h; c < w; c += step) {
    const x0 = Math.max(0, c), x1 = Math.min(w, c + h), len = (x1 - x0) * Math.SQRT2;
    if (len < 0.08) continue;
    const xm = (x0 + x1) / 2, ym = xm - c;
    k.box([len, 0.013, 0.026], [xm - w / 2, (way > 0 ? ym : h - ym) + 0.05, 0.012], { ...PAINT, rot: [0, 0, (way * Math.PI) / 4] });
  }
});

/** Ring or arch swept around an outline, on both faces of the wall. */
function rim(k: Kit, line: [number, number][], z: number, wide: number, deep: number): void {
  for (let i = 0; i < line.length - 1; i++) {
    const [x0, y0] = line[i], [x1, y1] = line[i + 1], a = Math.atan2(y1 - y0, x1 - x0);
    k.box([Math.hypot(x1 - x0, y1 - y0) + wide * 0.24, wide, deep], [(x0 + x1) / 2, (y0 + y1) / 2, z], { ...PAINT, rot: [0, 0, a] });
  }
}
const arc = (r: number, cx: number, cy: number, a0: number, a1: number, n: number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
add({ id: 'win-round', name: 'Porthole window', w: 0.8, h: 0.8, sill: 1.15, price: 28, flush: true }, (k, s) => {
  const r = s.w / 2 - 0.05, c = s.h / 2;
  for (const f of [1, -1]) {
    const z = f * (s.wall / 2);
    // A turned ring reads rounder than straight pieces.
    k.lathe([[r + 0.065, 0], [r + 0.065, 0.02], [r + 0.05, 0.05], [r - 0.01, 0.055], [r - 0.045, 0.03], [r - 0.045, 0]], [0, c, z], { surface: 'paint', colour: 0, rot: [f * Math.PI / 2, 0, 0], sides: 32 });
    k.cylinder(r - 0.02, r - 0.02, 0.012, [0, c, z + f * 0.012], { ...GLASS, rot: [Math.PI / 2, 0, 0], sides: 32 });
    k.box([0.028, r * 2 - 0.06, 0.02], [0, c, z + f * 0.024], PAINT); k.box([r * 2 - 0.06, 0.028, 0.02], [0, c, z + f * 0.024], PAINT);
  }
});
add({ id: 'win-arch', name: 'Arched window', w: 1.1, h: 1.55, sill: 0.75, price: 38, flush: true }, (k, s) => {
  const r = s.w / 2 - 0.03, base = s.h - r - 0.02, line: [number, number][] = [[-r, 0], ...arc(r, 0, base, Math.PI, 0, 14), [r, 0]];
  const pane = arc(r, 0, base, 0, Math.PI, 20); pane.push([-r, 0], [r, 0]);
  for (const f of [1, -1]) {
    const z = f * (s.wall / 2);
    k.extrude(pane, 0.012, [0, 0, z + f * 0.01], GLASS);
    rim(k, line, z + f * 0.018, 0.09, 0.05); rim(k, line.map(([x, y]): [number, number] => [x * 0.9, y > base ? base + (y - base) * 0.9 : y]), z + f * 0.02, 0.03, 0.035);
    k.box([0.03, base + r, 0.026], [0, (base + r) / 2, z + f * 0.02], PAINT); k.box([r * 2, 0.034, 0.026], [0, base, z + f * 0.02], PAINT); k.box([r * 2, 0.026, 0.026], [0, base / 2, z + f * 0.02], PAINT);
    for (const a of [-0.8, 0.8]) k.box([0.024, r, 0.024], [Math.sin(a) * r * 0.5, base + Math.cos(a) * r * 0.5, z + f * 0.019], { ...PAINT, rot: [0, 0, -a] });
    k.box([s.w + 0.2, 0.05, f > 0 ? 0.13 : 0.1], [0, -0.02, z + f * 0.05], PAINT);
  }
});
