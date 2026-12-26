import { Group, Matrix4, type Object3D } from 'three';
import type { ArtService, Kit } from '@/art/contracts';
import { look } from '@/data/palette';
import { cloneLook } from '@/data/defs';
import { rng } from '@/core/util';
import { lanternShapes } from './contracts';
import type { Fleet } from './fleet';
import { TABLE } from './people';
import { SLOPE, type Stage } from './rules';

/** The things brought out for the evening: a low landing, the long table, and the lit houses on the far side of the water. */
const PLANKS = ['#c98d54', '#bd7d45', '#d49a62', '#b87a44', '#cb8a4c'];
const build = (art: ArtService, draw: (k: Kit) => void): Object3D => { const k = art.kit(look('oak', 'white', 'navy')); draw(k); const o = art.toObject(k.finish().parts); o.traverse((c) => { c.matrixAutoUpdate = false; c.updateMatrix(); }); return o; };

/** Wide boards from the quay down to a hand's breadth above the water. Gentle enough for wheels. */
function landing(k: Kit, st: Stage): void {
  const { w, tip, low } = st.landing, slope = SLOPE, z0 = st.front + 0.05, fall = Math.atan2(st.floor - low, slope), r = rng(41), long = Math.hypot(slope, st.floor - low);
  const at = (d: number): { y: number; z: number; rx: number } => (d < long ? { y: st.floor - Math.sin(fall) * d, z: z0 + Math.cos(fall) * d, rx: fall } : { y: low, z: z0 + slope + (d - long), rx: 0 });
  const all = long + (tip - z0 - slope), n = Math.round(all / 0.36), step = all / n;
  for (let i = 0; i < n; i++) { const p = at((i + 0.5) * step); k.box([w - 0.16, 0.06, step - 0.018], [st.x, p.y - 0.036 + r() * 0.004, p.z], { surface: 'wood', colour: PLANKS[Math.floor(r() * PLANKS.length)], shade: (r() - 0.5) * 0.18, round: 0, rot: [p.rx, 0, 0] }); }
  for (const s of [-1, 1]) {
    const x = st.x + s * (w / 2 - 0.03), a = at(long / 2);
    k.box([0.1, 0.13, long], [x, a.y - 0.03, a.z], { surface: 'paint', colour: '#e9e5dc', round: 0.015, rot: [fall, 0, 0] }); k.box([0.1, 0.13, tip - z0 - slope], [x, low - 0.03, (z0 + slope + tip) / 2], { surface: 'paint', colour: '#e9e5dc', round: 0.015 });
    k.box([0.12, 0.34, tip - z0 - 1.4], [x - s * 0.05, 0.1, (z0 + tip) / 2 + 0.7], { surface: 'paint', colour: '#3b2c2a', round: 0 });
  }
  k.box([w, 0.13, 0.1], [st.x, low - 0.03, tip], { surface: 'paint', colour: '#e9e5dc', round: 0.015 }); k.box([w - 0.1, 0.3, 0.08], [st.x, 0.1, tip - 0.05], { surface: 'paint', colour: '#3b2c2a', round: 0 });
}
/** A long table under a string of bulbs, with everything needed and several things not. */
export function table(k: Kit, x: number, y: number, z: number, w = TABLE.w, d = TABLE.d, h = TABLE.h): void {
  k.box([w, 0.05, d], [x, y + h - 0.025, z], { surface: 'wood', colour: '#c9763a', round: 0.015 }); k.box([w - 0.24, 0.08, d - 0.2], [x, y + h - 0.09, z], { surface: 'wood', colour: '#b0622e', round: 0 });
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.box([0.07, h - 0.05, 0.07], [x + s * (w / 2 - 0.11), y + (h - 0.05) / 2, z + t * (d / 2 - 0.1)], { surface: 'wood', colour: '#b0622e', round: 0.01 });
}
export function clutter(k: Kit, x: number, y: number, z: number): void {
  const sheet = (dx: number, dz: number, w: number, d: number, c: string, turn: number, up = 0) => k.box([w, 0.004, d], [x + dx, y + 0.004 + up, z + dz], { surface: 'paper', colour: c, round: 0, rot: [0, turn, 0] });
  // Paper in piles that were tidy at six o'clock.
  ['coral', 'marigold', 'cream', 'sky', 'blush'].forEach((c, i) => sheet(-0.42, 0.06, 0.34, 0.26, c, i * 0.09 - 0.2, i * 0.005)); ['mint', 'white', 'lilac'].forEach((c, i) => sheet(0.5, 0.16, 0.3, 0.24, c, 0.3 - i * 0.16, i * 0.005));
  sheet(0.05, 0.24, 0.2, 0.15, 'sun', 0.7); sheet(-0.75, 0.24, 0.16, 0.2, 'rose', -0.5);
  const cup = (dx: number, dz: number, c: string) => { k.lathe([[0.0, 0.004], [0.03, 0.004], [0.036, 0.02], [0.041, 0.085], [0.036, 0.085], [0.031, 0.018], [0.0, 0.018]], [x + dx, y, z + dz], { surface: 'ceramic', colour: c, sides: 16 }); k.cylinder(0.033, 0.033, 0.004, [x + dx, y + 0.068, z + dz], { surface: 'paint', colour: '#6b3a20', sides: 14 }); k.tube([[x + dx + 0.038, y + 0.07, z + dz], [x + dx + 0.066, y + 0.06, z + dz], [x + dx + 0.064, y + 0.032, z + dz], [x + dx + 0.036, y + 0.024, z + dz]], 0.006, { surface: 'ceramic', colour: c, sides: 6 }); };
  cup(-1.12, 0.1, 'white'); cup(-0.08, -0.06, 'coral'); cup(0.86, -0.12, 'marigold'); cup(1.14, 0.18, 'fern');
  // Paste, with the brush left in.
  k.lathe([[0, 0], [0.06, 0], [0.07, 0.03], [0.07, 0.1], [0.06, 0.1], [0.06, 0.03], [0, 0.03]], [x + 0.24, y, z - 0.18], { surface: 'ceramic', colour: 'harbour', sides: 18 }); k.cylinder(0.058, 0.058, 0.01, [x + 0.24, y + 0.078, z - 0.18], { surface: 'paint', colour: '#f3ead6', sides: 16 }); k.cylinder(0.006, 0.008, 0.24, [x + 0.27, y + 0.16, z - 0.2], { surface: 'wood', colour: 'oak', sides: 8, rot: [0.2, 0, -0.35] });
  // A jar of split cane.
  k.lathe([[0, 0], [0.05, 0], [0.055, 0.02], [0.055, 0.15], [0.048, 0.15], [0.048, 0.02], [0, 0.02]], [x - 0.86, y, z - 0.2], { surface: 'ceramic', colour: 'brick', sides: 16 }); for (let i = 0; i < 7; i++) k.cylinder(0.0045, 0.0045, 0.38, [x - 0.86 + Math.sin(i * 2.4) * 0.03, y + 0.2, z - 0.2 + Math.cos(i * 2.4) * 0.02], { surface: 'wood', colour: 'sand', sides: 5, rot: [Math.cos(i * 2.4) * 0.16, 0, -Math.sin(i * 2.4) * 0.2] });
  // Scissors, open, where somebody will put an elbow.
  for (const s of [-1, 1]) { const c = new Matrix4().makeRotationY(0.6 + s * 0.22).setPosition(x + 0.62, y + 0.012, z - 0.2); k.box([0.012, 0.005, 0.14], [0, 0, -0.06], { surface: 'chrome', colour: 'chalk', round: 0, matrix: c }); k.lathe([[0.018, -0.004], [0.026, 0], [0.018, 0.004], [0.018, -0.004]], [s * 0.012, 0, 0.032], { surface: 'plastic', colour: 'red', sides: 14, matrix: c }); }
}
/** The other side of the harbour: people who can see all this from their own windows. */
function across(k: Kit, st: Stage): void {
  const r = rng(17), LIT = '#ffd9a0', walls = ['#33425f', '#4d5273', '#2b3a58', '#46466a', '#3a4b69', '#565877'];
  [-31, -19.5, -9.3, -1.0, 9.6, 19.8, 31].forEach((dx, i) => {
    const x = st.x + dx + (r() - 0.5) * 2, z = st.back - 28 - r() * 7, w = 6.4 + r() * 1.6, d = 5.5, h = i % 3 === 1 ? 3.4 : 5.5, wall = walls[i % walls.length], front = z + d / 2;
    k.box([w + 3, 0.7, d + 3], [x, 0.3, z + 0.6], { surface: 'paint', colour: '#1c2436', round: 0 }); k.box([w + 3.1, 0.1, d + 3.1], [x, 0.68, z + 0.6], { surface: 'paint', colour: '#8a6248', round: 0 });
    k.box([w, h, d], [x, 0.7 + h / 2, z], { surface: 'paint', colour: wall, round: 0 });
    const roof = 1.7 + r() * 0.7, y = 0.7 + h; k.extrude([[-w / 2 - 0.35, 0], [w / 2 + 0.35, 0], [0, roof]], d + 0.5, [x, y, z], { surface: 'paint', colour: '#23263c', round: 0 });
    k.extrude([[-w / 2 + 0.1, 0.02], [w / 2 - 0.1, 0.02], [0, roof - 0.35]], 0.06, [x, y, front + 0.27], { surface: 'paint', colour: wall, round: 0 });
    const pane = (px: number, py: number, pw: number, ph: number, on = true) => { k.box([pw + 0.16, ph + 0.16, 0.05], [px, py, front + 0.02], { surface: 'paint', colour: '#c9c2c0', round: 0 }); k.box([pw, ph, 0.05], [px, py, front + 0.045], on ? { surface: 'glow', colour: LIT, round: 0 } : { surface: 'paint', colour: '#1d2236', round: 0 }); k.box([0.06, ph, 0.05], [px, py, front + 0.065], { surface: 'paint', colour: '#c9c2c0', round: 0 }); };
    for (let q = 0; q < (h > 4 ? 2 : 1); q++) for (const s of [-1, 1]) { if (q === 0 && s < 0) { k.box([1, 2.05, 0.06], [x - w * 0.24, 1.75, front + 0.03], { surface: 'paint', colour: i % 2 ? '#b8502e' : '#7a3f52', round: 0 }); continue; } pane(x + s * w * 0.24, 2.05 + q * 2.6, 1.25, 1.35, r() > 0.14); }
    if (i % 2) k.box([0.55, 1.3, 0.55], [x + w * 0.22, y + roof * 0.62, z - 0.6], { surface: 'brick', colour: '#7a4a44', round: 0 });
  });
}

