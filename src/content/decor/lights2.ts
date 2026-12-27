import { BufferAttribute, SphereGeometry, type BufferGeometry } from 'three';
import type { Kit, PartOptions } from '@/art/contracts';
import { place } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { spin } from '@/art/shapes';
import { look } from '@/data/palette';

type Vec = [number, number, number];
const UP = Math.PI / 2, LIGHT = { colour: '#ffd9a0', power: 1, reach: 3.5 };

/**
 * A lathe whose UVs wrap round it in metres, so a print runs round a shade or a mug without a jump.
 * The seam is at the back. `up` says how far along the cloth a point is; plain height suits anything steep.
 */
export function wrapped(profile: [number, number][], sides: number, up = (_r: number, y: number) => y, girth = Math.max(...profile.map((p) => p[0]))): BufferGeometry {
  const g = spin(profile, sides).rotateY(Math.PI), p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const at = [0, 1, 2].map((j) => ({ x: p.getX(i + j), y: p.getY(i + j), z: p.getZ(i + j) })), r = at.map((q) => Math.hypot(q.x, q.z)), turn = at.map((q) => Math.atan2(q.x, q.z));
    const from = turn[r.findIndex((q) => q > 1e-4)], near = turn.map((a, j) => (r[j] < 1e-4 ? NaN : a - from > Math.PI ? a - Math.PI * 2 : from - a > Math.PI ? a + Math.PI * 2 : a)), known = near.filter((a) => !Number.isNaN(a)), mid = known.reduce((s, a) => s + a, 0) / known.length;
    at.forEach((q, j) => { uv[(i + j) * 2] = (Number.isNaN(near[j]) ? mid : near[j]) * girth; uv[(i + j) * 2 + 1] = up(r[j], q.y); });
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  return g;
}
/** Candle or lamp flame. */
const flame = (k: Kit, at: Vec, h: number) => k.lathe([[0, 0], [h * 0.2, h * 0.16], [h * 0.23, h * 0.34], [h * 0.12, h * 0.68], [0, h]], at, { surface: 'glow', colour: '#ffc860', sides: 8 });
/** Straight bar between two points. */
const bar = (k: Kit, a: Vec, b: Vec, r: number, o: PartOptions, sides = 8) => k.tube([a, b], r, { ...o, sides });

const sconce = (s: Record<string, number>) => { const n = 1 + Math.round(val(s, 'lamps')), r = 0.075 + 0.055 * val(s, 'shade'); return { w: n > 1 ? r * 4 + 0.05 : Math.max(0.13, r * 2), d: 0.13 + r, h: 0.36 }; };
piece({
  id: 'wall-light', name: 'Wall light', category: 'lights', mount: 'wall', price: 28,
  parts: ['Shade', 'Arm and pattern', 'Wall plate'], look: look('cream', 'sun', 'walnut'), printable: true, printSlot: 1, ...sized(sconce),
  sliders: [{ id: 'lamps', name: 'Lamps', def: 0, low: 'One', high: 'A pair' }, { id: 'shade', name: 'Shade', def: 0.45, low: 'Neat', high: 'Wide' }, { id: 'form', name: 'Form', def: 0.3, low: 'Pointed', high: 'Drum' }], tags: ['light'],
}, (k) => {
  const { w, h } = sconce(k.look.shape), r = 0.075 + 0.055 * k.s('shade'), n = w > r * 3 ? 2 : 1, z = 0.13, top = r * (0.42 + 0.5 * k.s('form')), sh = 0.15, y = h - sh, brass = { surface: 'chrome', colour: 1 } as const;
  k.lathe([[0, 0], [0.058, 0], [0.06, 0.008], [0.048, 0.016], [0.02, 0.022], [0, 0.023]], [0, 0, 0], { surface: 'wood', colour: 2, matrix: place([0, 0.12, 0.002], [UP, 0, 0], 'YXZ', [1, 1, 1.45]), sides: 20 });
  k.sphere(0.017, [0, 0.12, 0.03], brass);
  for (let i = 0; i < n; i++) {
    const x = n > 1 ? (i ? 1 : -1) * (r + 0.025) : 0;
    k.tube(n > 1 ? [[0, 0.12, 0.02], [x * 0.35, 0.075, z * 0.62], [x * 0.85, 0.06, z], [x, 0.09, z], [x, y - 0.012, z]] : [[0, 0.12, 0.02], [0, 0.085, 0.045], [0, 0.062, 0.085], [0, 0.085, z - 0.008], [0, 0.13, z], [0, y - 0.012, z]], 0.0075, { ...brass, sides: 7 });
    k.lathe([[0, 0], [0.012, 0], [0.03, 0.014], [0.031, 0.018], [0, 0.018]], [x, y - 0.03, z], { ...brass, sides: 12 }).cylinder(0.012, 0.012, 0.06, [x, y + 0.016, z], { surface: 'plastic', colour: 'cream', sides: 8 });
    k.geometry(wrapped([[r - 0.005, 0], [r, 0], [top, sh], [top - 0.005, sh], [r - 0.006, 0.002]], 24), { surface: 'glow', colour: 0, print: true, matrix: place([x, y, z]) });
    for (const [q, t] of [[r, 0], [top, sh - 0.007]]) k.lathe([[q + 0.0005, 0], [q + 0.002, 0.0035], [q + 0.0005, 0.007]], [x, y + t, z], { surface: 'fabric', colour: 1, sides: 24 });
    k.sphere(0.022, [x, y + 0.065, z], { surface: 'glow', colour: 'cream' });
  }
  k.anchor('light', [0, y + 0.06, z + 0.05], { ...LIGHT, power: 0.75, reach: 2.6 });
});

