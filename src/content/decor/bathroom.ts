import { Matrix4, SphereGeometry } from 'three';
import { handle, tap } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { rng } from '@/core/util';
import { look } from '@/data/palette';

const RIM = 0.6;
const bath = (s: Record<string, number>) => ({ w: 1.45 + 0.5 * val(s, 'length'), d: 0.76, h: 0.74 });
piece({
  id: 'bath', name: 'Bath', category: 'bathroom', mount: 'floor', price: 160,
  parts: ['Tub', 'Water', 'Taps'], look: look('white', '#bfe0de', 'sun'), ...sized(bath),
  sliders: [{ id: 'length', name: 'Length', def: 0.5 }, { id: 'bubbles', name: 'Bubbles', def: 0.6, low: 'Plain', high: 'Far too many' }],
  uses: [{ id: 'soak', label: 'Have a long soak', anim: 'sit-relax', spot: { x: -0.42, z: 0, y: 0.2 }, face: Math.PI / 2, gives: { rest: 26 }, minutes: 60, fromChair: false }], tags: ['water'],
}, (k) => {
  const { w, d } = bath(k.look.shape), h = RIM, rim = 0.075, white = { surface: 'ceramic', colour: 0 } as const, y = h - 0.05, rand = rng(7);
  k.box([w - 0.02, h - 0.03, d - 0.02], [0, (h - 0.06) / 2 + 0.005, 0], { ...white, round: 0.03 });
  for (const s of [-1, 1]) k.box([w, 0.07, rim], [0, h - 0.035, s * (d - rim) / 2], { ...white, round: 0.026 }).box([rim + 0.02, 0.07, d], [s * (w - rim - 0.02) / 2, h - 0.035, 0], { ...white, round: 0.026 });
  k.box([w - rim * 2, 0.012, d - rim * 2 + 0.02], [0, y + 0.005, 0], { surface: 'ceramic', colour: 1, round: 0 });
  // Half bubbles: the wet half never shows.
  const n = Math.round(62 * k.s('bubbles')), spread = w * (0.22 + 0.33 * k.s('bubbles'));
  for (let i = 0; i < n; i++) {
    const r = 0.026 + rand() * 0.034, x = -w / 2 + rim + 0.07 + rand() * spread, z = (rand() * 2 - 1) * (d / 2 - rim - 0.06);
    k.geometry(new SphereGeometry(r, 7, 3, 0, Math.PI * 2, 0, Math.PI * 0.55), { surface: 'paper', colour: '#fbfdfd', matrix: new Matrix4().makeTranslation(x, y + 0.008 + rand() * 0.012, z) });
  }
  tap(k, [w / 2 - 0.045, h, 0], 0.14, 0, 2);
  k.tube([[w / 2 - 0.045, h + 0.12, 0], [w / 2 - 0.1, h + 0.13, 0], [w / 2 - 0.15, h + 0.08, 0]], 0.012, { surface: 'chrome', colour: 2 });
  for (const s of [-1, 1]) k.cylinder(0.014, 0.02, 0.05, [w / 2 - 0.045, h + 0.025, s * 0.1], { surface: 'chrome', colour: 2 }).box([0.05, 0.01, 0.014], [w / 2 - 0.045, h + 0.055, s * 0.1], { surface: 'chrome', colour: 2 });
  k.anchor('steam', [-w * 0.2, h + 0.05, 0]);
});

