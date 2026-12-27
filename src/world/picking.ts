import { Mesh, Ray, Raycaster, Vector3, type Intersection, type Object3D } from 'three';
import type { Hit } from './contracts';

export interface PickTag { kind: Hit['kind']; id?: string; room?: string }
/** House views and actors say what they are through userData; see AREAS and world/contracts. */
interface Tagged { pick?: PickTag; pickAt?: (i: Intersection) => PickTag | null | undefined; house?: string }

const caster = new Raycaster(), found: Intersection[] = [];
const ACTOR_H = 1.72, ACTOR_R = 0.26, CAT_R = 0.2;

/**
 * First visible thing along a ray. Three's own raycast also returns hidden objects, so this walks
 * the tree itself. People are picked by a capsule: testing a skinned body triangle by triangle is
 * slow, and fingers are wide. `slack` is the world size of a fingertip per metre of distance.
 * Without `people` the ray goes straight through them.
 */
export function pickAlong(ray: Ray, roots: Object3D[], slack = 0, people = true): { hit: Intersection; tag: PickTag; house?: string } | null {
  caster.ray.copy(ray); found.length = 0;
  let person: { distance: number; tag: PickTag; house?: string; point: Vector3 } | null = null;
  const walk = (o: Object3D, house: string | undefined) => {
    if (!o.visible) return;
    const data = o.userData as Tagged, home = data.house ?? house;
    if (data.pick?.kind === 'actor' || data.pick?.kind === 'cat') {
      const p = people && capsule(ray, o, slack);
      if (p && (!person || p.distance < person.distance)) person = { ...p, tag: data.pick, house: home };
      return;
    }
    if (o instanceof Mesh && !(o.material as { isPointsMaterial?: boolean }).isPointsMaterial) o.raycast(caster, found);
    for (const c of o.children) walk(c, home);
  };
  for (const r of roots) walk(r, undefined);
  found.sort((a, b) => a.distance - b.distance);
  for (const i of found) {
    const t = tagOf(i);
    if (!t) continue;
    // Someone sitting on a sofa sinks into it a little, so people win near-ties.
    const p = person as { distance: number; tag: PickTag; house?: string; point: Vector3 } | null;
    // A cat is seen through a railing, and nobody aims for the bars.
    if (p && (p.distance < i.distance + 0.35 || (p.tag.kind === 'cat' && t.tag.kind === 'exterior' && t.tag.id === 'railing'))) break;
    return { hit: i, ...t };
  }
  const p = person as { distance: number; tag: PickTag; house?: string; point: Vector3 } | null;
  return p ? { hit: { distance: p.distance, point: p.point } as Intersection, tag: p.tag, house: p.house } : null;
}

function tagOf(i: Intersection): { tag: PickTag; house?: string } | null {
  let tag: PickTag | null | undefined, house: string | undefined;
  for (let o: Object3D | null = i.object; o; o = o.parent) {
    const d = o.userData as Tagged;
    if (!tag) tag = d.pickAt?.(i) ?? d.pick;
    if (d.house) { house = d.house; break; }
  }
  if (!tag && house) tag = { kind: 'exterior' };
  return tag ? { tag, house } : null;
}

const base = new Vector3(), top = new Vector3(), onRay = new Vector3(), onBody = new Vector3();
function capsule(ray: Ray, o: Object3D, slack: number): { distance: number; point: Vector3 } | null {
  o.updateWorldMatrix(true, false);
  const tall = (o.userData.pickHeight as number | undefined) ?? ACTOR_H, wide = (o.userData as Tagged).pick?.kind === 'cat' ? CAT_R : ACTOR_R;
  base.set(0, wide, 0).applyMatrix4(o.matrixWorld); top.set(0, tall - wide * 0.6, 0).applyMatrix4(o.matrixWorld);
  // A ray straight through the middle can come out a hair below nought, and its root would be no number at all.
  const d = Math.sqrt(Math.max(0, ray.distanceSqToSegment(base, top, onRay, onBody))), along = onRay.distanceTo(ray.origin);
  return d <= Math.max(wide, slack * along) ? { distance: along - wide, point: onBody.clone() } : null;
}