const storm = (s: Record<string, number>) => { const r = 0.06 + 0.03 * val(s, 'belly'); return { w: r * 2 + 0.05, d: r * 2 + 0.01, h: 0.24 + 0.14 * val(s, 'height') + (val(s, 'handle') > 0.5 ? 0.075 : 0) }; };
piece({
  id: 'storm-lantern', name: 'Storm lantern', category: 'lights', mount: 'surface', price: 20,
  parts: ['Lantern', 'Glass', 'Handle'], look: look('red', 'white', 'oak'), ...sized(storm),
  sliders: [{ id: 'height', name: 'Height', def: 0.45 }, { id: 'belly', name: 'Belly', def: 0.5, low: 'Slim', high: 'Stout' }, { id: 'handle', name: 'Handle', def: 1, low: 'Down', high: 'Up' }], tags: ['light', 'outdoor'],
}, (k) => {
  const r = 0.06 + 0.03 * k.s('belly'), h = 0.24 + 0.14 * k.s('height'), up = k.s('handle') > 0.5, m = { surface: 'metal', colour: 0 } as const, y0 = 0.078, y1 = h - 0.07, g = y1 - y0, x = r + 0.008;
  k.lathe([[0, 0], [r * 0.96, 0], [r, 0.006], [r, 0.036], [r * 0.9, 0.046], [r * 0.45, 0.056], [r * 0.45, 0.07], [r * 0.6, 0.074], [r * 0.6, y0], [0, y0]], [0, 0, 0], { ...m, sides: 18 });
  k.lathe([[r + 0.001, 0.012], [r + 0.0025, 0.015], [r + 0.001, 0.018]], [0, 0, 0], { ...m, shade: 0.25, sides: 20 }).cylinder(0.011, 0.011, 0.012, [r * 0.62, 0.052, r * 0.4], { surface: 'chrome', colour: 'chalk', sides: 10, round: 0.002 });
  k.lathe([[r * 0.52, 0], [r * 0.8, g * 0.28], [r * 0.82, g * 0.45], [r * 0.6, g * 0.8], [r * 0.5, g]], [0, y0, 0], { surface: 'glass', colour: 1, sides: 18 });
  k.cylinder(0.009, 0.011, 0.014, [0, y0 + 0.007, 0], { surface: 'chrome', colour: 'sun', sides: 8 }); flame(k, [0, y0 + 0.013, 0], Math.min(0.075, g * 0.6));
  k.lathe([[r * 0.5, 0], [r * 0.72, 0.003], [r * 0.7, 0.012], [r * 0.42, 0.024], [r * 0.4, 0.044], [r * 0.62, 0.047], [r * 0.58, 0.056], [r * 0.2, 0.068], [0, 0.07]], [0, y1, 0], { ...m, sides: 18 });
  // Air tubes down each side, and a wire round the glass that stops it jumping out at sea.
  for (const s of [-1, 1]) k.tube([[s * r * 0.84, 0.03, 0], [s * x, 0.075, 0], [s * x, y1 - 0.02, 0], [s * r * 0.86, y1 + 0.026, 0], [s * r * 0.4, y1 + 0.034, 0]], 0.0075, { ...m, sides: 6 });
  k.lathe([[r * 0.83, -0.002], [r * 0.83 + 0.003, 0], [r * 0.83, 0.002]], [0, y0 + g * 0.42, 0], { surface: 'chrome', colour: 'chalk', sides: 20 });
  const wire = { surface: 'chrome', colour: 'chalk' } as const, hy = y1 - 0.005, hh = up ? h + 0.068 : 0, hz = r + 0.004;
  if (up) k.tube([[-x - 0.006, hy, 0], [-x - 0.006, hy + 0.05, 0], [-r * 0.5, hh, 0], [r * 0.5, hh, 0], [x + 0.006, hy + 0.05, 0], [x + 0.006, hy, 0]], 0.003, { ...wire, sides: 4 }).cylinder(0.0085, 0.0085, r * 0.9, [0, hh + 0.001, 0], { surface: 'wood', colour: 2, rot: [0, 0, UP], sides: 9 });
  else k.tube([[-x - 0.006, hy, 0], [-x - 0.004, hy - 0.04, hz * 0.7], [-r * 0.5, hy - 0.075, hz + 0.002], [r * 0.5, hy - 0.075, hz + 0.002], [x + 0.004, hy - 0.04, hz * 0.7], [x + 0.006, hy, 0]], 0.003, { ...wire, sides: 4 }).cylinder(0.0085, 0.0085, r * 0.9, [0, hy - 0.076, hz + 0.003], { surface: 'wood', colour: 2, rot: [0, 0, UP], sides: 9 });
  k.anchor('light', [0, y0 + 0.05, 0], { ...LIGHT, power: 0.7, reach: 2.6 });
});

