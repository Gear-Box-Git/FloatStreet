import { items } from '@/data/defs';
import { look } from '@/data/palette';
import { itemDrawers } from '@/art/contracts';

/** The pattern for a piece of furniture: data first, then a drawer under the same id. */
items.add({
  id: 'sofa-three', name: 'Three-seat sofa', category: 'seating', mount: 'floor', price: 140,
  parts: ['Fabric', 'Cushions', 'Legs'], look: look('mist', 'sun', 'bark'), printable: true, printSlot: 1,
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'back', name: 'Back height', def: 0.5 }],
  size: { w: 2.2, d: 0.95, h: 0.85 },
  sizeFor: (s) => ({ w: 1.9 + 0.6 * (s.width ?? 0.5), d: 0.95, h: 0.75 + 0.2 * (s.back ?? 0.5) }),
  uses: [-0.6, 0, 0.6].map((x, i) => ({ id: `seat${i}`, label: 'Sit down', anim: 'sit-relax', spot: { x, z: 0.1, y: 0.43 }, face: 0, gives: { rest: 14 }, minutes: 60 })),
  tags: ['sofa', 'soft'],
});
itemDrawers.add({
  id: 'sofa-three',
  draw(k) {
    const w = 1.9 + 0.6 * k.s('width'), hb = 0.75 + 0.2 * k.s('back'), f = { surface: 'fabric', colour: 0, print: true } as const;
    k.cushion([w - 0.1, 0.26, 0.86], [0, 0.27, 0], 0.1, { ...f, round: 0.06 });
    k.cushion([w - 0.2, hb - 0.2, 0.26], [0, 0.2 + (hb - 0.2) / 2, -0.32], 0.25, { ...f, round: 0.11 });
    for (const s of [-1, 1]) k.cushion([0.24, 0.46, 0.88], [s * (w / 2 - 0.12), 0.38, 0.01], 0.2, { ...f, round: 0.1 });
    const seat = (w - 0.5) / 2;
    for (const s of [-1, 1]) k.cushion([seat - 0.01, 0.17, 0.62], [s * seat / 2, 0.45, 0.1], 0.45, { ...f, round: 0.06, shade: 0.04 });
    k.cushion([0.36, 0.36, 0.13], [-w / 2 + 0.44, 0.68, -0.08], 0.9, { surface: 'fabric', colour: 'cream', rot: [-0.3, 0.25, 0.08] });
    k.cushion([0.36, 0.36, 0.13], [w / 2 - 0.44, 0.68, -0.08], 0.9, { surface: 'fabric', colour: 1, rot: [-0.3, -0.25, -0.06] });
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.cylinder(0.032, 0.022, 0.15, [x * (w / 2 - 0.15), 0.075, z * 0.33], { surface: 'wood', colour: 2 });
  },
});
