import type { Kit } from '@/art/contracts';

import { piece, sized, val } from '@/art/piece';
import type { Use } from '@/data/defs';
import { look } from '@/data/palette';

const seat = (id: string, x: number, z: number, y: number, extra: Partial<Use> = {}): Use =>
  ({ id, label: 'Sit down', anim: 'sit-relax', spot: { x, z, y }, face: 0, gives: { rest: 14 }, minutes: 60, fromChair: false, ...extra });

/** Body shared by the sofa and the armchair, so they look like one set. */
function upholstered(k: Kit, w: number, d: number, back: number, arm: number, seats: number): void {
  const f = { surface: 'fabric', colour: 0, print: true } as const, inside = w - arm * 2, front = d / 2;
  k.box([w - 0.08, 0.22, d - 0.08], [0, 0.24, 0], { ...f, round: 0.05 });
  k.cushion([w - 0.06, back - 0.16, 0.27], [0, 0.16 + (back - 0.16) / 2, -front + 0.145], 0.12, { ...f, round: 0.105 });
  for (const s of [-1, 1]) k.cushion([arm, 0.45, d - 0.04], [s * (w - arm) / 2, 0.375, 0.02], 0.2, { ...f, round: 0.095 });
  const one = inside / seats;
  for (let i = 0; i < seats; i++) k.cushion([one - 0.008, 0.165, d - 0.29], [(i - (seats - 1) / 2) * one, 0.425, 0.125], 0.6, { ...f, round: 0.055, shade: 0.05 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.cylinder(0.034, 0.024, 0.15, [x * (w / 2 - 0.16), 0.075, z * (d / 2 - 0.14)], { surface: 'wood', colour: 2, sides: 10 });
}

const sofaBack = (s: Record<string, number>) => 0.73 + 0.2 * val(s, 'back');
// With a low back the scatter cushions are the tallest thing.
const sofaSize = (s: Record<string, number>) => ({ w: 1.9 + 0.6 * val(s, 'width'), d: 0.95, h: Math.max(sofaBack(s), 0.84) });
piece({
  id: 'sofa-three', name: 'Three-seat sofa', category: 'seating', mount: 'floor', price: 140,
  parts: ['Fabric', 'Cushions', 'Legs'], look: look('mist', 'sun', 'bark'), printable: true, printSlot: 1, ...sized(sofaSize),
  sliders: [{ id: 'width', name: 'Width', def: 0.5, low: 'Snug', high: 'Long' }, { id: 'back', name: 'Back height', def: 0.5 }, { id: 'arms', name: 'Arms', def: 0.5, low: 'Slim', high: 'Chunky' }],
  uses: [-0.52, 0, 0.52].map((x, i) => seat(`seat${i}`, x, 0.12, 0.5)), tags: ['sofa', 'soft'],
}, (k) => {
  const { w, d } = sofaSize(k.look.shape), h = sofaBack(k.look.shape), arm = 0.18 + 0.12 * k.s('arms'), x = w / 2 - arm - 0.2, hc = 0.33 + 0.08 * k.s('back'), cy = 0.5 + hc / 2;
  upholstered(k, w, d, h, arm, 2);
  k.cushion([0.38, hc, 0.15], [-x, cy, -0.1], 0.75, { surface: 'fabric', colour: 'white', rot: [-0.28, 0.22, 0.07], round: 0.05 });
  k.cushion([0.38, hc, 0.15], [x, cy, -0.1], 0.75, { surface: 'fabric', colour: 1, rot: [-0.28, -0.22, -0.05], round: 0.05 });
});

const armSize = (s: Record<string, number>) => ({ w: 0.86 + 0.24 * val(s, 'width'), d: 0.92, h: 0.72 + 0.22 * val(s, 'back') });
piece({
  id: 'armchair', name: 'Armchair', category: 'seating', mount: 'floor', price: 85,
  parts: ['Fabric', 'Cushion', 'Legs'], look: look('marigold', 'cream', 'bark'), printable: true, printSlot: 1, ...sized(armSize),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'back', name: 'Back height', def: 0.5 }, { id: 'cushion', name: 'Cushion', def: 0, low: 'None', high: 'Big' }],
  uses: [seat('sit', 0, 0.12, 0.5), seat('read', 0, 0.12, 0.5, { label: 'Read a chapter', anim: 'read', gives: { rest: 9, purpose: 8 }, minutes: 75 })], tags: ['soft'],
}, (k) => {
  const { w, d, h } = armSize(k.look.shape), c = k.s('cushion');
  upholstered(k, w, d, h, 0.23, 1);
  if (c > 0.05) k.cushion([0.24 + 0.14 * c, 0.24 + 0.14 * c, 0.13], [0, 0.6 + 0.07 * c, -0.1], 0.75, { surface: 'fabric', colour: 1, rot: [-0.28, 0, 0.06] });
});