/** Unlit ones waiting on the table: half finished, each somebody's idea. */
const WAITING: { style: string; dx: number; dz: number; turn: number; bare?: boolean }[] = [{ style: 'lantern-box', dx: -1.0, dz: -0.18, turn: 0.4 }, { style: 'lantern-round', dx: -0.18, dz: -0.24, turn: 1 }, { style: 'lantern-star', dx: 1.02, dz: -0.24, turn: -0.3 }];

export class Set_ {
  readonly group = new Group();
  constructor(art: ArtService, readonly st: Stage) {
    this.group.name = 'lantern night';
    this.group.add(build(art, (k) => landing(k, st)), build(art, (k) => { table(k, st.x + TABLE.x, st.floor, st.front + TABLE.z); clutter(k, st.x + TABLE.x, st.floor + TABLE.h, st.front + TABLE.z); }), build(art, (k) => across(k, st)));
    this.group.children[0].userData.pick = { kind: 'jetty', id: 'quay' };
  }
  /** The far side is only dressed for the evening's own camera. */
  far(on: boolean): void { this.group.children[2].visible = on; }
  unfinished(fleet: Fleet): void { for (const w of WAITING) { const def = lanternShapes.find(w.style); if (def) fleet.put(w.style, (looks[w.style] ??= cloneLook(def.look)), { x: this.st.x + TABLE.x + w.dx, y: this.st.floor + TABLE.h + 0.008, z: this.st.front + TABLE.z + w.dz, turn: w.turn, scale: 0.72, lit: 0 }); } }
  dispose(): void { this.group.traverse((o) => (o as { geometry?: { dispose(): void } }).geometry?.dispose()); this.group.removeFromParent(); }
}
const looks: Record<string, ReturnType<typeof cloneLook>> = {};
