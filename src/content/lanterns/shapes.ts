import type { Look } from '@/core/types';
import { look } from '@/data/palette';
import { lanternShapes, type LanternDef, type Pen } from '@/life/lantern/contracts';
import { block, flip, hoop, loft, place, quad, raft, raftRound, SLIDERS, stick, tris, type V3 } from '@/life/lantern/paperwork';

/** Ten lanterns for the harbour. Each is about 40 cm tall and sits on its own little raft. Glue, paper and split cane. */
const add = (id: string, name: string, about: string, tall: number, l: Look, draw: (p: Pen) => void, more: Partial<LanternDef> = {}): void =>
  lanternShapes.add({ id: `lantern-${id}`, name, about, tall, look: l, draw, parts: ['Paper', 'Print', 'Frame'], printable: true, printSlot: 1, sliders: SLIDERS, price: 0, ...more });
const TAU = Math.PI * 2, R2 = Math.SQRT2;
const ring = (n: number, f: (a: number, i: number) => void) => { for (let i = 0; i < n; i++) f((i / n) * TAU, i); };

add('box', 'Harbour box', 'Four sheets and a lid', 0.44, look('white', 'coral', 'soot'), (p) => {
  const b = 0.145, t = 0.162, y0 = 0.035, y1 = 0.39;
  raft(p, 0.35);
  p.add('paper', loft([[b * R2, y0], [t * R2, y1]], 4));
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.add('frame', stick([x * b, y0 - 0.01, z * b], [x * t, y1, z * t], 0.012));
  p.add('frame', loft([[0.182 * R2, y1], [0.182 * R2, y1 + 0.022], [0.15 * R2, y1 + 0.036], [0.085 * R2, y1 + 0.036]], 4)); p.add('frame', loft([[0.182 * R2, y1], [0.15 * R2, y1]].reverse() as [number, number][], 4));
  for (const s of [-1, 1]) p.add('frame', stick([s * 0.07, y1 + 0.03, 0], [s * 0.035, y1 + 0.09, 0], 0.01)); p.add('frame', stick([-0.035, y1 + 0.09, 0], [0.035, y1 + 0.09, 0], 0.01));
});

add('tall', 'Chimney', 'Six tall panes with a frill', 0.58, look('marigold', 'cream', 'bark'), (p) => {
  const r = 0.125, y0 = 0.05, y1 = 0.54;
  raftRound(p, 0.17);
  p.add('frame', loft([[r + 0.018, 0.018], [r + 0.018, y0], [r - 0.01, y0 + 0.012]], 6)); p.add('paper', loft([[r, y0], [r * 0.94, (y0 + y1) / 2], [r, y1]], 6));
  ring(6, (a) => { const q = a + Math.PI / 6, x = Math.sin(q), z = Math.cos(q); p.add('frame', stick([x * r, y0, z * r], [x * r * 0.94, (y0 + y1) / 2, z * r * 0.94], 0.009)); p.add('frame', stick([x * r * 0.94, (y0 + y1) / 2, z * r * 0.94], [x * r, y1, z * r], 0.009)); });
  // A frill of folded paper at the top, and a band round the waist.
  p.add('trim', loft([[r + 0.006, y1 - 0.05], [r + 0.03, y1 + 0.005], [r + 0.012, y1 + 0.03]], 12, { start: 0 }));
  p.add('frame', hoop(r * 0.955, (y0 + y1) / 2, 0.009, 6)); p.add('frame', hoop(r + 0.012, y1 + 0.03, 0.007, 12));
});

add('round', 'Full moon', 'Ribbed, and rolls if you let it', 0.42, look('cream', 'coral', 'oak'), (p) => {
  const R = 0.2, mid = 0.215, pro: [number, number][] = [];
  for (let i = 0; i <= 18; i++) { const a = -1.22 + (i / 18) * 2.44, rib = i % 2 ? 0.0065 : -0.0035; pro.push([Math.cos(a) * (R + rib), mid + Math.sin(a) * (R + rib) * 0.96]); }
  raftRound(p, 0.15); p.add('paper', loft(pro, 24, { smooth: true }), true);
  const lip = pro[0][0] + 0.008; p.add('frame', loft([[lip, 0.014], [lip + 0.006, 0.03], [lip - 0.004, 0.045]], 20, { smooth: true })); p.add('frame', loft([[lip - 0.002, mid * 2 - 0.045], [lip + 0.006, mid * 2 - 0.028], [lip - 0.014, mid * 2 - 0.016]], 20, { smooth: true }));
  for (const y of [-0.075, 0, 0.075]) p.add('trim', hoop(Math.sqrt(R * R - y * y) + 0.004, mid + y, 0.0055, 24));
});

