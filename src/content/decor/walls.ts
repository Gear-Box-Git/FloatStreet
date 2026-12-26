import { Matrix4 } from 'three';
import { books } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { look } from '@/data/palette';

const pic = (s: Record<string, number>) => ({ w: 0.4 + 0.5 * val(s, 'width'), d: 0.035, h: 0.5 + 0.5 * val(s, 'height') });
piece({
  id: 'picture-abstract', name: 'Red sun print', category: 'walls', mount: 'wall', price: 20,
  parts: ['Sun', 'Sea', 'Frame'], look: look('#d9415a', 'lagoon', 'oak'), ...sized(pic),
  sliders: [{ id: 'width', name: 'Width', def: 0.35 }, { id: 'height', name: 'Height', def: 0.5 }, { id: 'sun', name: 'Sun', def: 0.5, low: 'Low', high: 'High' }],
  uses: [{ id: 'look', label: 'Have a good look', anim: 'think', spot: { x: 0, z: 0.8 }, face: Math.PI, gives: { purpose: 6 }, minutes: 10 }],
}, (k) => {
  const { w, d, h } = pic(k.look.shape), f = 0.035, frame = { surface: 'wood', colour: 2, round: 0.006 } as const, iw = w - f * 2, ih = h - f * 2, r = Math.min(iw, ih) * 0.27, sea = ih * 0.34;
  for (const s of [-1, 1]) k.box([w, f, d], [0, h / 2 + s * (h - f) / 2, d / 2], frame).box([f, h - f * 2, d], [s * (w - f) / 2, h / 2, d / 2], frame);
  k.box([iw, ih, 0.012], [0, h / 2, 0.012], { surface: 'paper', colour: 'cream', round: 0 });
  k.box([iw - 0.05, sea, 0.002], [0, f + 0.025 + sea / 2, 0.0195], { surface: 'paper', colour: 1, round: 0 });
  k.cylinder(r, r, 0.002, [0, f + sea + r + 0.03 + k.s('sun') * Math.max(0, ih - sea - r * 2 - 0.08), 0.0197], { surface: 'paper', colour: 0, round: 0, rot: [Math.PI / 2, 0, 0], sides: 28 });
});

const glass = (s: Record<string, number>) => ({ w: 0.45 + 0.4 * val(s, 'width'), d: 0.05, h: 0.5 + 1.2 * val(s, 'height') });
piece({
  id: 'mirror', name: 'Mirror', category: 'walls', mount: 'wall', price: 36,
  parts: ['Frame', 'Glass tint', 'Inner trim'], look: look('oak', '#b9d0da', 'walnut'), ...sized(glass),
  sliders: [{ id: 'width', name: 'Width', def: 0.35 }, { id: 'height', name: 'Height', def: 0.25, low: 'Shaving', high: 'Full length' }, { id: 'arch', name: 'Arch', def: 0, low: 'Square', high: 'Round top' }],
  uses: [{ id: 'preen', label: 'Practise a smile', anim: 'pose', spot: { x: 0, z: 0.7 }, face: Math.PI, gives: { company: 4, purpose: 3 }, minutes: 8 }],
}, (k) => {
  const { w, d, h } = glass(k.look.shape), a = k.s('arch');
  const outline = (inset: number): [number, number][] => {
    const x = w / 2 - inset, r = Math.max(0.01, a * (w / 2) - inset * a), pts: [number, number][] = [[-x, inset], [x, inset]];
    for (let i = 0; i <= 8; i++) { const t = (i / 8) * Math.PI / 2; pts.push([x - r + Math.cos(t) * r, h - inset - r + Math.sin(t) * r]); }
    for (let i = 0; i <= 8; i++) { const t = Math.PI / 2 + (i / 8) * Math.PI / 2; pts.push([-x + r + Math.cos(t) * r, h - inset - r + Math.sin(t) * r]); }
    return pts;
  };
  k.extrude(outline(0), d - 0.006, [0, 0, (d - 0.006) / 2], { surface: 'wood', colour: 0, round: 0.006, holes: [outline(0.045)] });
  k.extrude(outline(0.04), 0.03, [0, 0, 0.02], { surface: 'wood', colour: 2, holes: [outline(0.054)] });
  k.extrude(outline(0.05), 0.006, [0, 0, 0.016], { surface: 'screen', colour: 1, shade: 0.12 });
  // Two slanted glints: a real reflection would cost a second picture of the room.
  const lean = Math.min(w, h) * 0.3, y = h * 0.52;
  for (const [x, t] of [[-0.05, 0.05], [0.04, 0.02]]) k.extrude([[x - t / 2 - lean / 2, y - lean], [x + t / 2 - lean / 2, y - lean], [x + t / 2 + lean / 2, y + lean], [x - t / 2 + lean / 2, y + lean]], 0.001, [0, 0, 0.0196], { surface: 'screen', colour: 1, shade: 0.5 });
});

