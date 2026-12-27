import { piece, sized, val } from '@/art/piece';
import { look } from '@/data/palette';

const count = (s: Record<string, number>) => 5 + Math.round(val(s, 'stack') * 9);
/** The book barge arrives full of these. Nobody has ever stacked books straight, so this does not either. */
piece({
  id: 'book-pile', name: 'Pile of books', category: 'clutter', mount: 'floor', price: 12,
  parts: ['Covers', 'Other covers', 'Pages'], look: look('brick', 'tide', 'cream'), ...sized((s) => ({ w: 0.4, d: 0.36, h: 0.02 + 0.042 * count(s) })),
  sliders: [{ id: 'stack', name: 'Pile', def: 0.45, low: 'A few', high: 'Wobbling' }], tags: ['books'],
}, (k) => {
  const n = count(k.look.shape);
  for (let i = 0; i < n; i++) {
    const turn = Math.sin(i * 2.4) * 0.42, w = 0.29 - (i % 3) * 0.022, d = 0.21 - (i % 2) * 0.02, y = i * 0.042, x = Math.sin(i * 1.7) * 0.022, z = Math.cos(i * 2.1) * 0.018;
    const o = { surface: 'paper', rot: [0, turn, 0] as [number, number, number] } as const, c = i % 3 === 1 ? 1 : 0, dim = i % 4 === 2 ? -0.08 : 0;
    k.box([w, 0.005, d], [x, y + 0.0025, z], { ...o, colour: c, round: 0, shade: dim }).box([w - 0.014, 0.03, d - 0.014], [x, y + 0.02, z], { ...o, colour: 2, round: 0 }).box([w, 0.005, d], [x, y + 0.0375, z], { ...o, colour: c, round: 0, shade: dim });
    k.box([0.006, 0.04, d], [x - Math.cos(turn) * w / 2, y + 0.02, z + Math.sin(turn) * w / 2], { ...o, colour: c, round: 0, shade: dim });
  }
});
