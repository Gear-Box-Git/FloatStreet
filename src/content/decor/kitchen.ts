import type { Kit } from '@/art/contracts';
import { handle, tap } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { look } from '@/data/palette';

const D = 0.56, H = 0.92;
/** Base unit without its worktop: plinth, carcass and `doors` fronts. */
function unit(k: Kit, w: number, doors: number, drawer: number, hollow = 0): void {
  k.box([w, 0.1, D - 0.08], [0, 0.05, -0.02], { surface: 'paint', colour: 0, shade: -0.45, round: 0 });
  k.box([w, H - 0.14 - hollow, D - 0.045], [0, 0.1 + (H - 0.14 - hollow) / 2, -0.0225], { surface: 'paint', colour: 0, shade: -0.12, round: 0.002 });
  if (hollow) { for (const s of [-1, 1]) k.box([0.02, hollow, D - 0.045], [s * (w / 2 - 0.01), H - 0.04 - hollow / 2, -0.0225], { surface: 'paint', colour: 0, shade: -0.12, round: 0 }); }
  const dw = w / doors, z = D / 2 - 0.034, topRow = drawer * 0.36, lower = H - 0.165 - topRow;
  for (let i = 0; i < doors; i++) {
    const x = (i - (doors - 1) / 2) * dw;
    k.box([dw - 0.008, lower - 0.006, 0.02], [x, 0.11 + lower / 2, z], { surface: 'paint', colour: 0, round: 0.004 });
    handle(k, x, 0.11 + lower - 0.06, z + 0.01, 0.13, 2);
    if (topRow > 0.05) { k.box([dw - 0.008, topRow - 0.006, 0.02], [x, 0.11 + lower + topRow / 2, z], { surface: 'paint', colour: 0, round: 0.004 }); handle(k, x, 0.11 + lower + topRow / 2, z + 0.01, 0.13, 2); }
  }
}
const base = (s: Record<string, number>) => ({ w: 0.6 + 0.6 * val(s, 'width'), d: D, h: H });
const cupboard = [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'drawer', name: 'Drawer', def: 0, low: 'All door', high: 'Deep drawer' }];

piece({
  id: 'counter', name: 'Kitchen counter', category: 'kitchen', mount: 'floor', price: 55, top: H,
  parts: ['Doors', 'Worktop', 'Handles'], look: look('tide', 'white', 'sun'), sliders: cupboard, ...sized(base),
  uses: [{ id: 'chop', label: 'Chop something', anim: 'cook', spot: { x: 0, z: 0.56 }, face: Math.PI, gives: { purpose: 9 }, minutes: 25 }], tags: ['kitchen'],
}, (k) => {
  const { w } = base(k.look.shape);
  unit(k, w, w > 0.72 ? 2 : 1, k.s('drawer'));
  k.box([w, 0.04, D], [0, H - 0.02, 0], { surface: 'ceramic', colour: 1, round: 0.005 });
});

piece({
  id: 'counter-sink', name: 'Kitchen sink', category: 'kitchen', mount: 'floor', price: 70, top: H,
  parts: ['Doors', 'Worktop', 'Handles'], look: look('tide', 'white', 'sun'), sliders: cupboard, ...sized((s) => ({ ...base(s), h: 1.17 })),
  uses: [{ id: 'wash-up', label: 'Wash up', anim: 'wash', spot: { x: 0, z: 0.56 }, face: Math.PI, gives: { purpose: 7 }, minutes: 20 }], tags: ['kitchen', 'water'],
}, (k) => {
  const { w } = base(k.look.shape), bw = 0.44, bd = 0.34, y = H - 0.02, white = { surface: 'ceramic', colour: 1, round: 0 } as const, steel = { surface: 'chrome', colour: 'chalk' } as const;
  unit(k, w, w > 0.72 ? 2 : 1, k.s('drawer'), 0.14);
  // Worktop in four strips round a real hole.
  for (const s of [-1, 1]) k.box([(w - bw) / 2, 0.04, D], [s * (w + bw) / 4, y, 0], white);
  k.box([bw, 0.04, 0.09], [0, y, D / 2 - 0.045], white).box([bw, 0.04, D - bd - 0.09], [0, y, -D / 2 + (D - bd - 0.09) / 2], white);
  const cz = D / 2 - 0.09 - bd / 2;
  k.box([bw, 0.006, bd], [0, H - 0.13, cz], { ...steel, shade: -0.25, round: 0 });
  for (const s of [-1, 1]) k.box([0.008, 0.13, bd], [s * (bw / 2 - 0.004), H - 0.063, cz], { ...steel, round: 0 }).box([bw, 0.13, 0.008], [0, H - 0.063, cz + s * (bd / 2 - 0.004)], { ...steel, round: 0 });
  k.cylinder(0.025, 0.025, 0.004, [0, H - 0.125, cz], { surface: 'chrome', colour: 'slate', round: 0 });
  tap(k, [0, H, -D / 2 + 0.07], 0.24, 0.19, 'chalk');
  for (const s of [-1, 1]) k.cylinder(0.014, 0.018, 0.035, [s * 0.075, H + 0.017, -D / 2 + 0.07], steel);
});