const shelf = (s: Record<string, number>) => ({ w: 0.6 + 0.8 * val(s, 'width'), d: 0.2, h: val(s, 'things') > 0.1 ? 0.32 : 0.12 });
piece({
  id: 'wall-shelf', name: 'Wall shelf', category: 'walls', mount: 'wall', price: 18, top: 0.12,
  parts: ['Shelf', 'Brackets', 'Pot'], look: look('oak', 'ink', 'coral'), ...sized(shelf),
  sliders: [{ id: 'width', name: 'Width', def: 0.35 }, { id: 'things', name: 'Things', def: 0.6, low: 'Bare', high: 'Full' }],
}, (k) => {
  const { w, d } = shelf(k.look.shape), y = 0.12, full = k.s('things');
  k.box([w, 0.026, d], [0, y - 0.013, d / 2], { surface: 'wood', colour: 0, round: 0.007 });
  for (const s of [-1, 1]) { const x = s * (w / 2 - 0.1); k.box([0.02, 0.095, 0.012], [x, 0.0475, 0.006], { surface: 'metal', colour: 1, round: 0 }).tube([[x, 0.012, 0.01], [x, 0.06, 0.035], [x, y - 0.03, 0.15]], 0.008, { surface: 'metal', colour: 1 }); }
  if (full > 0.1) books(k, -w / 2 + 0.04, -w / 2 + 0.04 + (w - 0.3) * full, y, 0.16, 0.19, 0.13, 31);
  if (full > 0.3) k.lathe([[0, 0], [0.032, 0], [0.05, 0.03], [0.046, 0.08], [0.02, 0.115], [0.026, 0.14], [0.02, 0.14]], [w / 2 - 0.1, y, 0.1], { surface: 'ceramic', colour: 2, sides: 16 });
});

const flat = (x: number, y: number, z: number): Matrix4 => new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeScale(1, 1, 0.55));
const rail = (s: Record<string, number>) => ({ w: 0.5 + 0.7 * val(s, 'width'), d: val(s, 'coat') < 0.5 ? 0.09 : 0.17, h: 0.6 });
piece({
  id: 'coat-hooks', name: 'Coat hooks', category: 'walls', mount: 'wall', price: 14,
  parts: ['Board', 'Hooks', 'Coat'], look: look('oak', 'ink', 'sun'), ...sized(rail),
  sliders: [{ id: 'width', name: 'Width', def: 0.35 }, { id: 'coat', name: 'Coat', def: 1, low: 'Bare', high: 'Oilskin' }],
  uses: [{ id: 'wrap', label: 'Wrap up warm', anim: 'work-hands', spot: { x: 0, z: 0.6 }, face: Math.PI, gives: { rest: 3 }, minutes: 5 }],
}, (k) => {
  const { w } = rail(k.look.shape), n = Math.max(3, Math.round(w / 0.17)), y = 0.55, step = (w - 0.12) / (n - 1);
  k.box([w, 0.1, 0.022], [0, y, 0.011], { surface: 'wood', colour: 0, round: 0.007 });
  for (let i = 0; i < n; i++) { const x = -w / 2 + 0.06 + i * step; k.tube([[x, y + 0.01, 0.02], [x, y - 0.02, 0.055], [x, y + 0.015, 0.078]], 0.007, { surface: 'metal', colour: 1 }).sphere(0.012, [x, y + 0.02, 0.079], { surface: 'metal', colour: 1 }); }
  if (k.s('coat') < 0.5) return;
  // An oilskin hung by its loop: shoulders, body, two limp sleeves and a hood.
  const x = -w / 2 + 0.06 + step, c = { surface: 'rubber', colour: 2 } as const;
  k.lathe([[0.118, -0.46], [0.122, -0.45], [0.1, -0.2], [0.085, -0.08], [0.045, -0.02], [0, 0]], [0, 0, 0], { ...c, sides: 14, matrix: flat(x, y - 0.03, 0.08) });
  for (const s of [-1, 1]) k.tube([[x + s * 0.07, y - 0.09, 0.085], [x + s * 0.13, y - 0.2, 0.09], [x + s * 0.135, y - 0.39, 0.095]], 0.034, { ...c, shade: -0.06, sides: 8 });
  k.cushion([0.13, 0.11, 0.09], [x, y - 0.06, 0.1], 0.5, { ...c, shade: 0.06 });
});

