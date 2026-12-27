/** Rubber stamps for the print table, cut for a harbour. Outlines sit in a box from -1 to 1, y downwards. */
type P = [number, number];
export interface Stamp { id: string; name: string; outlines: P[][] }
const TAU = Math.PI * 2;
/** Points along a shape given by angle. */
const round = (n: number, f: (a: number, i: number) => P): P[] => Array.from({ length: n }, (_, i) => f((i / n) * TAU, i));
const oval = (x: number, y: number, rx: number, ry = rx, turn = 0, n = 26): P[] => round(n, (a) => { const u = Math.cos(a) * rx, v = Math.sin(a) * ry; return [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)]; });
/** Straight and curved outline from a short list: [x, y] is a corner, [cx, cy, x, y] a curve to x, y. */
const cut = (...steps: number[][]): P[] => {
  const out: P[] = [];
  for (const s of steps) {
    if (s.length === 2) { out.push([s[0], s[1]]); continue; }
    const [x0, y0] = out.at(-1)!;
    for (let i = 1; i <= 8; i++) { const t = i / 8, u = 1 - t; out.push([u * u * x0 + 2 * u * t * s[0] + t * t * s[2], u * u * y0 + 2 * u * t * s[1] + t * t * s[3]]); }
  }
  return out;
};

export const STAMPS: Stamp[] = [
  { id: 'dot', name: 'Dot', outlines: [oval(0, 0, 0.8)] },
  { id: 'ring', name: 'Ring', outlines: [oval(0, 0, 0.88), oval(0, 0, 0.55)] },
  { id: 'square', name: 'Tile', outlines: [[[-0.78, -0.78], [0.78, -0.78], [0.78, 0.78], [-0.78, 0.78]]] },
  { id: 'triangle', name: 'Pennant', outlines: [[[-0.85, -0.75], [0.85, -0.75], [0, 0.9]]] },
  { id: 'flower', name: 'Flower', outlines: [round(80, (a) => { const r = 0.62 + 0.34 * Math.cos(a * 5); return [Math.sin(a) * r, -Math.cos(a) * r]; }), oval(0, 0, 0.2)] },
  { id: 'daisy', name: 'Daisy', outlines: [...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU; return oval(Math.sin(a) * 0.65, -Math.cos(a) * 0.65, 0.17, 0.31, a, 16); }), oval(0, 0, 0.25)] },
  { id: 'leaf', name: 'Leaf', outlines: [cut([0, -0.95], [0.85, -0.15, 0.05, 0.72], [0.05, 0.95], [-0.05, 0.95], [-0.05, 0.72], [-0.85, -0.15, 0, -0.95]), [[-0.035, 0.5], [0, -0.5], [0.035, 0.5]]] },
  { id: 'star', name: 'Star', outlines: [round(10, (a, i) => { const r = i % 2 ? 0.42 : 0.95; return [Math.sin(a) * r, -Math.cos(a) * r]; })] },
  { id: 'heart', name: 'Heart', outlines: [cut([0, 0.88], [-0.95, 0.2, -0.9, -0.3], [-0.8, -0.8, -0.4, -0.78], [-0.1, -0.76, 0, -0.42], [0.1, -0.76, 0.4, -0.78], [0.8, -0.8, 0.9, -0.3], [0.95, 0.2, 0, 0.88])] },
  { id: 'drop', name: 'Raindrop', outlines: [cut([0, -0.95], [0.62, -0.05, 0.6, 0.35], [0.55, 0.92, 0, 0.92], [-0.55, 0.92, -0.6, 0.35], [-0.62, -0.05, 0, -0.95])] },
  { id: 'fish', name: 'Fish', outlines: [cut([0.95, 0], [0.45, -0.62, -0.42, -0.12], [-0.92, -0.5], [-0.72, 0, -0.92, 0.5], [-0.42, 0.12], [0.45, 0.62, 0.95, 0]), oval(0.52, -0.09, 0.07, 0.07, 0, 12)] },
  { id: 'gull', name: 'Gull', outlines: [cut([0, 0.22], [-0.3, -0.42, -0.95, -0.3], [-0.45, -0.18, -0.12, 0.38], [0, 0.5, 0.12, 0.38], [0.45, -0.18, 0.95, -0.3], [0.3, -0.42, 0, 0.22])] },
  { id: 'boat', name: 'Boat', outlines: [cut([-0.92, 0.32], [0.92, 0.32], [0.75, 0.8, 0.5, 0.8], [-0.5, 0.8], [-0.75, 0.8, -0.92, 0.32]), cut([0.05, -0.92], [0.7, -0.3, 0.72, 0.2], [0.05, 0.2]), cut([-0.07, -0.65], [-0.5, -0.2, -0.6, 0.2], [-0.07, 0.2])] },
  { id: 'anchor', name: 'Anchor', outlines: [oval(0, -0.72, 0.22), oval(0, -0.72, 0.1), cut([-0.09, -0.5], [0.09, -0.5], [0.09, -0.36], [0.42, -0.36], [0.42, -0.19], [0.09, -0.19], [0.09, 0.66], [0.52, 0.6, 0.62, 0.24], [0.46, 0.3], [0.7, -0.08], [0.94, 0.3], [0.8, 0.26], [0.68, 0.88, 0, 0.92], [-0.68, 0.88, -0.8, 0.26], [-0.94, 0.3], [-0.7, -0.08], [-0.46, 0.3], [-0.62, 0.24], [-0.52, 0.6, -0.09, 0.66], [-0.09, -0.19], [-0.42, -0.19], [-0.42, -0.36], [-0.09, -0.36])] },
  { id: 'shell', name: 'Shell', outlines: [cut([-0.2, 0.85], [-0.24, 0.62], [-0.9, 0.2, -0.88, -0.2], [-0.74, -0.42, -0.6, -0.42], [-0.52, -0.72, -0.3, -0.66], [-0.16, -0.94, 0, -0.8], [0.16, -0.94, 0.3, -0.66], [0.52, -0.72, 0.6, -0.42], [0.74, -0.42, 0.88, -0.2], [0.9, 0.2, 0.24, 0.62], [0.2, 0.85]), [[-0.03, 0.5], [0, -0.55], [0.03, 0.5]], [[-0.14, 0.48], [-0.42, -0.32], [-0.09, 0.48]], [[0.14, 0.48], [0.42, -0.32], [0.09, 0.48]]] },
  { id: 'wave', name: 'Wave', outlines: [cut([-0.98, 0.3], [-0.55, 0.28, -0.42, -0.1], [-0.2, -0.62, 0.3, -0.5], [0.72, -0.36, 0.6, 0.02], [0.45, 0.24, 0.24, 0.06], [0.36, -0.18, 0.12, -0.16], [-0.12, -0.1, -0.02, 0.18], [0.2, 0.5, 0.98, 0.3], [0.98, 0.58], [0, 0.72, -0.98, 0.58])] },
];
export const stampPath = (s: Stamp): string => s.outlines.map((o) => `M${o.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L')}Z`).join('');
