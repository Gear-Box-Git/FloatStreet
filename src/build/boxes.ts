/** Turned rectangles on the ground, and whether they touch. Pure maths. */
import type { Side } from '@/core/types';

/** Centre, size and turn (radians, anticlockwise from above, like three's rotation.y). */
export interface Box { x: number; z: number; w: number; d: number; rot: number }
export interface Point { x: number; z: number }

export const DIR: Record<Side, [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
export const SIDE_LIST: Side[] = ['n', 'e', 's', 'w'];
export const OPPOSITE: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };
/** Turn that makes something's front (+z) look away from a wall on this side. */
export const FACE_FROM: Record<Side, number> = { n: 0, w: Math.PI / 2, s: Math.PI, e: -Math.PI / 2 };

export const boxOf = (x: number, z: number, w: number, d: number): Box => ({ x: x + w / 2, z: z + d / 2, w, d, rot: 0 });

export function corners(b: Box): Point[] {
  const c = Math.cos(b.rot), s = Math.sin(b.rot);
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => {
    const x = (i * b.w) / 2, z = (j * b.d) / 2;
    return { x: b.x + x * c + z * s, z: b.z - x * s + z * c };
  });
}
/** Half sizes of the upright rectangle that holds the box. */
export function halfExtent(b: Pick<Box, 'w' | 'd' | 'rot'>): { x: number; z: number } {
  const c = Math.abs(Math.cos(b.rot)), s = Math.abs(Math.sin(b.rot));
  return { x: (b.w * c + b.d * s) / 2, z: (b.w * s + b.d * c) / 2 };
}
/** True when the boxes overlap by more than `slack` metres in every direction. */
export function overlaps(a: Box, b: Box, slack = 0.03): boolean {
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const rot of [a.rot, a.rot + Math.PI / 2, b.rot, b.rot + Math.PI / 2]) {
    const ax = Math.cos(rot), az = -Math.sin(rot);
    const reach = (q: Box) => {
      const c = Math.cos(q.rot), s = Math.sin(q.rot);
      return (Math.abs(ax * c - az * s) * q.w + Math.abs(ax * s + az * c) * q.d) / 2;
    };
    if (Math.abs(dx * ax + dz * az) > reach(a) + reach(b) - slack) return false;
  }
  return true;
}
export const inBox = (b: Box, p: Point, grow = 0): boolean => {
  const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = p.x - b.x, dz = p.z - b.z;
  return Math.abs(dx * c - dz * s) <= b.w / 2 + grow && Math.abs(dx * s + dz * c) <= b.d / 2 + grow;
};
/** Does the whole of `inner` lie in the upright rectangle, give or take `slack`? */
export const within = (inner: Box, area: { x: number; z: number; w: number; d: number }, slack = 0.03): boolean => {
  const h = halfExtent(inner);
  return inner.x - h.x >= area.x - slack && inner.x + h.x <= area.x + area.w + slack && inner.z - h.z >= area.z - slack && inner.z + h.z <= area.z + area.d + slack;
};
