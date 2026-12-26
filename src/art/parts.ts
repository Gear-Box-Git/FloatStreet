import { Euler, Matrix4, Quaternion, SphereGeometry, Vector3 } from 'three';
import { rng } from '@/core/util';
import type { Kit, PartOptions } from './contracts';
import { leaf, type LeafShape } from './shapes';

/** Bits that many pieces share. */
type Vec = [number, number, number];
type Colour = PartOptions['colour'];

export const place = (at: Vec, rot: Vec = [0, 0, 0], order: 'XYZ' | 'YXZ' = 'YXZ', scale: Vec = [1, 1, 1]): Matrix4 =>
  new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...rot, order)), new Vector3(...scale));

/** Four round tapered legs under a w by d top, set in from the corners. */
export function legs(k: Kit, w: number, d: number, h: number, inset: number, r: number, colour: Colour, taper = 0.75): void {
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.cylinder(r, r * taper, h, [x * (w / 2 - inset), h / 2, z * (d / 2 - inset)], { surface: 'wood', colour, sides: r > 0.03 ? 12 : 8 });
}
/** Bar handle on a front that faces +z. */
export function handle(k: Kit, x: number, y: number, z: number, length: number, colour: Colour, upright = false): void {
  k.box(upright ? [0.014, length, 0.014] : [length, 0.014, 0.014], [x, y, z + 0.026], { surface: 'metal', colour, round: 0.005 });
  for (const s of [-1, 1]) { const o = s * (length / 2 - 0.015); k.box([0.01, 0.01, 0.026], [x + (upright ? 0 : o), y + (upright ? o : 0), z + 0.012], { surface: 'metal', colour, round: 0 }); }
}
export function knob(k: Kit, x: number, y: number, z: number, colour: Colour, r = 0.016): void {
  k.cylinder(r * 0.5, r * 0.5, 0.014, [x, y, z + 0.007], { surface: 'metal', colour, rot: [Math.PI / 2, 0, 0], sides: 6 });
  k.sphere(r, [x, y, z + 0.02], { surface: 'metal', colour, squash: [1, 1, 0.7] });
}

/** Rolled-rim flower pot with soil. Returns the height of the soil. */
export function pot(k: Kit, r: number, h: number, at: Vec, colour: Colour): number {
  const [x, y, z] = at, rim = Math.min(0.06, h * 0.2);
  // Small pots keep the outline and lose the softened lip, which nobody could see.
  k.lathe(r < 0.12 ? [[r * 0.7, 0], [r * 0.9, h - rim], [r, h - rim], [r, h], [r * 0.84, h - rim * 0.6]]
    : [[0, 0], [r * 0.68, 0], [r * 0.72, 0.008], [r * 0.9, h - rim], [r * 0.99, h - rim], [r * 1.03, h - rim * 0.5], [r * 0.98, h], [r * 0.86, h], [r * 0.83, h - rim * 0.6]], [x, y, z], { surface: 'ceramic', colour });
  k.cylinder(r * 0.85, r * 0.85, 0.01, [x, y + h - rim * 0.6, z], { surface: 'rubber', colour: '#3b2a20', round: 0, sides: 16 });
  return y + h - rim * 0.6;
}