const bulbs = (s: Record<string, number>) => ({ w: 1 + 2 * val(s, 'length'), d: 0.085, h: 0.19 + 0.28 * val(s, 'sag') });
piece({
  id: 'string-bulbs', name: 'String of bulbs', category: 'lights', mount: 'wall', price: 24,
  parts: ['Bulbs', 'Every other bulb', 'Wire'], look: look('lemon', 'peach', 'ink'), ...sized(bulbs),
  sliders: [{ id: 'length', name: 'Length', def: 0.3, low: 'Short', high: 'Whole wall' }, { id: 'sag', name: 'Sag', def: 0.5, low: 'Taut', high: 'Relaxed' }, { id: 'bulbs', name: 'Bulbs', def: 0.5, low: 'A few', high: 'Lots' }], tags: ['light', 'outdoor'],
}, (k) => {
  const { w, h } = bulbs(k.look.shape), swags = Math.max(2, Math.round(w / 0.75)), sw = (w - 0.03) / swags, per = 2 + Math.round(3 * k.s('bulbs')), y0 = h - 0.025, dip = h - 0.165, z = 0.042, wire = { surface: 'rubber', colour: 2 } as const;
  const at = (t: number): Vec => { const u = t - Math.floor(Math.min(t, swags - 1e-6)); return [-w / 2 + 0.015 + t * sw, y0 - dip * 4 * u * (1 - u), z]; };
  for (let i = 0; i < swags; i++) k.tube(Array.from({ length: 5 }, (_, j) => at(i + Math.min(0.9999, j / 4))), 0.006, { ...wire, sides: 5 });
  for (let i = 0; i <= swags; i++) { const p = at(i); k.cylinder(0.014, 0.014, 0.008, [p[0], y0 + 0.006, 0.004], { surface: 'metal', colour: 2, rot: [UP, 0, 0], sides: 10, round: 0 }).tube([[p[0], y0 + 0.006, 0.004], [p[0], y0 + 0.004, z], [p[0], y0 + 0.016, z + 0.006]], 0.0045, { surface: 'metal', colour: 2, sides: 5 }); }
  for (let i = 0, n = 0; i < swags; i++) for (let j = 0; j < per; j++, n++) {
    const [x, y] = at(i + (j + 0.5) / per);
    k.lathe([[0.0145, -0.03], [0.0155, -0.004], [0, 0.008]], [x, y, z], { ...wire, sides: 7 });
    k.lathe([[0, -0.106], [0.023, -0.097], [0.034, -0.074], [0.028, -0.048], [0.0125, -0.029]], [x, y, z], { surface: 'glow', colour: n % 2 ? 1 : 0, sides: 9 });
    k.anchor('bloom', [x, y - 0.07, z], { ...LIGHT, power: 0.7, reach: 0.4 });
  }
  k.anchor('light', [0, h * 0.4, 0.14], { ...LIGHT, power: 0.8, reach: 3 });
});

