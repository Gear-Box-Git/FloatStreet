import type { Object3D } from 'three';
import type { ArtService } from '@/art/contracts';
import type { Look } from '@/core/types';
import { look } from '@/data/palette';
import type { Prop } from './anim/clips';

/** Things people hold. The origin is where the hand grips and +y is up. */
const made = new Map<string, Object3D>();
export function makeProp(art: ArtService, id: Prop, l?: Look, k = 1): Object3D {
  const key = `${id}|${l ? l.c : ''}|${k.toFixed(2)}`, hit = made.get(key); if (hit) return hit.clone();
  const kit = art.kit(l ?? look('coral', 'cream', 'oak')), pl = { surface: 'plastic' } as const;
  switch (id) {
    case 'book': for (const s of [-1, 1]) { kit.box([0.115, 0.012, 0.165], [s * 0.056, s === 0 ? 0 : 0.012, 0], { surface: 'paper', colour: 'cream', rot: [0, 0, s * 0.2], round: 0.003 }); kit.box([0.122, 0.005, 0.175], [s * 0.059, 0.002, 0], { surface: 'fabric', colour: 'teal', rot: [0, 0, s * 0.2] }); } break;
    case 'mug': kit.lathe([[0, -0.045], [0.034, -0.045], [0.037, -0.038], [0.038, 0.045], [0.034, 0.047], [0.033, 0.03], [0, 0.03]], [0, 0, 0], { surface: 'ceramic', colour: 0 }); kit.tube([[0.036, 0.028, 0], [0.064, 0.024, 0], [0.064, -0.02, 0], [0.036, -0.026, 0]], 0.006, { surface: 'ceramic', colour: 0 }); break;
    case 'spoon': kit.tube([[0, 0.07, -0.03], [0, 0, 0], [0, -0.09, 0.05]], 0.005, { surface: 'wood', colour: 2 }); kit.sphere(0.022, [0, -0.105, 0.058], { surface: 'wood', colour: 2, squash: [1, 1.3, 0.45] }); break;
    case 'bowl': kit.lathe([[0, -0.03], [0.035, -0.03], [0.065, 0.02], [0.062, 0.022], [0.03, -0.012], [0, -0.012]], [0, 0.02, 0], { surface: 'ceramic', colour: 1 }); break;
    case 'can': kit.cylinder(0.07, 0.078, 0.15, [0, -0.13, 0.03], { ...pl, colour: 'fern', round: 0.012 }); kit.tube([[0, -0.06, -0.04], [0, 0, -0.03], [0, 0.0, 0.05], [0, -0.06, 0.09]], 0.009, { ...pl, colour: 'fern' }); kit.tube([[0, -0.18, 0.09], [0, -0.11, 0.17], [0, -0.03, 0.24]], 0.011, { ...pl, colour: 'fern' }); kit.cylinder(0.03, 0.013, 0.03, [0, -0.02, 0.25], { ...pl, colour: 'sun', rot: [0.8, 0, 0] }); break;
    case 'rod': kit.tube([[0, -0.12, -0.12], [0, 0.28, 0.28]], 0.012, { surface: 'wood', colour: 2 }); kit.tube([[0, 0.28, 0.28], [0, 0.85, 0.8], [0, 1.25, 1.35]], 0.005, { surface: 'wood', colour: 'bark' }); kit.cylinder(0.026, 0.026, 0.03, [0, 0.03, 0.09], { surface: 'metal', colour: 'pebble', rot: [0, 0, Math.PI / 2] }); kit.tube([[0, 1.25, 1.35], [0, 0.2, 1.5], [0, -1.1, 1.55]], 0.0012, { ...pl, colour: 'white' }); break;
    case 'box': kit.box([0.3, 0.2, 0.22], [0, 0.02, 0.06], { surface: 'paper', colour: 'sand', round: 0.004 }); kit.box([0.304, 0.03, 0.224], [0, 0.03, 0.06], { surface: 'paper', colour: 'cream' }); break;
    case 'spanner': kit.box([0.014, 0.16, 0.006], [0, 0.02, 0], { surface: 'metal', colour: 'pebble' }); kit.extrude([[-0.02, 0], [0.02, 0], [0.026, 0.03], [0.012, 0.045], [0.009, 0.022], [-0.009, 0.022], [-0.012, 0.045], [-0.026, 0.03]], 0.008, [0, 0.1, 0], { surface: 'metal', colour: 'pebble' }); break;
    case 'cloth': kit.cushion([0.09, 0.02, 0.09], [0, 0, 0], 0.5, { surface: 'fabric', colour: 'white' }); break;
    case 'brush': kit.cylinder(0.0035, 0.0055, 0.17, [0, 0.015, 0.02], { surface: 'wood', colour: 'oak', rot: [0.5, 0, 0], sides: 6 }); kit.cylinder(0.0065, 0.0065, 0.02, [0, 0.096, 0.064], { surface: 'metal', colour: 'pebble', rot: [0.5, 0, 0], sides: 6 }); kit.sphere(0.009, [0, 0.117, 0.076], { surface: 'fabric', colour: 'orange', squash: [0.9, 1.7, 0.9] }); break;
    case 'palette': kit.cylinder(0.1, 0.1, 0.007, [0.02, 0.03, 0.05], { surface: 'wood', colour: 'sand', round: 0.002, sides: 20 }); for (const [i, c] of ['orange', 'sun', 'lagoon', 'navy', 'white'].entries()) kit.sphere(0.015, [0.02 + Math.cos(i * 0.8 + 0.6) * 0.068, 0.036, 0.05 + Math.sin(i * 0.8 + 0.6) * 0.068], { surface: 'plastic', colour: c, squash: [1, 0.4, 1] }); break;
    // A long strip that has already gone on for longer than planned.
    case 'knitting': for (const s of [-1, 1]) { kit.tube([[s * 0.09, -0.02, 0.02], [-s * 0.05, 0.075, 0.055]], 0.0036, { surface: 'wood', colour: 'sand' }); kit.sphere(0.008, [s * 0.09, -0.02, 0.02], { surface: 'wood', colour: 'orange' }); } kit.cushion([0.12, 0.2, 0.012], [0, -0.07, 0.045], 0.3, { surface: 'fabric', colour: 'lilac' }); for (let i = 0; i < 3; i++) kit.box([0.122, 0.018, 0.014], [0, -0.02 - i * 0.055, 0.045], { surface: 'fabric', colour: i % 2 ? 'lemon' : 'orange', round: 0.004 }); break;
    case 'squeezebox': for (let i = -3; i <= 3; i++) kit.box([0.022, i % 2 ? 0.128 : 0.142, i % 2 ? 0.128 : 0.142], [i * 0.021, 0, 0], { surface: 'fabric', colour: i % 2 ? 'ink' : 'red', round: 0.004 }); for (const s of [-1, 1]) { kit.cylinder(0.083, 0.083, 0.022, [s * 0.088, 0, 0], { surface: 'wood', colour: 'walnut', rot: [0, 0, Math.PI / 2], sides: 6 }); kit.cylinder(0.05, 0.05, 0.006, [s * 0.1, 0, 0], { surface: 'metal', colour: 'sun', rot: [0, 0, Math.PI / 2], sides: 12 }); } break;
    case 'spyglass': kit.cylinder(0.017, 0.013, 0.13, [0, 0.03, 0.02], { surface: 'metal', colour: 'amber', rot: [Math.PI / 2 - 0.25, 0, 0], sides: 12 }); kit.cylinder(0.023, 0.02, 0.13, [0, 0.063, 0.145], { surface: 'wood', colour: 'walnut', rot: [Math.PI / 2 - 0.25, 0, 0], sides: 12 }); kit.cylinder(0.026, 0.026, 0.014, [0, 0.08, 0.212], { surface: 'metal', colour: 'sun', rot: [Math.PI / 2 - 0.25, 0, 0], sides: 12 }); break;
    // Eight ribs, a crook, and a colour of its owner's choosing.
    case 'umbrella': {
      const h = 0.8 * k, r = 0.5 * k, n = 8, rim = h - 0.2 * k;
      kit.tube([[0, -0.1, 0], [0, h + 0.05, 0]], 0.0075, { surface: 'metal', colour: 'pebble' }); kit.tube([[0, -0.08, 0], [0, -0.135, 0.004], [0, -0.15, 0.03], [0, -0.13, 0.055]], 0.012, { surface: 'wood', colour: 2 });
      kit.lathe([[r, rim], [r * 0.86, rim + 0.075 * k], [r * 0.6, rim + 0.145 * k], [r * 0.3, rim + 0.188 * k], [0, h], [0, h - 0.008], [r * 0.3, rim + 0.18 * k], [r * 0.6, rim + 0.137 * k], [r * 0.86, rim + 0.067 * k], [r, rim]], [0, 0, 0], { surface: 'fabric', colour: 0, sides: n });
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); kit.sphere(0.011, [s * r, rim, c * r], { surface: 'metal', colour: 'pebble' }); kit.tube([[0, h - 0.24 * k, 0], [s * r * 0.55, rim + 0.142 * k, c * r * 0.55]], 0.0032, { surface: 'metal', colour: 'pebble' }); }
      break;
    }
    case 'cane': kit.tube([[0, 0, 0], [0, -0.86 * k, 0]], 0.0105, { surface: 'wood', colour: 0 }); kit.tube([[0, -0.03, 0.012], [0, 0.0, 0.0], [0, 0.012, -0.03], [0, 0.0, -0.075]], 0.0145, { surface: 'wood', colour: 1 }); kit.cylinder(0.014, 0.017, 0.035, [0, -0.86 * k, 0], { surface: 'rubber', colour: 2 }); break;
  }
  const o = art.toObject(kit.finish().parts); made.set(key, o); return o.clone();
}