/** A clump of rounded leaves over a mound, darker low down, with flowers on top. */
export function bush(k: Kit, o: { at: Vec; size: Vec; leaves: number; r: number; seed: number; colour: Colour; flowers?: number; flower?: Colour; full?: boolean; /** Sides per leaf; more for big plants seen close. */ sides?: number }): void {
  const rand = rng(o.seed), golden = Math.PI * (3 - Math.sqrt(5));
  const blob = new SphereGeometry(1, o.sides ?? 6, (o.sides ?? 6) > 6 ? 4 : 3), n = new Vector3(), up = new Vector3(0, 1, 0), q = new Quaternion();
  const spot = (i: number, of: number, out: number): { p: Vec; low: number } => {
    // Sunflower spread over the dome (or the whole ball), which avoids clumps without looking like a grid.
    const t = (i + 0.5) / of, y = o.full ? 1 - 1.75 * t : 1 - t, ring = Math.sqrt(1 - y * y), a = i * golden + rand() * 0.7;
    n.set(Math.cos(a) * ring, y, Math.sin(a) * ring);
    const j = out * (0.86 + rand() * 0.2);
    return { p: [o.at[0] + n.x * o.size[0] * j, o.at[1] + n.y * o.size[1] * j, o.at[2] + n.z * o.size[2] * j], low: 1 - (o.full ? (y + 0.75) / 1.75 : y) };
  };
  k.geometry(new SphereGeometry(1, 10, 6), { surface: 'leaf', colour: o.colour, shade: -0.5, matrix: place(o.at, [0, 0, 0], 'YXZ', [o.size[0] * 0.86, o.size[1] * 0.86, o.size[2] * 0.86]) });
  for (let i = 0; i < o.leaves; i++) {
    const { p, low } = spot(i, o.leaves, 1), r = o.r * (0.75 + rand() * 0.5);
    q.setFromUnitVectors(up, n.set(n.x + (rand() - 0.5) * 0.9, n.y + 0.25, n.z + (rand() - 0.5) * 0.9).normalize());
    k.geometry(blob.clone(), { surface: 'leaf', colour: o.colour, shade: Math.min(0.03, -0.02 - low * 0.36 + (rand() - 0.5) * 0.2), matrix: new Matrix4().compose(new Vector3(...p), q, new Vector3(r, r * 0.55, r * 0.85)) });
  }
  for (let i = 0; i < (o.flowers ?? 0); i++) {
    const { p } = spot(i * 0.82, o.flowers!, o.full ? 1.08 : 1.2);
    k.geometry(new SphereGeometry(o.r * 0.34, 5, 3), { surface: 'paper', colour: o.flower ?? 'white', shade: rand() * 0.25, matrix: new Matrix4().makeTranslation(...p) });
  }
}

/** One leaf: `turn` is the compass direction it leans, `lean` how far from upright. */
export function blade(k: Kit, at: Vec, length: number, shape: LeafShape, turn: number, lean: number, colour: Colour, shade = 0): void {
  k.geometry(leaf(length, shape), { surface: 'leaf', colour, shade, matrix: place(at, [lean, turn, 0]) });
}

const SPINES = ['#b8402f', '#e08a2e', '#e9c04a', '#2c6e73', '#1f4468', '#6b3a78', '#f0e8d6', '#c9566b', '#3f8f6a', '#2a2f3a', '#d9632f', '#4f7fae'];
/** Books standing on a shelf from x0 to x1, spines towards +z. */
export function books(k: Kit, x0: number, x1: number, y: number, zFront: number, tall: number, deep: number, seed: number): void {
  const rand = rng(seed); let x = x0, last = -1;
  while (x < x1 - 0.02) {
    const w = 0.022 + rand() * 0.03, h = tall * (0.68 + rand() * 0.32), d = deep * (0.8 + rand() * 0.2);
    if (x + w > x1) break;
    let c = Math.floor(rand() * SPINES.length); if (c === last) c = (c + 5) % SPINES.length; last = c;
    const tip = rand() < 0.08 && x + w + h * 0.2 < x1 ? 0.18 : 0;
    k.box([w - 0.002, h, d], [x + w / 2 + (tip ? h * 0.09 : 0), y + h / 2, zFront - d / 2], { surface: 'paper', colour: SPINES[c], round: 0, rot: [0, 0, tip] });
    if (rand() < 0.4 && !tip) k.box([w, 0.012, 0.002], [x + w / 2, y + h * 0.78, zFront + 0.0005], { surface: 'paper', colour: '#f3e3b0', round: 0 });
    x += w + (tip ? h * 0.2 : 0);
  }
}
/** Swan-neck tap rising from y and reaching towards +z. */
export function tap(k: Kit, at: Vec, h: number, reach: number, colour: Colour): void {
  const [x, y, z] = at;
  k.cylinder(0.018, 0.022, 0.02, [x, y + 0.01, z], { surface: 'chrome', colour, sides: 10 });
  k.tube([[x, y, z], [x, y + h * 0.75, z], [x, y + h, z + reach * 0.35], [x, y + h * 0.95, z + reach * 0.85], [x, y + h * 0.78, z + reach]], 0.011, { surface: 'chrome', colour, sides: 7 });
}