const cluster = (s: Record<string, number>) => { const w = 0.34 + 0.4 * val(s, 'spread'); return { w, d: w, h: 2.6 }; };
piece({
  id: 'cluster-pendant', name: 'Cluster of lamps', category: 'lights', mount: 'ceiling', price: 68,
  parts: ['Shades', 'Every other shade', 'Fittings'], look: look('coral', 'cream', 'sun'), ...sized(cluster),
  sliders: [{ id: 'drop', name: 'Drop', def: 0.5, low: 'High', high: 'Low' }, { id: 'spread', name: 'Spread', def: 0.5, low: 'Huddled', high: 'Roomy' }, { id: 'lamps', name: 'Lamps', def: 0.5, low: 'Three', high: 'Seven' }], tags: ['light'],
}, (k) => {
  const { w } = cluster(k.look.shape), n = 3 + Math.round(4 * k.s('lamps')), low = 1.97 - 0.58 * k.s('drop'), r = Math.min(0.1, 0.066 + 0.045 * k.s('spread')), out = w / 2 - r, plate = Math.max(0.09, out * 0.8);
  k.cylinder(plate, plate + 0.006, 0.028, [0, 2.586, 0], { surface: 'metal', colour: 2, sides: 24, round: 0.004 });
  for (let i = 0; i < n; i++) {
    // Five or fewer make a ring; beyond that one hangs in the middle, lowest of all.
    const mid = n > 5 && i === n - 1, a = (i / (n > 5 ? n - 1 : n)) * Math.PI * 2 + 0.4, x = mid ? 0 : Math.sin(a) * out, z = mid ? 0 : Math.cos(a) * out, y = low + (mid ? 0 : 0.08 + ((i * 2) % 5) * 0.075), c = i % 2 ? 1 : 0, px = x * 0.72, pz = z * 0.72, tip = y + r * 1.42;
    // Two lengths, so the slanting part does not count as a big block when corners are shaded.
    k.tube([[px, 2.575, pz], [px + (x - px) * 0.3, 2.5, pz + (z - pz) * 0.3], [x, 2.38, z]], 0.0042, { surface: 'rubber', colour: 'ink', sides: 4 }).tube([[x, 2.382, z], [x, tip, z]], 0.0042, { surface: 'rubber', colour: 'ink', sides: 4 });
    k.lathe([[0, 0.028], [0.0165, 0.004], [0.0165, -0.022]], [x, tip, z], { surface: 'metal', colour: 2, sides: 10 });
    k.lathe([[r, 0], [r * 0.97, r * 0.38], [r * 0.74, r * 0.86], [r * 0.2, r * 1.24]], [x, y, z], { surface: 'metal', colour: c, sides: 18 });
    k.lathe([[r * 0.3, r * 1.14], [r * 0.88, r * 0.5], [r, 0]], [x, y, z], { surface: 'glow', colour: 'cream', sides: 18 });
    k.geometry(new SphereGeometry(r * 0.42, 8, 5), { surface: 'glow', colour: 'cream', matrix: place([x, y + r * 0.28, z]) });
    k.anchor('bloom', [x, y, z], { ...LIGHT, power: 1, reach: 1 });
  }
  k.anchor('light', [0, low + 0.08, 0], { ...LIGHT, power: 1.1 });
});