const range = (s: Record<string, number>) => ({ w: 0.6 + 0.6 * val(s, 'width'), d: D + 0.02, h: H + 0.01 });
piece({
  id: 'cooker', name: 'Cooker', category: 'kitchen', mount: 'floor', price: 120, top: H + 0.006,
  parts: ['Front', 'Hob', 'Knobs'], look: look('chalk', 'soot', 'slate'), ...sized(range),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'window', name: 'Oven window', def: 0.6, low: 'Peephole', high: 'Panorama' }],
  uses: [{ id: 'cook', label: 'Cook a meal', anim: 'cook', spot: { x: 0, z: 0.58 }, face: Math.PI, gives: { purpose: 16, company: 2 }, minutes: 45 }, { id: 'snack', label: 'Fry an egg', anim: 'cook', spot: { x: 0, z: 0.58 }, face: Math.PI, gives: { purpose: 6, rest: 5 }, minutes: 15 }],
  tags: ['kitchen', 'cook'],
}, (k) => {
  const { w } = range(k.look.shape), z = D / 2 - 0.02, steel = { surface: 'metal', colour: 0 } as const, win = 0.16 + 0.2 * k.s('window');
  k.box([w - 0.03, 0.08, D - 0.08], [0, 0.04, -0.02], { surface: 'paint', colour: 'soot', round: 0 });
  k.box([w - 0.004, H - 0.1, D - 0.04], [0, 0.08 + (H - 0.1) / 2, -0.02], { ...steel, round: 0.004 });
  k.box([w, 0.026, D], [0, H - 0.013, 0], { ...steel, round: 0.006 });
  k.box([w - 0.12, 0.008, D - 0.1], [0, H + 0.003, 0], { surface: 'screen', colour: 1, round: 0.002 });
  for (const x of [-1, 1]) for (const d of [-1, 1]) { const r = x * d > 0 ? 0.088 : 0.066; k.lathe([[r - 0.008, 0], [r - 0.008, 0.0015], [r, 0.0015], [r, 0]], [x * (w - 0.12) * 0.24, H + 0.007, d * 0.115], { surface: 'screen', colour: 1, shade: 0.28, sides: 20 }); }
  k.box([w - 0.03, 0.09, 0.016], [0, H - 0.08, z + 0.006], { ...steel, shade: -0.06, round: 0.004 });
  for (let i = 0; i < 5; i++) k.cylinder(0.02, 0.021, 0.026, [(i - 2) * (w - 0.16) / 4.6, H - 0.08, z + 0.024], { surface: 'metal', colour: 2, rot: [Math.PI / 2, 0, 0], sides: 12, round: 0.004 });
  const dh = 0.5, y = H - 0.14 - dh / 2;
  k.box([w - 0.03, dh, 0.026], [0, y, z + 0.004], { ...steel, round: 0.008 });
  k.box([w - 0.2, win, 0.006], [0, y - 0.05 + (0.36 - win) / 3, z + 0.018], { surface: 'screen', colour: '#0e1114', round: 0.002 });
  k.tube([[-(w / 2 - 0.09), y + dh / 2 - 0.055, z + 0.052], [w / 2 - 0.09, y + dh / 2 - 0.055, z + 0.052]], 0.011, { surface: 'chrome', colour: 'chalk', sides: 8 });
  for (const s of [-1, 1]) k.box([0.016, 0.016, 0.045], [s * (w / 2 - 0.12), y + dh / 2 - 0.055, z + 0.034], { surface: 'chrome', colour: 'chalk', round: 0 });
  k.box([w - 0.03, 0.15, 0.022], [0, 0.17, z + 0.002], { ...steel, round: 0.006 });
  k.anchor('steam', [0, H + 0.05, 0]);
});

