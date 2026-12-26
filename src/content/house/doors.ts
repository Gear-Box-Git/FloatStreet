import { openingDrawers, type Kit } from '@/art/contracts';
import { openings, type OpeningDef } from '@/data/defs';
import { look } from '@/data/palette';

/** Four front doors and the plain doorway that joins rooms. Origin is the threshold, +z is outdoors. */
type Size = { w: number; h: number; wall: number };
const FRAME = { surface: 'paint', colour: 1, round: 0 } as const, LEAF = { surface: 'paint', colour: 0, round: 0 } as const;
const GLASS = { surface: 'glass', colour: 'ink', round: 0 } as const, BRASS = { surface: 'chrome', colour: 2 } as const;

/** Lining and casing. The leaf sits between them, so doors have real depth. */
function frame(k: Kit, { w, h, wall }: Size, o: typeof FRAME | { surface: 'paint'; colour: 0; round: number } = FRAME): void {
  const t = 0.1;
  for (const s of [-1, 1]) k.box([0.035, h, wall + 0.004], [s * (w / 2 - 0.0175), h / 2, 0], o);
  k.box([w - 0.07, 0.035, wall + 0.004], [0, h - 0.0175, 0], o);
  for (const f of [1, -1]) {
    const z = f * (wall / 2 + 0.014);
    for (const s of [-1, 1]) k.box([t, h, 0.036], [s * (w / 2 + t / 2 - 0.025), h / 2, z], o);
    k.box([w + t * 2 - 0.02, t + 0.03, 0.048], [0, h + t / 2 - 0.01, z], o);
  }
}
/** Raised panel, both sides. */
const panel = (k: Kit, w: number, h: number, x: number, y: number): void => {
  k.box([w, h, 0.058], [x, y, 0], { ...LEAF, shade: -0.16 }); k.box([w - 0.05, h - 0.05, 0.064], [x, y, 0], LEAF);
};
const pane = (k: Kit, w: number, h: number, x: number, y: number): void => {
  k.box([w + 0.06, h + 0.06, 0.066], [x, y, 0], { ...LEAF, shade: -0.08 }); k.box([w, h, 0.072], [x, y, 0], GLASS);
};
function knob(k: Kit, x: number, y: number): void {
  for (const f of [1, -1]) {
    k.cylinder(0.034, 0.034, 0.012, [x, y, f * 0.032], { ...BRASS, rot: [Math.PI / 2, 0, 0], sides: 14 });
    k.cylinder(0.012, 0.012, 0.045, [x, y, f * 0.052], { ...BRASS, rot: [Math.PI / 2, 0, 0], sides: 8 });
    k.lathe([[0, -0.032], [0.022, -0.026], [0.034, -0.006], [0.034, 0.008], [0.02, 0.028], [0, 0.032]], [x, y, f * 0.088], { ...BRASS, rot: [Math.PI / 2, 0, 0], sides: 14 });
  }
}
const add = (d: Omit<OpeningDef, 'kind' | 'parts' | 'price' | 'sill' | 'h'> & Partial<OpeningDef>, draw: (k: Kit, s: Size) => void): void => {
  openings.add({ kind: 'door', price: 40, h: 2.1, sill: 0, parts: ['Door', 'Frame', 'Knob'], ...d });
  openingDrawers.add({ id: d.id, draw });
};

add({ id: 'door-panel', name: 'Panel door', w: 0.95, look: look('orange', 'white', 'sun') }, (k, s) => {
  frame(k, s);
  const w = s.w - 0.08, h = s.h - 0.05;
  k.box([w, h, 0.05], [0, h / 2 + 0.012, 0], LEAF);
  pane(k, 0.36, 0.44, 0, 1.55);
  for (const x of [-1, 1]) panel(k, 0.31, 0.74, x * 0.195, 0.6);
  knob(k, w / 2 - 0.08, 1.02);
});
add({ id: 'door-half', name: 'Stable door', w: 0.95, price: 48, look: look('tide', 'white', 'sun') }, (k, s) => {
  frame(k, s);
  const w = s.w - 0.08;
  k.box([w, 1.02, 0.05], [0, 0.525, 0], LEAF); k.box([w, 0.98, 0.05], [0, 1.545, 0], LEAF);
  k.box([w - 0.01, 0.05, 0.1], [0, 1.06, 0.03], LEAF);
  for (const f of [1, -1]) {
    // Ledges and a brace on the lower half, four panes above.
    for (const y of [0.14, 0.9]) k.box([w - 0.1, 0.1, 0.02], [0, y, f * 0.032], LEAF);
    k.box([0.98, 0.085, 0.018], [0, 0.52, f * 0.031], { ...LEAF, rot: [0, 0, f * 0.72] });
    for (let i = 1; i < 6; i++) k.box([0.008, 0.98, 0.004], [-w / 2 + (w * i) / 6, 0.525, f * 0.026], { ...LEAF, shade: -0.4 });
  }
  k.box([w - 0.22, 0.72, 0.066], [0, 1.58, 0], GLASS);
  k.box([0.03, 0.72, 0.074], [0, 1.58, 0], LEAF); k.box([w - 0.22, 0.03, 0.074], [0, 1.58, 0], LEAF);
  knob(k, w / 2 - 0.07, 0.86);
});
add({ id: 'door-garden', name: 'Garden doors', w: 1.6, price: 70, look: look('white', 'white', 'sun') }, (k, s) => {
  frame(k, s);
  const w = (s.w - 0.08) / 2, h = s.h - 0.05;
  for (const x of [-1, 1]) {
    const c = (x * w) / 2;
    k.box([w - 0.006, h, 0.05], [c, h / 2 + 0.012, 0], LEAF);
    k.box([w - 0.2, h - 0.42, 0.06], [c, h / 2 + 0.12, 0], GLASS);
    for (let i = 1; i < 4; i++) k.box([w - 0.2, 0.026, 0.07], [c, 0.33 + ((h - 0.42) * i) / 4, 0], LEAF);
    k.box([0.026, h - 0.42, 0.07], [c, h / 2 + 0.12, 0], LEAF);
    knob(k, x * 0.075, 1.02);
  }
});
add({ id: 'door-porthole', name: 'Porthole door', w: 0.95, price: 55, look: look('navy', 'white', 'sun') }, (k, s) => {
  frame(k, s);
  const w = s.w - 0.08, h = s.h - 0.05;
  k.box([w, h, 0.05], [0, h / 2 + 0.012, 0], LEAF);
  for (const f of [1, -1]) {
    for (let i = 1; i < 6; i++) k.box([0.009, h - 0.02, 0.004], [-w / 2 + (w * i) / 6, h / 2, f * 0.026], { ...LEAF, shade: -0.45 });
    k.lathe([[0.245, 0], [0.235, 0.036], [0.195, 0.042], [0.17, 0.03], [0.17, 0]], [0, 1.52, f * 0.024], { ...BRASS, rot: [f * Math.PI / 2, 0, 0], sides: 28 });
    k.cylinder(0.185, 0.185, 0.01, [0, 1.52, f * 0.032], { ...GLASS, rot: [Math.PI / 2, 0, 0], sides: 28 });
    k.box([w - 0.06, 0.16, 0.012], [0, 0.12, f * 0.03], BRASS);
  }
  knob(k, w / 2 - 0.08, 1.02);
});
add({ id: 'arch', name: 'Doorway', w: 1, price: 15, parts: ['Trim', 'Trim', 'Trim'], look: look('white') }, (k, s) => frame(k, s, { surface: 'paint', colour: 0, round: 0 }));