/** Joints of the desk lamp, from the base up, with the whole thing slid along so that it stands over its own middle. */
const jointed = (s: Record<string, number>) => {
  const l = 0.17 + 0.09 * val(s, 'size'), b = 1.05 - 1.05 * val(s, 'reach'), r = 0.05 + 0.022 * val(s, 'head'), a = 0.42;
  const sx = 0, sy = 0.034, ex = -Math.sin(a) * l, ey = sy + Math.cos(a) * l, hx = ex + Math.cos(b) * l * 1.05, hy = ey + Math.sin(b) * l * 1.05;
  const min = Math.min(ex - 0.012, -0.075), max = Math.max(hx + r * 1.35, 0.075), off = -(min + max) / 2;
  return { l, r, base: sx + off, sy, e: [ex + off, ey] as const, h: [hx + off, hy] as const, w: max - min, tall: Math.max(hy + 0.05, ey + 0.012) };
};
piece({
  id: 'desk-lamp', name: 'Desk lamp', category: 'lights', mount: 'surface', price: 26,
  parts: ['Shade', 'Arms', 'Base'], look: look('teal', 'sun', 'teal'), ...sized((s) => { const j = jointed(s); return { w: j.w, d: 0.15, h: j.tall }; }),
  sliders: [{ id: 'size', name: 'Size', def: 0.4 }, { id: 'reach', name: 'Reach', def: 0.55, low: 'Folded up', high: 'Stretched out' }, { id: 'head', name: 'Shade', def: 0.4, low: 'Neat', high: 'Wide' }],
  uses: [{ id: 'study', label: 'Read under the lamp', anim: 'read', spot: { x: 0, z: 0.62 }, face: Math.PI, gives: { purpose: 9 }, minutes: 35 }], tags: ['light', 'desk'],
}, (k) => {
  const j = jointed(k.look.shape), arm = { surface: 'metal', colour: 1 } as const, dark = { surface: 'chrome', colour: 'chalk' } as const, [ex, ey] = j.e, [hx, hy] = j.h, pin = (x: number, y: number, r = 0.013) => k.cylinder(r, r, 0.042, [x, y, 0], { ...dark, rot: [UP, 0, 0], sides: 12, round: 0.003 });
  k.lathe([[0, 0], [0.072, 0], [0.075, 0.005], [0.073, 0.013], [0.055, 0.02], [0.016, 0.023], [0.013, 0.036], [0, 0.038]], [j.base, 0, 0], { surface: 'metal', colour: 2, sides: 24 });
  // Twin rods on each arm, as a balanced lamp has, and a spring between the lower pair.
  for (const z of [-0.013, 0.013]) bar(k, [j.base, j.sy, z], [ex, ey, z], 0.0045, arm, 6).tube([[ex, ey, z * 0.8], [hx, hy, z * 0.8]], 0.0045, { ...arm, sides: 6 });
  const mix = (t: number): Vec => [j.base + (ex - j.base) * t, j.sy + (ey - j.sy) * t, 0]; bar(k, mix(0.1), mix(0.55), 0.0065, dark, 7); bar(k, mix(0.55), mix(0.95), 0.002, dark, 4);
  pin(j.base, j.sy); pin(ex, ey, 0.015); pin(hx, hy, 0.011);
  const head = place([hx, hy, 0], [0, 0, 0.42]), r = j.r;
  k.lathe([[r, -0.082], [r + 0.0015, -0.079], [r * 0.93, -0.055], [r * 0.6, -0.022], [0.02, -0.006], [0.018, 0.024], [0.012, 0.031], [0, 0.032]], [0, 0, 0], { surface: 'metal', colour: 0, sides: 22, matrix: head });
  k.lathe([[0.018, -0.012], [r * 0.58, -0.026], [r * 0.9, -0.056], [r - 0.001, -0.082]], [0, 0, 0], { surface: 'glow', colour: 'cream', sides: 22, matrix: head }).sphere(0.022, [0, -0.052, 0], { surface: 'glow', colour: 'cream', matrix: head });
  k.anchor('light', [hx + 0.02, hy - 0.09, 0], { ...LIGHT, power: 0.7, reach: 2.2 });
});