/** Square-framed chair: turned legs, a slab seat and a panel across the back. */
piece({
  id: 'dining-chair', name: 'Dining chair', category: 'seating', mount: 'floor', price: 28,
  parts: ['Seat', 'Back', 'Frame'], look: look('tide', 'tide', 'oak'), ...sized((s) => ({ w: 0.44, d: 0.46, h: 0.78 + 0.22 * val(s, 'back') })),
  sliders: [{ id: 'back', name: 'Back height', def: 0.45 }, { id: 'panel', name: 'Back panel', def: 0.4, low: 'Slim', high: 'Deep' }],
  uses: [seat('eat', 0, 0.03, 0.47, { label: 'Have a bite', anim: 'eat', gives: { rest: 12, company: 4 }, minutes: 35 }), seat('sit', 0, 0.03, 0.47, { anim: 'sit', gives: { rest: 9 }, minutes: 40 })],
}, (k) => {
  const h = 0.78 + 0.22 * k.s('back'), p = 0.1 + 0.2 * k.s('panel'), wood = { surface: 'wood', colour: 2 } as const;
  k.box([0.43, 0.045, 0.42], [0, 0.45, 0.01], { surface: 'paint', colour: 0, round: 0.016 });
  for (const s of [-1, 1]) {
    k.cylinder(0.02, 0.016, 0.43, [s * 0.18, 0.215, 0.185], wood);
    k.tube([[s * 0.18, 0, -0.175], [s * 0.18, 0.45, -0.18], [s * 0.18, h, -0.215]], 0.018, { ...wood, sides: 8 });
    k.sphere(0.0185, [s * 0.18, h, -0.2115], wood);
    k.cylinder(0.01, 0.01, 0.34, [s * 0.18, 0.2, 0], { ...wood, rot: [Math.PI / 2, 0, 0] });
  }
  k.box([0.36, p, 0.022], [0, h - 0.03 - p / 2, -0.203], { surface: 'paint', colour: 1, rot: [-0.09, 0, 0], round: 0.008 });
  k.box([0.35, 0.03, 0.02], [0, 0.4, 0.185], wood).box([0.35, 0.03, 0.02], [0, 0.4, -0.18], wood);
});

piece({
  id: 'desk-chair', name: 'Desk chair', category: 'seating', mount: 'floor', price: 36,
  parts: ['Shell', 'Pad', 'Legs'], look: look('coral', 'cream', 'walnut'), printable: true, printOn: 1, printSlot: 0, ...sized((s) => ({ w: 0.5, d: 0.52, h: 0.76 + 0.2 * val(s, 'back') })),
  sliders: [{ id: 'back', name: 'Back height', def: 0.5 }, { id: 'curve', name: 'Hug', def: 0.5, low: 'Flat', high: 'Curved' }],
  uses: [seat('sit', 0, 0.03, 0.48, { anim: 'sit', gives: { rest: 9 }, minutes: 40 })],
}, (k) => {
  const h = 0.76 + 0.2 * k.s('back'), c = 0.16 * k.s('curve'), n = 8;
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.tube([[x * 0.15, 0.43, z * 0.14], [x * 0.21, 0, z * 0.22]], 0.017, { surface: 'wood', colour: 2, sides: 8 });
  k.box([0.46, 0.035, 0.44], [0, 0.435, 0.02], { surface: 'plastic', colour: 0, round: 0.016 });
  k.cushion([0.41, 0.05, 0.4], [0, 0.465, 0.03], 0.6, { surface: 'fabric', colour: 1, print: true });
  // The back is one bent sheet: an arc seen from above, pulled up to height and leaned back a little.
  const line = Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * 2 - 1; return [t * 0.23, 0.2 - c * t * t] as [number, number]; });
  const arc: [number, number][] = [...line, ...line.slice().reverse().map(([x, y]): [number, number] => [x * 1.06, y + 0.022])];
  k.extrude(arc, h - 0.5, [0, (h + 0.5) / 2, -0.03], { surface: 'plastic', colour: 0, round: 0.006, rot: [-Math.PI / 2 - 0.1, 0, 0] });
  for (const s of [-1, 1]) k.box([0.03, 0.12, 0.016], [s * 0.1, 0.49, -0.2], { surface: 'wood', colour: 2, rot: [-0.1, 0, 0] });
});

