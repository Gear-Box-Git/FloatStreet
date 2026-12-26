import { piece, sized, val } from '@/art/piece';
import { look } from '@/data/palette';

piece({
  id: 'book-mug', name: 'Book and mug', category: 'clutter', mount: 'surface', price: 6,
  parts: ['Book', 'Mug', 'Pages'], look: look('coral', 'white', 'cream'), ...sized((s) => ({ w: 0.36, d: 0.25, h: 0.07 + 0.05 * val(s, 'stack') })),
  sliders: [{ id: 'stack', name: 'Pile', def: 0.1, low: 'One book', high: 'Three' }], tags: ['books', 'tea'],
}, (k) => {
  const n = 1 + Math.round(k.s('stack') * 2);
  for (let i = 0; i < n; i++) {
    const y = i * 0.026, rot: [number, number, number] = [0, 0.12 - i * 0.3, 0], c = i === 1 ? 'tide' : 0, o = { surface: 'paper', rot } as const;
    k.box([0.23, 0.004, 0.17], [-0.05, y + 0.002, 0], { ...o, colour: c, round: 0 }).box([0.22, 0.016, 0.16], [-0.05, y + 0.012, 0], { ...o, colour: 2, round: 0 }).box([0.23, 0.005, 0.17], [-0.05, y + 0.0225, 0], { ...o, colour: c, round: 0 });
  }
  const mx = 0.115, mz = 0.05, m = { surface: 'ceramic', colour: 1 } as const;
  k.lathe([[0, 0], [0.03, 0], [0.036, 0.008], [0.037, 0.075], [0.034, 0.075], [0.032, 0.062]], [mx, 0, mz], { ...m, sides: 16 });
  k.cylinder(0.033, 0.033, 0.002, [mx, 0.063, mz], { surface: 'ceramic', colour: '#7a4a28', round: 0, sides: 12 });
  k.tube([[mx + 0.034, 0.06, mz], [mx + 0.06, 0.054, mz], [mx + 0.058, 0.026, mz], [mx + 0.034, 0.018, mz]], 0.0055, { ...m, sides: 5 });
});

const tele = (s: Record<string, number>) => { const w = 0.8 + 0.6 * val(s, 'size'); return { w, d: 0.24, h: 0.09 + w * 0.57 }; };
piece({
  id: 'tv', name: 'Telly', category: 'fun', mount: 'surface', price: 95,
  parts: ['Case', 'Screen', 'Stand'], look: look('soot', 'soot', 'ink'), ...sized(tele),
  sliders: [{ id: 'size', name: 'Size', def: 0.5, low: 'Portable', high: 'Cinema' }],
  uses: [{ id: 'watch', label: 'See what’s on', anim: 'idle', spot: { x: 0, z: 1.1 }, face: Math.PI, gives: { rest: 9 }, minutes: 45 }], tags: ['watch'],
}, (k) => {
  const { w, h } = tele(k.look.shape), sh = h - 0.075;
  k.box([w * 0.34, 0.016, 0.2], [0, 0.008, 0], { surface: 'plastic', colour: 2, round: 0.006 });
  k.box([w * 0.16, 0.1, 0.035], [0, 0.06, -0.025], { surface: 'plastic', colour: 2, round: 0.006 });
  k.box([w, sh, 0.036], [0, 0.075 + sh / 2, 0], { surface: 'plastic', colour: 0, round: 0.012 });
  k.box([w - 0.03, sh - 0.035, 0.004], [0, 0.079 + sh / 2, 0.017], { surface: 'screen', colour: 1, round: 0 });
  k.box([w * 0.55, sh * 0.45, 0.03], [0, 0.075 + sh * 0.42, -0.026], { surface: 'plastic', colour: 0, shade: 0.03 });
  k.box([0.02, 0.004, 0.003], [w * 0.44, 0.084, 0.019], { surface: 'glow', colour: 'red', round: 0 });
});

const lap = (s: Record<string, number>) => { const w = 0.3 + 0.12 * val(s, 'size'); return { w, d: 0.34, h: w * 0.66 }; };
piece({
  id: 'laptop', name: 'Laptop', category: 'clutter', mount: 'surface', price: 48,
  parts: ['Lid', 'Keys', 'Screen'], look: look('slate', 'ink', 'teal'), ...sized(lap),
  sliders: [{ id: 'size', name: 'Size', def: 0.5 }],
  uses: [{ id: 'type', label: 'Write to someone', anim: 'type', spot: { x: 0, z: 0.62, y: 0.48 }, face: Math.PI, gives: { purpose: 9, company: 9 }, minutes: 45 }], tags: ['desk'],
}, (k) => {
  const { w } = lap(k.look.shape), d = w * 0.66, a = -0.24, H = w * 0.65;
  k.box([w, 0.014, d], [0, 0.008, 0.03], { surface: 'metal', colour: 0, round: 0.005 });
  k.box([w - 0.05, 0.003, d * 0.48], [0, 0.0158, 0.005], { surface: 'plastic', colour: 1, round: 0 });
  for (let r = 1; r < 4; r++) k.box([w - 0.05, 0.002, 0.002], [0, 0.0176, 0.005 - d * 0.24 + (d * 0.48 * r) / 4], { surface: 'metal', colour: 0, round: 0 });
  k.box([w * 0.3, 0.002, d * 0.24], [0, 0.0155, 0.03 + d * 0.31], { surface: 'metal', colour: 0, shade: -0.15, round: 0 });
  const y = 0.012 + (H / 2) * Math.cos(a), z = 0.03 - d / 2 + (H / 2) * Math.sin(a);
  k.box([w, H, 0.009], [0, y, z], { surface: 'metal', colour: 0, rot: [a, 0, 0], round: 0.004 });
  k.box([w - 0.02, H - 0.024, 0.002], [0, y + 0.001, z + 0.0052], { surface: 'screen', colour: 2, rot: [a, 0, 0], round: 0 });
  for (const [i, l] of [0.5, 0.68, 0.36].entries()) k.box([w * l, 0.008, 0.0015], [-(w - 0.06) / 2 + (w * l) / 2, y + H * (0.26 - i * 0.12), z + 0.0068 + H * (0.26 - i * 0.12) * Math.tan(a)], { surface: 'glow', colour: 'mint', rot: [a, 0, 0], round: 0 });
});