const fridge = (s: Record<string, number>) => ({ w: 0.7 + 0.24 * val(s, 'width'), d: 0.6, h: 1.4 + 0.6 * val(s, 'height') });
piece({
  id: 'fridge', name: 'Fridge', category: 'kitchen', mount: 'floor', price: 130,
  parts: ['Doors', 'Cabinet', 'Handles'], look: look('chalk', 'pebble', 'slate'), ...sized(fridge),
  sliders: [{ id: 'height', name: 'Height', def: 0.7 }, { id: 'width', name: 'Width', def: 0.5 }, { id: 'split', name: 'Freezer', def: 0.4, low: 'Icebox', high: 'Half and half' }],
  uses: [{ id: 'raid', label: 'Raid the fridge', anim: 'eat', spot: { x: 0, z: 0.66 }, face: Math.PI, gives: { rest: 10 }, minutes: 12 }], tags: ['kitchen'],
}, (k) => {
  const { w, d, h } = fridge(k.look.shape), f = 0.3 + 0.5 * k.s('split'), z = d / 2 - 0.032, door = { surface: 'metal', colour: 0, round: 0.018 } as const;
  k.box([w - 0.03, 0.05, d - 0.1], [0, 0.025, -0.02], { surface: 'plastic', colour: 'ink', round: 0 });
  k.box([w - 0.006, h - 0.045, d - 0.07], [0, 0.045 + (h - 0.045) / 2, -0.035], { surface: 'metal', colour: 1, round: 0.01 });
  k.box([w, f, 0.06], [0, 0.055 + f / 2, z], door).box([w, h - f - 0.065, 0.06], [0, 0.065 + f + (h - f - 0.065) / 2, z], door);
  for (const [y, l] of [[0.055 + f - 0.17, 0.24], [0.065 + f + 0.24, 0.36]]) k.box([0.02, l, 0.02], [-w / 2 + 0.06, y, z + 0.05], { surface: 'chrome', colour: 2, round: 0.008 }).box([0.014, l - 0.06, 0.03], [-w / 2 + 0.06, y, z + 0.035], { surface: 'chrome', colour: 2, round: 0 });
  // One note on the door, because there always is.
  k.box([0.09, 0.11, 0.002], [w * 0.14, h * 0.76, z + 0.031], { surface: 'paper', colour: 'lemon', round: 0, rot: [0, 0, 0.06] }).cylinder(0.012, 0.012, 0.008, [w * 0.14, h * 0.76 + 0.045, z + 0.034], { surface: 'plastic', colour: 'red', rot: [Math.PI / 2, 0, 0] });
});

piece({
  id: 'cooking-pot', name: 'Cooking pot', category: 'clutter', mount: 'surface', price: 14,
  parts: ['Pot', 'Lid', 'Knob'], look: look('red', 'red', 'ink'), ...sized((s) => ({ w: 0.36, d: 0.27, h: 0.15 + 0.12 * val(s, 'height') })),
  sliders: [{ id: 'height', name: 'Depth', def: 0.45, low: 'Pan', high: 'Stockpot' }],
}, (k) => {
  const h = 0.1 + 0.12 * k.s('height');
  k.lathe([[0, 0], [0.108, 0], [0.125, 0.018], [0.13, h], [0.134, h + 0.004], [0.12, h + 0.006]], [0, 0, 0], { surface: 'ceramic', colour: 0, sides: 20 });
  k.lathe([[0.133, 0], [0.133, 0.007], [0.1, 0.019], [0.03, 0.027], [0, 0.027]], [0, h + 0.004, 0], { surface: 'ceramic', colour: 1, shade: 0.06, sides: 20 });
  k.cylinder(0.018, 0.01, 0.02, [0, h + 0.04, 0], { surface: 'plastic', colour: 2, sides: 10 });
  for (const s of [-1, 1]) k.tube([[s * 0.125, h - 0.02, -0.035], [s * 0.168, h - 0.016, -0.028], [s * 0.168, h - 0.016, 0.028], [s * 0.125, h - 0.02, 0.035]], 0.009, { surface: 'ceramic', colour: 0, sides: 6 });
});

piece({
  id: 'kettle', name: 'Kettle', category: 'clutter', mount: 'surface', price: 12,
  parts: ['Kettle', 'Handle', 'Knob'], look: look('lagoon', 'oak', 'oak'), ...sized((s) => ({ w: 0.27, d: 0.2, h: 0.21 + 0.08 * val(s, 'height') })),
  sliders: [{ id: 'height', name: 'Height', def: 0.4, low: 'Squat', high: 'Tall' }],
  uses: [{ id: 'brew', label: 'Make a brew', anim: 'drink', spot: { x: 0, z: 0.6 }, face: Math.PI, gives: { rest: 7, company: 2 }, minutes: 12 }], tags: ['tea'],
}, (k) => {
  const h = 0.12 + 0.08 * k.s('height'), e = { surface: 'ceramic', colour: 0 } as const;
  k.lathe([[0, 0], [0.09, 0], [0.1, 0.012], [0.096, h * 0.5], [0.066, h * 0.9], [0.05, h]], [-0.01, 0, 0], { ...e, sides: 20 });
  k.lathe([[0.05, 0], [0.045, 0.008], [0, 0.014]], [-0.01, h - 0.002, 0], { ...e, shade: 0.1, sides: 16 });
  k.sphere(0.014, [-0.01, h + 0.022, 0], { surface: 'wood', colour: 2 });
  k.tube([[0.07, h * 0.45, 0], [0.105, h * 0.62, 0], [0.122, h * 0.98, 0]], 0.014, { ...e, sides: 8 });
  k.tube([[-0.085, h * 0.75, 0], [-0.075, h + 0.05, 0], [-0.01, h + 0.085, 0], [0.055, h + 0.05, 0], [0.058, h * 0.86, 0]], 0.007, { surface: 'metal', colour: 'slate' });
  k.tube([[-0.05, h + 0.076, 0], [-0.01, h + 0.087, 0], [0.03, h + 0.076, 0]], 0.012, { surface: 'wood', colour: 1, sides: 8 });
});