const basin = (s: Record<string, number>) => ({ w: 0.6 + 0.5 * val(s, 'width'), d: 0.5, h: 1.04 });
piece({
  id: 'basin-cabinet', name: 'Basin and cabinet', category: 'bathroom', mount: 'floor', price: 70, top: 0.86,
  parts: ['Cabinet', 'Basin', 'Tap'], look: look('tide', 'white', 'sun'), ...sized(basin),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'bowl', name: 'Bowl', def: 0.5, low: 'Small', high: 'Wide' }],
  uses: [{ id: 'freshen', label: 'Freshen up', anim: 'wash', spot: { x: 0, z: 0.54 }, face: Math.PI, gives: { rest: 9 }, minutes: 10 }], tags: ['water'],
}, (k) => {
  const { w, d } = basin(k.look.shape), h = 0.86, c = { surface: 'paint', colour: 0 } as const, z = d / 2 - 0.03, r = Math.min(0.12 + 0.05 * k.s('bowl'), w / 2 - 0.08), sx = 1.32, bz = 0.03;
  k.box([w - 0.06, 0.08, d - 0.1], [0, 0.04, -0.02], { ...c, shade: -0.45, round: 0 });
  k.box([w - 0.02, h - 0.13, d - 0.05], [0, 0.08 + (h - 0.13) / 2, -0.02], { ...c, shade: -0.1, round: 0.004 });
  const dw = (w - 0.02) / 2;
  for (const s of [-1, 1]) { k.box([dw - 0.006, h - 0.15, 0.02], [s * dw / 2, 0.09 + (h - 0.15) / 2, z], { ...c, round: 0.004 }); handle(k, s * 0.05, h - 0.2, z + 0.01, 0.12, 2, true); }
  k.box([w, 0.05, d], [0, h - 0.025, 0], { surface: 'ceramic', colour: 1, round: 0.016 });
  const oval = new Matrix4().makeTranslation(0, 0, bz).multiply(new Matrix4().makeScale(sx, 1, 1));
  k.lathe([[r + 0.018, 0], [r + 0.014, 0.016], [r, 0.018], [r - 0.02, 0.004], [0, 0.002]], [0, h, 0], { surface: 'ceramic', colour: 1, matrix: oval, sides: 22 });
  k.cylinder(r - 0.03, r - 0.03, 0.002, [0, h + 0.005, 0], { surface: 'ceramic', colour: 1, shade: -0.16, matrix: oval, round: 0, sides: 20 });
  tap(k, [0, h, -d / 2 + 0.055], 0.17, 0.14, 2);
});

piece({
  id: 'toilet', name: 'Loo', category: 'bathroom', mount: 'floor', price: 60,
  parts: ['Loo', 'Seat', 'Flush'], look: look('white', 'white', 'sun'), ...sized((s) => ({ w: 0.42, d: 0.66, h: 0.74 + 0.16 * val(s, 'cistern') })),
  sliders: [{ id: 'cistern', name: 'Cistern', def: 0.4, low: 'Low', high: 'Tall' }],
  uses: [{ id: 'loo', label: 'Use the loo', anim: 'sit', spot: { x: 0, z: 0.08, y: 0.42 }, face: 0, gives: { rest: 8 }, minutes: 6, fromChair: false }],
}, (k) => {
  const h = 0.74 + 0.16 * k.s('cistern'), w = { surface: 'ceramic', colour: 0 } as const, oval = (z: number, sz = 1.28) => new Matrix4().makeTranslation(0, 0, z).multiply(new Matrix4().makeScale(1, 1, sz));
  k.lathe([[0, 0], [0.12, 0], [0.122, 0.02], [0.108, 0.1], [0.112, 0.2], [0.165, 0.32], [0.182, 0.37], [0.18, 0.392], [0, 0.392]], [0, 0, 0], { ...w, matrix: oval(0.085), sides: 22 });
  k.lathe([[0.186, 0], [0.189, 0.012], [0.183, 0.026], [0.12, 0.034], [0, 0.036]], [0, 0.392, 0], { surface: 'plastic', colour: 1, matrix: oval(0.09, 1.26), sides: 22 });
  k.box([0.2, 0.36, 0.2], [0, 0.2, -0.2], { ...w, round: 0.03 });
  k.box([0.4, h - 0.4, 0.165], [0, 0.375 + (h - 0.4) / 2, -0.2425], { ...w, round: 0.026 });
  k.box([0.42, 0.032, 0.185], [0, h - 0.016, -0.2375], { ...w, round: 0.012 });
  k.cylinder(0.022, 0.022, 0.01, [0, h + 0.001, -0.2375], { surface: 'chrome', colour: 2, round: 0.003 });
});
