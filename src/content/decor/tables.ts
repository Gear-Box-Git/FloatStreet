import type { Kit } from '@/art/contracts';
import { handle, knob, legs } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { look } from '@/data/palette';

const top = (k: Kit, w: number, d: number, h: number, t: number, round: number): void => {
  // A real corner radius, seen from above, then a softened edge.
  const r = Math.max(0.012, round * Math.min(w, d) / 2), pts: [number, number][] = [];
  for (let c = 0; c < 4; c++) for (let i = 0, n = r > 0.05 ? 5 : 2; i <= n; i++) {
    const a = ((c + i / n) * Math.PI) / 2, x = c === 0 || c === 3 ? 1 : -1, y = c < 2 ? 1 : -1;
    pts.push([x * (w / 2 - r) + Math.cos(a) * r, y * (d / 2 - r) + Math.sin(a) * r]);
  }
  k.extrude(pts, t, [0, h - t / 2, 0], { surface: 'wood', colour: 0, round: 0.007, rot: [-Math.PI / 2, 0, 0] });
};

const coffee = (s: Record<string, number>) => ({ w: 0.8 + 0.6 * val(s, 'length'), d: 0.45 + 0.3 * val(s, 'width'), h: 0.42 });
piece({
  id: 'coffee-table', name: 'Coffee table', category: 'tables', mount: 'floor', price: 45, top: 0.42,
  parts: ['Top', 'Apron', 'Legs'], look: look('oak', 'oak', 'oak'), ...sized(coffee),
  sliders: [{ id: 'length', name: 'Length', def: 0.5 }, { id: 'width', name: 'Width', def: 0.45 }, { id: 'corners', name: 'Corners', def: 0.1, low: 'Square', high: 'Round' }],
  uses: [{ id: 'tea', label: 'Put the kettle on', anim: 'drink', spot: { x: 0, z: 0.6 }, face: Math.PI, gives: { rest: 6, company: 3 }, minutes: 15 }],
}, (k) => {
  const { w, d, h } = coffee(k.look.shape), c = k.s('corners'), inset = 0.07 + c * 0.1 * d / 0.6;
  top(k, w, d, h, 0.045, c);
  k.box([w - inset * 2, 0.05, d - inset * 2], [0, h - 0.068, 0], { surface: 'wood', colour: 1, shade: -0.06 });
  legs(k, w, d, h - 0.04, inset, 0.034, 2);
});

const dining = (s: Record<string, number>) => ({ w: 1.2 + 0.8 * val(s, 'length'), d: 0.75 + 0.3 * val(s, 'width'), h: 0.74 });
piece({
  id: 'dining-table', name: 'Dining table', category: 'tables', mount: 'floor', price: 110, top: 0.74,
  parts: ['Top', 'Apron', 'Legs'], look: look('oak', 'oak', 'oak'), ...sized(dining),
  sliders: [{ id: 'length', name: 'Length', def: 0.5 }, { id: 'width', name: 'Width', def: 0.5 }, { id: 'corners', name: 'Corners', def: 0.06, low: 'Square', high: 'Round' }],
  uses: [{ id: 'lay', label: 'Lay the table', anim: 'work-hands', spot: { x: 1.1, z: 0 }, face: -Math.PI / 2, gives: { purpose: 8, company: 3 }, minutes: 15 }],
}, (k) => {
  const { w, d, h } = dining(k.look.shape), inset = 0.08 + k.s('corners') * 0.14;
  top(k, w, d, h, 0.05, k.s('corners'));
  k.box([w - inset * 2, 0.075, d - inset * 2], [0, h - 0.085, 0], { surface: 'wood', colour: 1, shade: -0.06 });
  legs(k, w, d, h - 0.045, inset, 0.036, 2);
});

const desk = (s: Record<string, number>) => ({ w: 1.15 + 0.5 * val(s, 'length'), d: 0.62, h: 0.74 });
piece({
  id: 'desk', name: 'Writing desk', category: 'tables', mount: 'floor', price: 75, top: 0.74,
  parts: ['Top and legs', 'Drawers', 'Knobs'], look: look('oak', 'oak', 'sun'), ...sized(desk),
  sliders: [{ id: 'length', name: 'Length', def: 0.5 }, { id: 'drawers', name: 'Drawers', def: 0.3, low: 'One', high: 'Three' }],
  uses: [
    // Sit at the desk. The chair is wherever the player put it, so this stands in the usual place for one.
    { id: 'type', label: 'Work at the desk', anim: 'type', spot: { x: 0, z: 0.62, y: 0.48 }, face: Math.PI, gives: { purpose: 18 }, minutes: 90 },
    { id: 'write', label: 'Write a letter', anim: 'read', spot: { x: 0, z: 0.62, y: 0.48 }, face: Math.PI, gives: { purpose: 10, company: 6 }, minutes: 45 },
  ], tags: ['desk'],
}, (k) => {
  const { w, d, h } = desk(k.look.shape), n = 1 + Math.round(k.s('drawers') * 2), wood = { surface: 'wood', colour: 0 } as const;
  top(k, w, d, h, 0.04, 0.05);
  legs(k, w, d, h - 0.035, 0.07, 0.03, 0);
  k.box([w - 0.16, 0.09, 0.02], [0, h - 0.085, -d / 2 + 0.07], wood);
  for (const s of [-1, 1]) k.box([0.02, 0.09, d - 0.16], [s * (w / 2 - 0.07), h - 0.085, 0], wood);
  const dh = 0.115, dw = 0.36, x = w / 2 - 0.09 - dw / 2, body = n * dh + 0.02;
  k.box([dw, body, d - 0.12], [x, h - 0.04 - body / 2, 0], { ...wood, shade: -0.08 });
  for (let i = 0; i < n; i++) { const y = h - 0.05 - dh * (i + 0.5); k.box([dw - 0.02, dh - 0.012, 0.018], [x, y, d / 2 - 0.058], { surface: 'wood', colour: 1, round: 0.005 }); knob(k, x, y, d / 2 - 0.049, 2, 0.013); }
});