const globe = (s: Record<string, number>) => { const w = 0.34 + 0.36 * val(s, 'size'); return { w, d: w, h: 2.6 }; };
piece({
  id: 'paper-globe', name: 'Paper lantern', category: 'lights', mount: 'ceiling', price: 22,
  parts: ['Paper', 'Hoops and pattern', 'Cord'], look: look('white', 'sand', 'ink'), printable: true, printSlot: 1, ...sized(globe),
  sliders: [{ id: 'drop', name: 'Drop', def: 0.45, low: 'High', high: 'Low' }, { id: 'size', name: 'Size', def: 0.5 }, { id: 'form', name: 'Form', def: 0.45, low: 'Flying saucer', high: 'Long' }], tags: ['light'],
}, (k) => {
  const { w } = globe(k.look.shape), r = w / 2, tall = r * (0.5 + 1.1 * k.s('form')), y = 2.02 - 0.45 * k.s('drop'), open = 0.32, steps = 10, a0 = Math.asin(open), line: [number, number][] = [];
  // A little squarer than a ball, the way paper pulls over hoops.
  for (let i = 0; i <= steps; i++) { const a = a0 + (i / steps) * (Math.PI - a0 * 2); line.push([r * Math.sin(a) ** 0.85, -tall * Math.cos(a)]); }
  let run = 0; const along = new Map(line.map(([p, q], i) => { if (i) run += Math.hypot(p - line[i - 1][0], q - line[i - 1][1]); return [Math.round(q * 1e4), run]; }));
  k.geometry(wrapped(line, 26, (_, q) => along.get(Math.round(q * 1e4)) ?? 0), { surface: 'glow', colour: 0, print: true, matrix: place([0, y, 0]) });
  for (const [i, [p, q]] of line.entries()) k.lathe([[p, -0.0022], [p + 0.0028, 0], [p, 0.0022]], [0, y + q, 0], { surface: 'wood', colour: 1, sides: 26, ...(i === 0 || i === steps ? { shade: -0.12 } : {}) });
  const [rim, up] = line[steps];
  k.lathe([[rim, 0], [0.02, 0.003], [0.02, -0.003]], [0, y + up - 0.003, 0], { surface: 'paper', colour: 0, shade: -0.25, sides: 20 });
  k.cylinder(0.018, 0.022, 0.05, [0, y + up, 0], { surface: 'plastic', colour: 2, sides: 10 }).cylinder(0.005, 0.005, 2.575 - y - up, [0, (2.575 + y + up) / 2, 0], { surface: 'rubber', colour: 2, sides: 5 }).cylinder(0.045, 0.05, 0.03, [0, 2.585, 0], { surface: 'plastic', colour: 2, sides: 16 });
  k.anchor('light', [0, y, 0], { ...LIGHT, power: 1.05 });
});

const trio = (s: Record<string, number>) => { const r = 0.022 + 0.014 * val(s, 'width'); return { w: r * 6 + 0.1, d: r * 4 + 0.05, h: 0.105 + 0.15 * val(s, 'height') }; };
piece({
  id: 'candle-trio', name: 'Three candles', category: 'lights', mount: 'surface', price: 10,
  parts: ['Candles', 'Holders', 'Dish'], look: look('cream', 'sun', 'slate'), ...sized(trio),
  sliders: [{ id: 'height', name: 'Height', def: 0.45, low: 'Burnt down', high: 'Brand new' }, { id: 'width', name: 'Width', def: 0.4, low: 'Dinner candles', high: 'Pillars' }, { id: 'steps', name: 'Steps', def: 0.6, low: 'Level', high: 'Stepped' }], tags: ['light'],
}, (k) => {
  const { w, d, h } = trio(k.look.shape), r = 0.022 + 0.014 * k.s('width'), tall = h - 0.068, step = k.s('steps') * 0.36, dish = place([0, 0, 0], [0, 0, 0], 'YXZ', [w / d, 1, 1]);
  k.lathe([[0, 0], [d / 2 - 0.02, 0], [d / 2, 0.012], [d / 2 - 0.003, 0.015], [d / 2 - 0.02, 0.006], [0, 0.006]], [0, 0, 0], { surface: 'ceramic', colour: 2, sides: 26, matrix: dish });
  [[-(r * 2 + 0.014), 0.006, 1], [0, -0.006, 0], [r * 2 + 0.014, 0.008, 2]].forEach(([x, z, down]) => {
    const l = tall * (1 - step * down), y = 0.02;
    k.lathe([[0, 0], [r + 0.012, 0], [r + 0.013, 0.004], [r + 0.004, 0.007], [r, 0.02]], [x, 0.005, z], { surface: 'chrome', colour: 1, sides: 14 });
    k.lathe([[r, 0], [r, l - 0.004], [r * 0.9, l], [r * 0.62, l - 0.003], [0, l - 0.005]], [x, y, z], { surface: 'paper', colour: 0, sides: 14 });
    // One run of wax down each.
    k.tube([[x + r * 0.62, y + l - 0.002, z + r * 0.62], [x + r * 0.75, y + l * 0.86, z + r * 0.75], [x + r * 0.72, y + l * (0.6 + down * 0.08), z + r * 0.72]], 0.0045, { surface: 'paper', colour: 0, shade: 0.12, sides: 5 });
    k.cylinder(0.0015, 0.0015, 0.012, [x, y + l, z], { surface: 'rubber', colour: 'soot', sides: 4 }); flame(k, [x, y + l + 0.004, z], 0.042);
  });
  k.anchor('light', [0, h, 0], { ...LIGHT, power: 0.45, reach: 1.8 });
});