add('star', 'Low star', 'Fell off a rigging, probably', 0.52, look('sun', 'white', 'bark'), (p) => {
  const y = 0.275, tip = (i: number): V3 => { const a = (i / 10) * TAU, r = i % 2 ? 0.115 : 0.255; return [Math.sin(a) * r, y + Math.cos(a) * r, 0]; }, front: V3[] = [], trim: V3[] = [];
  for (let i = 0; i < 10; i++) {
    const a = tip(i), b = tip(i + 1), c: V3 = [0, y, 0.1], m = (q: V3, k: number): V3 => [q[0] * k, y + (q[1] - y) * k, 0.1 * (1 - k)];
    front.push(...quad(m(b, 0.36), m(b, 1), m(a, 1), m(a, 0.36))); trim.push(c, m(b, 0.36), m(a, 0.36));
    p.add('frame', stick(a, b, 0.011));
  }
  p.add('paper', tris([...front, ...flip(front, 2)])); p.add('trim', tris([...trim, ...flip(trim, 2)]));
  raft(p, 0.26, 0.2); for (const s of [-1, 1]) p.add('frame', stick([s * 0.085, 0.01, 0], [s * 0.128, 0.09, 0], 0.013));
});

add('boat', 'Paper boat', 'One sheet, folded nine times', 0.45, look('white', 'red', 'navy'), (p) => {
  // The boat everybody can fold: a pinched hull with a tall sail of paper standing in it.
  const bow: V3 = [0.29, 0.15, 0], keel: V3 = [0.13, 0.0, 0], gun: V3 = [0.0, 0.125, 0.105], low: V3 = [0, 0, 0.055];
  const side: V3[] = [...quad(low, keel, bow, gun)], half: V3[] = [...side, ...flip(side, 0)];
  p.add('paper', tris([...half, ...flip(half, 2)]));
  const inner: V3[] = [gun, [0.2, 0.128, 0.0], [0.0, 0.085, 0.0]]; p.add('trim', tris([...inner, ...flip(inner, 0), ...flip(inner, 2), ...flip(flip(inner, 0), 2)]));
  const top: V3 = [0, 0.43, 0], sail: V3[] = [[0, 0.1, 0.075], [0.15, 0.12, 0], top]; const s2 = [...sail, ...flip(sail, 0)]; p.add('paper', tris([...s2, ...flip(s2, 2)]));
  for (const s of [-1, 1]) { p.add('frame', stick([0, 0.128, s * 0.107], [bow[0], bow[1] + 0.003, 0], 0.009)); p.add('frame', stick([0, 0.128, s * 0.107], [-bow[0], bow[1] + 0.003, 0], 0.009)); }
  p.add('frame', stick([0, 0.4, 0], [0, 0.475, 0], 0.009)); const flag: V3[] = [[0.004, 0.475, 0], [0.004, 0.435, 0], [0.075, 0.455, 0.008]]; p.add('trim', tris([...flag, ...flip(flag, 2)]));
});

add('house', 'Small house', 'For a very small tenant', 0.5, look('peach', 'white', 'ink'), (p) => {
  const w = 0.135, d = 0.105, y0 = 0.03, y1 = 0.25, top = 0.385;
  raft(p, 0.36, 0.3);
  const face: V3[] = [...quad([-w, y0, d], [w, y0, d], [w, y1, d], [-w, y1, d]), [-w, y1, d], [w, y1, d], [0, top, d]], side = quad([w, y0, d], [w, y0, -d], [w, y1, -d], [w, y1, d]);
  p.add('paper', tris([...face, ...flip(face, 2), ...side, ...flip(side, 0)]));
  const e = 0.032, roof = quad([0, top + 0.012, d + e], [w + e, y1 - 0.022, d + e], [w + e, y1 - 0.022, -d - e], [0, top + 0.012, -d - e]), under = roof.map(([x, y, z]) => [x, y - 0.012, z] as V3);
  p.add('frame', tris([...roof, ...flip(roof, 0), ...flip(under.map(([x, y, z]) => [-x, y, z] as V3), 0), ...flip(under, 0).map(([x, y, z]) => [x, y, z] as V3)]));
  for (const s of [-1, 1]) for (const t of [-1, 1]) p.add('frame', stick([0, top + 0.004, s * (d + e)], [t * (w + e), y1 - 0.03, s * (d + e)], 0.014));
  for (const s of [-1, 1]) {
    const pane = (x: number, y: number, a: number, b: number) => { p.add('trim', block([a, b, 0.006], [x, y, s * (d + 0.003)])); for (const q of [-1, 1]) { p.add('frame', block([0.007, b + 0.012, 0.01], [x + (q * a) / 2, y, s * (d + 0.004)])); p.add('frame', block([a + 0.012, 0.007, 0.01], [x, y + (q * b) / 2, s * (d + 0.004)])); } };
    pane(-s * 0.068, 0.105, 0.062, 0.14); pane(s * 0.062, 0.165, 0.07, 0.07); p.add('trim', place(loft([[0.026, -0.004], [0.026, 0.004]], 12, { close: true }), [0, 0.292, s * (d + 0.004)], [Math.PI / 2, 0, 0]));
  }
  p.add('frame', block([0.045, 0.11, 0.045], [0.075, 0.375, -0.02])); p.add('trim', block([0.03, 0.012, 0.03], [0.075, 0.436, -0.02]));
});

