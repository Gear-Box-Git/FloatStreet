import type { Kit } from '@/art/contracts';
import { piece, sized, val } from '@/art/piece';
import { look } from '@/data/palette';

/** Tapered fabric shade, open top and bottom, with its rims turned in. Lamps brighten it at night. */
function shade(k: Kit, rTop: number, rBottom: number, h: number, y: number, print = false): void {
  k.lathe([[rBottom - 0.006, 0], [rBottom, 0], [rTop, h], [rTop - 0.006, h], [rBottom - 0.008, 0.002]], [0, y, 0], { surface: 'glow', colour: 0, print, sides: 26 });
}
const LIGHT = { colour: '#ffd9a0', power: 1, reach: 3.5 };

piece({
  id: 'floor-lamp', name: 'Floor lamp', category: 'lights', mount: 'floor', price: 38,
  parts: ['Shade', 'Pole', 'Base'], look: look('cream', 'walnut', 'walnut'), ...sized((s) => { const w = 0.34 + 0.2 * val(s, 'shade'); return { w, d: w, h: 1.3 + 0.6 * val(s, 'height') }; }),
  sliders: [{ id: 'height', name: 'Height', def: 0.55 }, { id: 'shade', name: 'Shade', def: 0.45, low: 'Neat', high: 'Wide' }],
  uses: [{ id: 'read', label: 'Read by the lamp', anim: 'read', spot: { x: 0, z: 0.45 }, face: 0, gives: { purpose: 7, rest: 3 }, minutes: 30 }], tags: ['light'],
}, (k) => {
  const h = 1.3 + 0.6 * k.s('height'), r = 0.17 + 0.1 * k.s('shade');
  k.lathe([[0, 0], [0.145, 0], [0.15, 0.012], [0.135, 0.026], [0.04, 0.036], [0.018, 0.06]], [0, 0, 0], { surface: 'wood', colour: 2, sides: 22 });
  k.cylinder(0.013, 0.015, h - 0.2, [0, 0.04 + (h - 0.2) / 2, 0], { surface: 'wood', colour: 1, sides: 8 });
  shade(k, r * 0.6, r, 0.27, h - 0.27);
  k.sphere(0.012, [0, h + 0.0, 0], { surface: 'wood', colour: 1 });
  k.cylinder(0.006, 0.006, 0.2, [0, h - 0.1, 0], { surface: 'metal', colour: 1 });
  k.anchor('light', [0, h - 0.15, 0], LIGHT);
});

piece({
  id: 'table-lamp', name: 'Table lamp', category: 'lights', mount: 'surface', price: 22,
  parts: ['Shade', 'Stem', 'Base'], look: look('cream', 'walnut', 'walnut'), ...sized((s) => { const w = 0.2 + 0.12 * val(s, 'shade'); return { w, d: w, h: 0.34 + 0.2 * val(s, 'height') }; }),
  sliders: [{ id: 'height', name: 'Height', def: 0.4 }, { id: 'shade', name: 'Shade', def: 0.45, low: 'Neat', high: 'Wide' }, { id: 'belly', name: 'Base', def: 0.2, low: 'Slim', high: 'Round' }], tags: ['light'],
}, (k) => {
  const h = 0.34 + 0.2 * k.s('height'), r = 0.1 + 0.06 * k.s('shade'), b = 0.012 + 0.06 * k.s('belly'), sh = 0.17;
  k.cylinder(0.055, 0.06, 0.016, [0, 0.008, 0], { surface: 'wood', colour: 2, sides: 18 });
  k.lathe([[0.03, 0.014], [b, (h - sh) * 0.4], [b * 0.8, (h - sh) * 0.62], [0.011, h - sh], [0.009, h - 0.04]], [0, 0, 0], { surface: 'ceramic', colour: 1, sides: 14 });
  shade(k, r * 0.66, r, sh, h - sh);
  k.anchor('light', [0, h - 0.09, 0], { ...LIGHT, power: 0.7, reach: 2.4 });
});

/** Hangs from the ceiling, but its origin is the floor below like everything else, so y stays 0. */
piece({
  id: 'pendant-lamp', name: 'Hanging lamp', category: 'lights', mount: 'ceiling', price: 34,
  parts: ['Shade', 'Cord', 'Trim'], look: look('lagoon', 'ink', 'sun'), ...sized((s) => { const w = 0.3 + 0.3 * val(s, 'shade'); return { w, d: w, h: 2.6 }; }),
  sliders: [{ id: 'drop', name: 'Drop', def: 0.5, low: 'High', high: 'Low' }, { id: 'shade', name: 'Shade', def: 0.45, low: 'Neat', high: 'Wide' }], tags: ['light'],
}, (k) => {
  const y = 2.15 - 0.6 * k.s('drop'), r = 0.15 + 0.15 * k.s('shade');
  k.cylinder(0.045, 0.05, 0.03, [0, 2.585, 0], { surface: 'metal', colour: 2, sides: 14 });
  k.cylinder(0.005, 0.005, 2.57 - y - 0.16, [0, (2.57 + y + 0.16) / 2, 0], { surface: 'rubber', colour: 1, sides: 5 });
  k.lathe([[r - 0.008, 0], [r, 0.004], [r * 0.93, 0.05], [r * 0.6, 0.12], [0.035, 0.155], [0.028, 0.19], [0, 0.192]], [0, y, 0], { surface: 'metal', colour: 0, sides: 26 });
  k.lathe([[0, 0.15], [r * 0.55, 0.112], [r * 0.9, 0.045], [r - 0.008, 0]].map(([a, b]) => [a, b] as [number, number]), [0, y, 0], { surface: 'glow', colour: 'cream', sides: 26 });
  k.lathe([[r + 0.002, -0.004], [r + 0.004, 0.006], [r - 0.004, 0.01]], [0, y, 0], { surface: 'metal', colour: 2, sides: 26 });
  k.sphere(0.04, [0, y + 0.06, 0], { surface: 'glow', colour: 'cream' });
  k.anchor('light', [0, y + 0.02, 0], LIGHT);
});