piece({
  id: 'bench', name: 'Slatted bench', category: 'seating', mount: 'floor', price: 52,
  parts: ['Slats', 'Ends', 'Seat pad'], look: look('oak', 'ink', 'tide'), printable: true, printOn: 2, printSlot: 0, ...sized((s) => ({ w: 1.2 + 0.6 * val(s, 'width'), d: 0.58, h: 0.82 })),
  sliders: [{ id: 'width', name: 'Width', def: 0.4 }, { id: 'pad', name: 'Seat pad', def: 0.6, low: 'None', high: 'Plump' }],
  uses: [-0.35, 0.35].map((x, i) => seat(`seat${i}`, x, 0.06, 0.48, { label: 'Watch the water', gives: { rest: 12, purpose: 3 } })), tags: ['outdoor'],
}, (k) => {
  const w = 1.2 + 0.6 * k.s('width'), pad = k.s('pad'), slat = { surface: 'wood', colour: 0, round: 0.008 } as const;
  for (let i = 0; i < 5; i++) k.box([w, 0.028, 0.082], [0, 0.415, -0.15 + i * 0.094], slat);
  for (let i = 0; i < 3; i++) k.box([w, 0.085, 0.026], [0, 0.56 + i * 0.105, -0.218 - i * 0.018], { ...slat, rot: [-0.17, 0, 0] });
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.09), iron = { surface: 'metal', colour: 1, sides: 7 } as const;
    k.tube([[x, 0, 0.24], [x, 0.4, 0.22], [x, 0.61, 0.22], [x, 0.63, 0.1], [x, 0.62, -0.23]], 0.016, iron);
    k.tube([[x, 0, -0.24], [x, 0.4, -0.2], [x, 0.81, -0.265]], 0.016, iron);
    k.box([0.026, 0.026, 0.44], [x, 0.388, 0.01], { surface: 'metal', colour: 1 });
  }
  if (pad > 0.05) k.cushion([w - 0.12, 0.03 + 0.05 * pad, 0.42], [0, 0.44 + 0.022 * pad, 0.03], 0.5, { surface: 'fabric', colour: 2, print: true });
});

piece({
  id: 'stool', name: 'Round stool', category: 'seating', mount: 'floor', price: 18,
  parts: ['Seat', 'Rung', 'Legs'], look: look('marigold', 'oak', 'oak'), ...sized((s) => ({ w: 0.38, d: 0.38, h: 0.42 + 0.3 * val(s, 'height') })),
  sliders: [{ id: 'height', name: 'Height', def: 0.15, low: 'Milking', high: 'Bar' }, { id: 'pad', name: 'Padding', def: 0.35 }],
  uses: [seat('sit', 0, 0, 0.465, { anim: 'sit', gives: { rest: 7 }, minutes: 25 })],
}, (k) => {
  const h = 0.42 + 0.3 * k.s('height'), t = 0.03 + 0.06 * k.s('pad');
  k.lathe([[0, 0], [0.15, 0], [0.172, t * 0.35], [0.165, t * 0.75], [0.12, t * 0.97], [0, t]], [0, h - t, 0], { surface: 'fabric', colour: 0, sides: 20 });
  k.cylinder(0.155, 0.15, 0.022, [0, h - t - 0.006, 0], { surface: 'wood', colour: 2 });
  const y = h * 0.36, r = 0.17 - 0.045 * 0.36 - 0.008, ring = Array.from({ length: 4 }, (_, i) => { const a = (i + 0.5) * Math.PI / 2; return [Math.sin(a) * r, Math.cos(a) * r] as const; });
  ring.forEach(([x, z], i) => {
    const [x2, z2] = ring[(i + 1) % 4];
    k.tube([[x * 0.78, h - t - 0.01, z * 0.78], [x * 1.16, 0, z * 1.16]], 0.015, { surface: 'wood', colour: 2, sides: 8 });
    k.tube([[x, y, z], [x2, y, z2]], 0.009, { surface: 'wood', colour: 1, sides: 6 });
  });
});