const cases = (s: Record<string, number>) => ({ w: 0.7 + 0.6 * val(s, 'width'), d: 0.3, h: 1.2 + 0.9 * val(s, 'height') });
piece({
  id: 'bookshelf', name: 'Bookcase', category: 'storage', mount: 'floor', price: 80,
  parts: ['Case', 'Back', 'Ornaments'], look: look('oak', 'walnut', 'orange'), ...sized(cases),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'height', name: 'Height', def: 0.72 }, { id: 'books', name: 'Books', def: 0.7, low: 'Airy', high: 'Crammed' }],
  uses: [{ id: 'browse', label: 'Pick out a book', anim: 'read', spot: { x: 0, z: 0.5 }, face: Math.PI, gives: { purpose: 12 }, minutes: 40 }], tags: ['books'],
}, (k) => {
  const { w, d, h } = cases(k.look.shape), n = Math.round((h - 0.1) / 0.36), gap = (h - 0.1) / n, t = 0.028, wood = { surface: 'wood', colour: 0 } as const, full = k.s('books'), iw = w - t * 2;
  for (const s of [-1, 1]) k.box([t, h, d], [s * (w - t) / 2, h / 2, 0], { ...wood, round: 0.005 });
  k.box([iw, h - 0.06, 0.012], [0, h / 2 + 0.02, -d / 2 + 0.008], { surface: 'wood', colour: 1, round: 0 });
  k.box([iw, 0.07, 0.02], [0, 0.035, d / 2 - 0.03], { ...wood, round: 0 });
  for (let i = 0; i <= n; i++) k.box([iw, t, d - 0.012], [0, 0.07 + i * gap + (i === n ? 0.03 - t / 2 : t / 2), -0.004], { ...wood, round: 0.004 });
  for (let i = 0; i < n; i++) {
    const y = 0.07 + i * gap + t, tall = gap - t - 0.05, side = i % 2 ? 1 : -1, room = iw - 0.03, used = room * Math.min(1, 0.42 + 0.5 * full + (i % 3) * 0.05), x0 = side > 0 ? -room / 2 : room / 2 - used;
    books(k, x0, x0 + used, y, d / 2 - 0.03, tall, 0.2, 40 + i * 7);
    const free = room - used, x = side > 0 ? room / 2 - free / 2 : -room / 2 + free / 2;
    if (free < 0.12) continue;
    // One thing worth looking at on each shelf with a space.
    if (i % 4 === 0) k.box([0.13, 0.09, 0.1], [x, y + 0.045, 0.02], { surface: 'wood', colour: 2, shade: -0.1 });
    else if (i % 4 === 1) k.lathe([[0, 0], [0.034, 0], [0.05, 0.035], [0.046, 0.09], [0.018, 0.13], [0.024, 0.165], [0.018, 0.165]], [x, y, 0.03], { surface: 'ceramic', colour: 'lagoon', sides: 14 });
    else if (i % 4 === 2) k.sphere(0.055, [x, y + 0.068, 0.03], { surface: 'ceramic', colour: 2 }).cylinder(0.03, 0.036, 0.016, [x, y + 0.008, 0.03], { surface: 'wood', colour: 1 });
    else k.box([0.1, 0.13, 0.012], [x, y + 0.066, 0.02], { surface: 'wood', colour: 1, rot: [-0.14, 0, 0] }).box([0.078, 0.108, 0.002], [x, y + 0.067, 0.0275], { surface: 'paper', colour: 'sky', rot: [-0.14, 0, 0], round: 0 });
  }
});
