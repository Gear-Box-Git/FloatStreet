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
    case 'cane': kit.tube([[0, 0, 0], [0, -0.86 * k, 0]], 0.0105, { surface: 'wood', colour: 0 }); kit.tube([[0, -0.03, 0.012], [0, 0.0, 0.0], [0, 0.012, -0.03], [0, 0.0, -0.075]], 0.0145, { surface: 'wood', colour: 1 }); kit.cylinder(0.014, 0.017, 0.035, [0, -0.86 * k, 0], { surface: 'rubber', colour: 2 }); break;
  }
  const o = art.toObject(kit.finish().parts); made.set(key, o); return o.clone();
}
