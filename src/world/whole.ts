import { Matrix4, type Group } from 'three';
import type { ArtService, Kit } from '@/art/contracts';
import { look } from '@/data/palette';
import { Mesher } from './house/mesher';

/**
 * Draw something that stands still as one mesh, whatever it is made of. It thins out with distance,
 * and shadows and reflections only get its big pieces. `cell` splits a long thing into lengths of
 * that many metres, so the parts out of sight are skipped.
 */
export function whole(art: ArtService, draw: (k: Kit) => void, cell?: number): Group {
  const k = art.kit(look('oak', 'white', 'navy')), m = new Mesher(art, null, false, true, cell), still = new Matrix4();
  draw(k);
  for (const p of k.finish().parts) m.part(p, still);
  const g = m.finish();
  g.traverse((c) => { c.matrixAutoUpdate = false; c.updateMatrix(); });
  return g;
}