piece({
  id: 'side-table', name: 'Side table', category: 'tables', mount: 'floor', price: 24, top: 0.55,
  parts: ['Top', 'Stem', 'Foot'], look: look('oak', 'walnut', 'walnut'), ...sized((s) => { const r = 0.36 + 0.2 * val(s, 'width'); return { w: r, d: r, h: 0.55 }; }),
  sliders: [{ id: 'width', name: 'Width', def: 0.4 }, { id: 'stem', name: 'Stem', def: 0.4, low: 'Slender', high: 'Turned' }],
}, (k) => {
  const r = 0.18 + 0.1 * k.s('width'), b = 0.018 + 0.03 * k.s('stem');
  k.cylinder(r, r, 0.03, [0, 0.535, 0], { surface: 'wood', colour: 0, sides: 28, round: 0.009 });
  k.lathe([[r * 0.72, 0], [r * 0.72, 0.014], [r * 0.5, 0.03], [0.03, 0.055], [0.018, 0.12], [b, 0.22], [0.018, 0.33], [0.016, 0.46], [0.05, 0.52]], [0, 0, 0], { surface: 'wood', colour: 1, sides: 16 });
  k.cylinder(r * 0.73, r * 0.76, 0.012, [0, 0.006, 0], { surface: 'wood', colour: 2, sides: 20 });
});

piece({
  id: 'nightstand', name: 'Bedside cabinet', category: 'tables', mount: 'floor', price: 32, top: 0.52,
  parts: ['Cabinet', 'Drawers', 'Handles'], look: look('oak', 'oak', 'walnut'), ...sized((s) => ({ w: 0.38 + 0.2 * val(s, 'width'), d: 0.42, h: 0.52 })),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'legs', name: 'Lift', def: 0.1, low: 'On the floor', high: 'On legs' }],
  uses: [{ id: 'read', label: 'Find the good book', anim: 'read', spot: { x: 0, z: 0.52 }, face: Math.PI, gives: { purpose: 7, rest: 4 }, minutes: 25 }],
}, (k) => {
  const w = 0.38 + 0.2 * k.s('width'), up = 0.02 + 0.16 * k.s('legs'), h = 0.5 - up, dh = (h - 0.02) / 2;
  if (up > 0.04) legs(k, w, 0.4, up, 0.05, 0.018, 0); else k.box([w - 0.05, up, 0.36], [0, up / 2, -0.01], { surface: 'wood', colour: 0, shade: -0.4 });
  k.box([w - 0.02, h, 0.39], [0, up + h / 2, -0.01], { surface: 'wood', colour: 0, shade: -0.05 });
  k.box([w, 0.024, 0.42], [0, 0.508, 0], { surface: 'wood', colour: 0, round: 0.008 });
  for (let i = 0; i < 2; i++) { const y = up + 0.012 + dh * (i + 0.5); k.box([w - 0.05, dh - 0.014, 0.016], [0, y, 0.189], { surface: 'wood', colour: 1, round: 0.005 }); handle(k, 0, y + dh * 0.18, 0.194, 0.1, 2); }
});

const stand = (s: Record<string, number>) => ({ w: 1.1 + 0.7 * val(s, 'width'), d: 0.42, h: 0.5 });
piece({
  id: 'tv-stand', name: 'Low cabinet', category: 'tables', mount: 'floor', price: 60, top: 0.5,
  parts: ['Cabinet', 'Doors', 'Feet'], look: look('oak', 'oak', 'bark'), ...sized(stand),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'open', name: 'Open shelf', def: 0, low: 'All doors', high: 'Wide shelf' }],
}, (k) => {
  const { w, d, h } = stand(k.look.shape), gap = k.s('open') * 0.5 * (w - 0.2), wood = { surface: 'wood', colour: 0 } as const, up = 0.05;
  k.box([w - 0.08, up, d - 0.08], [0, up / 2, 0], { surface: 'wood', colour: 2 });
  k.box([w, 0.035, d], [0, h - 0.0175, 0], { ...wood, round: 0.01 }).box([w, 0.03, d - 0.02], [0, up + 0.015, -0.01], wood);
  k.box([w - 0.02, h - up - 0.03, 0.02], [0, (h + up) / 2, -d / 2 + 0.02], { ...wood, shade: -0.15 });
  for (const s of [-1, 1]) {
    k.box([0.03, h - up - 0.04, d - 0.02], [s * (w / 2 - 0.015), (h + up) / 2, -0.01], wood);
    const dw = (w - gap) / 2 - 0.03, x = s * (gap / 2 + dw / 2 + 0.005);
    k.box([dw, h - up - 0.075, 0.02], [x, (h + up) / 2 - 0.002, d / 2 - 0.016], { surface: 'wood', colour: 1, round: 0.005 });
    if (gap > 0.08) k.box([0.022, h - up - 0.05, d - 0.05], [s * gap / 2, (h + up) / 2, -0.01], wood);
    k.box([0.012, 0.09, 0.012], [x - s * (dw / 2 - 0.035), (h + up) / 2 + 0.05, d / 2 - 0.002], { surface: 'wood', colour: 2, round: 0.003 });
  }
  if (gap > 0.08) k.box([gap, 0.018, d - 0.06], [0, 0.27, -0.01], wood);
});