add('fish', 'Late herring', 'Swims with the others, slowly', 0.42, look('coral', 'cream', 'soot'), (p) => {
  const y = 0.215, N = 8, body: [number, number, number][] = [[0.235, 0.012, 0.01], [0.205, 0.062, 0.045], [0.14, 0.105, 0.072], [0.05, 0.128, 0.084], [-0.05, 0.112, 0.072], [-0.14, 0.066, 0.042], [-0.2, 0.03, 0.02]];
  const at = (k: number, i: number): V3 => { const [x, ry, rz] = body[k], a = (i / N) * TAU; return [x, y + Math.cos(a) * ry, Math.sin(a) * rz]; }, skin: V3[] = [], head: V3[] = [];
  for (let k = 0; k < body.length - 1; k++) for (let i = 0; i < N; i++) (k < 2 ? head : skin).push(...quad(at(k + 1, i), at(k + 1, i + 1), at(k, i + 1), at(k, i)));
  p.add('paper', tris(skin)); p.add('trim', tris(head));
  const fan = (pts: V3[]) => { p.add('trim', tris([...pts, ...flip(pts, 2)])); };
  const z = 0.004; fan([...quad([-0.19, y + 0.02, z], [-0.33, y + 0.125, z], [-0.285, y, z], [-0.19, y - 0.02, z]), ...quad([-0.19, y + 0.02, z], [-0.285, y, z], [-0.33, y - 0.125, z], [-0.19, y - 0.02, z])]);
  fan([...quad([0.07, y + 0.12, z], [0.0, y + 0.2, z], [-0.1, y + 0.165, z], [-0.09, y + 0.095, z])]); fan([[0.02, y - 0.12, z], [-0.08, y - 0.105, z], [-0.05, y - 0.165, z]]);
  for (const s of [-1, 1]) { p.add('frame', place(loft([[0.02, 0], [0.014, 0.012]], 10, { smooth: true, close: true }), [0.165, y + 0.026, s * 0.056], [(s * Math.PI) / 2, 0, 0])); p.add('frame', stick([s * 0.07, 0.015, 0], [s * 0.05, y - 0.1, 0], 0.013)); }
  for (const k of [2, 4]) ring(N, (_a, i) => p.add('frame', stick(at(k, i), at(k, i + 1), 0.007)));
  raft(p, 0.32, 0.2);
});

