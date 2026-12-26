import { Matrix4 } from 'three';
import { piece, sized, val } from '@/art/piece';
import { drape } from '@/art/shapes';
import { look } from '@/data/palette';

const rug = (s: Record<string, number>) => ({ w: 1.05 + 3 * val(s, 'width'), d: 0.62 + 2.4 * val(s, 'depth'), h: 0.014 });
piece({
  id: 'rug-plain', name: 'Woven rug', category: 'rugs', mount: 'rug', price: 40,
  parts: ['Rug', 'Pattern', 'Border'], look: look('chalk', 'pebble', 'cream'), printable: true, printSlot: 1, ...sized(rug),
  sliders: [{ id: 'width', name: 'Width', def: 0.62 }, { id: 'depth', name: 'Depth', def: 0.62 }, { id: 'border', name: 'Border', def: 0, low: 'None', high: 'Wide' }], tags: ['soft'],
}, (k) => {
  const { w, d, h } = rug(k.look.shape), b = k.s('border') * 0.24, f = { surface: 'fabric', round: 0.005 } as const;
  k.box([w - b * 2, h, d - b * 2], [0, h / 2, 0], { ...f, colour: 0, print: true });
  if (b < 0.015) return;
  for (const s of [-1, 1]) k.box([w, h, b], [0, h / 2, s * (d - b) / 2], { ...f, colour: 2 }).box([b, h, d - b * 2], [s * (w - b) / 2, h / 2, 0], { ...f, colour: 2 });
});

const tiles = (s: Record<string, number>) => { const q = 0.2 + 0.16 * val(s, 'squares'), nx = 4 + 2 * Math.round(val(s, 'width') * 4), nz = 3 + 2 * Math.round(val(s, 'depth') * 2.4); return { w: q * nx, d: q * nz, h: 0.014, q, nx, nz }; };
const checkSize = (s: Record<string, number>) => { const { w, d, h } = tiles(s); return { w, d, h }; };
piece({
  id: 'rug-check', name: 'Checked rug', category: 'rugs', mount: 'rug', price: 46,
  parts: ['Light squares', 'Dark squares', 'Edge'], look: look('white', 'marigold', 'marigold'), ...sized(checkSize),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'depth', name: 'Depth', def: 0.5 }, { id: 'squares', name: 'Squares', def: 0.5, low: 'Small', high: 'Big' }], tags: ['soft', 'outdoor'],
}, (k) => {
  const { w, d, h, q, nx, nz } = tiles(k.look.shape), f = { surface: 'fabric', round: 0 } as const, e = 0.012;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) k.box([q, h, q], [(i - (nx - 1) / 2) * q, h / 2 - 0.0005, (j - (nz - 1) / 2) * q], { ...f, colour: (i + j) % 2 ? 1 : 0 });
  for (const s of [-1, 1]) k.box([w, h, e], [0, h / 2, s * (d - e) / 2], { ...f, colour: 2 }).box([e, h, d - e * 2], [s * (w - e) / 2, h / 2, 0], { ...f, colour: 2 });
});

const curtain = (s: Record<string, number>) => ({ w: 1.75 + 0.7 * val(s, 'width'), d: 0.16, h: 2.34 });
/** Fits a sash window: the rod sits above the frame and the cloth stops wherever the player likes. */
piece({
  id: 'curtains', name: 'Curtains', category: 'walls', mount: 'wall', price: 26,
  parts: ['Cloth', 'Pattern', 'Rod'], look: look('coral', 'coral', 'ink'), printable: true, printSlot: 1, ...sized(curtain),
  sliders: [{ id: 'width', name: 'Rod', def: 0.3, low: 'Short', high: 'Long' }, { id: 'length', name: 'Length', def: 0.4, low: 'To the sill', high: 'To the floor' }, { id: 'open', name: 'Open', def: 0.85, low: 'Drawn', high: 'Tied back' }], tags: ['soft'],
}, (k) => {
  const { w } = curtain(k.look.shape), y = 2.31, len = 1.38 + 0.88 * k.s('length'), half = w / 2 - 0.09, cw = half * (1 - 0.68 * k.s('open')), z = 0.075;
  k.cylinder(0.011, 0.011, w - 0.03, [0, y, z], { surface: 'metal', colour: 2, rot: [0, 0, Math.PI / 2], sides: 8 });
  for (const s of [-1, 1]) {
    k.sphere(0.02, [s * (w / 2 - 0.02), y, z], { surface: 'metal', colour: 2 });
    k.box([0.014, 0.014, z], [s * (w / 2 - 0.06), y, z / 2], { surface: 'metal', colour: 2, round: 0 });
    // Fewer, deeper pleats when drawn back, as cloth does.
    const folds = Math.max(4, Math.round(cw / 0.085));
    k.geometry(drape(cw, len, folds, 0.05), { surface: 'fabric', colour: 0, print: true, matrix: new Matrix4().makeTranslation(s * (half - cw / 2), y + 0.022, z - 0.028) });
    k.geometry(drape(cw - 0.004, len, folds, 0.05).rotateY(Math.PI), { surface: 'fabric', colour: 0, shade: -0.2, matrix: new Matrix4().makeTranslation(s * (half - cw / 2), y + 0.022, z + 0.012) });
  }
});