/* ---------- Learned by coming back ---------- */
const later = 'Somebody will show you, another Lantern Night.';
add('lily', 'Water lily', 'Opens when it is lit', 0.3, look('blush', 'rose', 'bottle'), (p) => {
  const petal = (n: number, r0: number, r1: number, y0: number, y1: number, w: number, start: number, role: 'paper' | 'trim') => ring(n, (a) => {
    const q = a + start, put = (r: number, y: number, s: number): V3 => [Math.sin(q) * r + Math.cos(q) * s, y, Math.cos(q) * r - Math.sin(q) * s], m = (r0 + r1) * 0.54, my = y0 + (y1 - y0) * 0.36;
    const side: V3[] = [put(r0, y0, 0), put(m, my + 0.012, w), put(m, my, 0), put(m, my, 0), put(m, my + 0.012, w), put(r1, y1, 0)], other: V3[] = [put(r0, y0, 0), put(m, my, 0), put(m, my + 0.012, -w), put(m, my, 0), put(r1, y1, 0), put(m, my + 0.012, -w)];
    const t = [...side, ...other], back: V3[] = []; for (let i = 0; i < t.length; i += 3) back.push(t[i], t[i + 2], t[i + 1]); p.add(role, tris([...t, ...back]));
  });
  p.add('frame', loft([[0.0, 0.012], [0.25, 0.014], [0.262, 0.005], [0.25, -0.004]], 14, { smooth: true }));
  petal(8, 0.05, 0.25, 0.02, 0.1, 0.066, 0, 'paper'); petal(8, 0.045, 0.2, 0.03, 0.19, 0.058, Math.PI / 8, 'paper'); petal(6, 0.03, 0.115, 0.04, 0.245, 0.045, 0.2, 'trim');
  p.add('paper', loft([[0.045, 0.03], [0.06, 0.08], [0.04, 0.13], [0.0, 0.145]], 12, { smooth: true }));
}, { locked: later });
add('lighthouse', 'Lighthouse', 'Warns off very small ships', 0.62, look('white', 'red', 'soot'), (p) => {
  const r = (y: number) => 0.125 - (y - 0.03) * 0.13, bands = [0.03, 0.13, 0.23, 0.33, 0.43];
  raftRound(p, 0.19); for (let i = 0; i < 4; i++) p.add(i % 2 ? 'trim' : 'paper', loft([[r(bands[i]), bands[i]], [r(bands[i + 1]), bands[i + 1]]], 16, { smooth: true }), true);
  p.add('frame', loft([[0.07, 0.43], [0.1, 0.44], [0.1, 0.455], [0.05, 0.455]], 16)); p.add('paper', loft([[0.052, 0.455], [0.052, 0.525]], 8)); ring(8, (a) => { p.add('frame', stick([Math.sin(a + 0.39) * 0.054, 0.455, Math.cos(a + 0.39) * 0.054], [Math.sin(a + 0.39) * 0.054, 0.53, Math.cos(a + 0.39) * 0.054], 0.007)); });
  ring(8, (a) => p.add('frame', stick([Math.sin(a) * 0.094, 0.45, Math.cos(a) * 0.094], [Math.sin(a) * 0.094, 0.49, Math.cos(a) * 0.094], 0.006))); p.add('frame', hoop(0.094, 0.49, 0.005, 16));
  p.add('trim', loft([[0.076, 0.523], [0.05, 0.56], [0.0, 0.59]], 12, { smooth: true })); p.add('frame', stick([0, 0.58, 0], [0, 0.625, 0], 0.01)); p.add('frame', block([0.045, 0.085, 0.012], [0, 0.078, 0.118]));
}, { locked: later });
add('cat', 'Harbour cat', 'Will not come when called', 0.48, look('orange', 'cream', 'soot'), (p) => {
  p.add('paper', loft([[0.115, 0.022], [0.142, 0.07], [0.132, 0.15], [0.098, 0.235], [0.066, 0.285]], 14, { smooth: true, squash: 0.86 }), true);
  p.add('paper', place(loft([[0.0, -0.088], [0.062, -0.07], [0.1, -0.02], [0.102, 0.025], [0.066, 0.07], [0.0, 0.085]], 14, { smooth: true }), [0, 0.335, 0.028], [0, 0, 0], [1.06, 0.94, 0.95]));
  for (const s of [-1, 1]) {
    const ear: V3[] = [[s * 0.022, 0.402, 0.03], [s * 0.098, 0.375, 0.03], [s * 0.082, 0.475, 0.022]], t = s > 0 ? [ear[0], ear[1], ear[2]] : [ear[1], ear[0], ear[2]]; p.add('trim', tris([...t, t[0], t[2], t[1]].map(([x, y, z]) => [x, y, z] as V3)));
    p.add('frame', place(loft([[0.0145, 0], [0.01, 0.008]], 8, { smooth: true, close: true }), [s * 0.042, 0.345, 0.118], [Math.PI / 2, 0, 0], [1, 1, 1.35]));
    for (const y of [-0.012, 0.008]) p.add('frame', stick([s * 0.03, 0.312, 0.122], [s * 0.115, 0.312 + y * 1.6, 0.1], 0.0035));
    p.add('trim', place(loft([[0.0, -0.02], [0.034, -0.008], [0.03, 0.02], [0.0, 0.03]], 10, { smooth: true }), [s * 0.05, 0.042, 0.112], [0, 0, 0], [1, 1, 1.3]));
  }
  p.add('trim', place(loft([[0.012, 0], [0.007, 0.008]], 3, { close: true }), [0, 0.322, 0.122], [Math.PI / 2, 0, 0]));
  const tail: V3[] = [[0.1, 0.045, -0.07], [0.2, 0.05, -0.03], [0.222, 0.12, 0.0], [0.19, 0.19, 0.0]]; tail.slice(1).forEach((q, i) => p.add(i === 2 ? 'trim' : 'paper', stick(tail[i], q, 0.04)));
  raftRound(p, 0.21);
}, { locked: later });
