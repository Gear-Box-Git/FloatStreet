import { BERTHS, WALKWAYS, type Walkway } from './berths';

/**
 * What stands where on the jetties, as data: harbour.ts draws it, and people and cats use it to know
 * where they may sit and what to walk round.
 */
export interface Bench { x: number; z: number; /** Faces the back of the harbour, rather than the open water. */ back: boolean }
const quay = WALKWAYS.find((w) => w.id === 'quay')!, north = quay.z0, south = quay.z1;
export const BENCHES: readonly Bench[] = [
  { x: -60.6, z: north + 1.1, back: false }, { x: -27.3, z: north + 1.05, back: false },
  // Either side of where Lantern Night gathers.
  { x: -16.2, z: north + 0.75, back: false }, { x: -8.6, z: north + 0.75, back: false },
  { x: -47, z: south - 0.75, back: true }, { x: 9.5, z: south - 0.75, back: true }, { x: 28, z: south - 0.75, back: true },
];
/** Stretches of the quay's edges that are full of planters, pots and stalls. */
const FULL = { north: [[-64, -26], [-17.4, -15], [-9.8, -7.4], [2.4, 17]], south: [[-50.4, -43.6], [-37.4, -30], [6.4, 15.4], [26.6, 29.4]] };
/** Is this stretch of the quay's edge clear of things to trip over? */
export const clearEdge = (x: number, side: keyof typeof FULL, room = 0.4): boolean => FULL[side].every(([a, b]) => x < a - room || x > b + room);

const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
type Row = [x: number, z: number][];
/** Rows of poles with bulbs strung between them. */
export function poles(w: Walkway): Row[] {
  if (w.id === 'main') return [steps(14.2, w.z0, 6).map((z) => [w.x1 - 0.12, z])];
  if (w.id === 'west') return [steps(w.z1 - 0.6, w.z0, 3).map((z) => [w.x0 + 0.12, z])];
  if (w.id === 'friends') return [w.x0 + 0.12, w.x1 - 0.12].map((x) => steps(w.z1 - 0.6, w.z0, 5).map((z) => [x, z]));
  if (w.id !== 'quay') return [];
  // Every ten metres, however long the quay grows.
  const xs: number[] = []; for (let x = -43 - 10 * Math.floor((-43 - w.x0 - 0.5) / 10); x < w.x1 - 0.5; x += 10) xs.push(x);
  return [w.z1 - 0.7, w.z0 + 0.7].map((z) => xs.map((x) => [x, z]));
}
/** Where a fender hangs every five metres along the quay, and whether a bollard stands beside it. */
export function fenders(w: Walkway): { x: number; side: -1 | 1; bollard: boolean }[] {
  const out: { x: number; side: -1 | 1; bollard: boolean }[] = [];
  // Counted from x = 0, so lengthening the quay never moves what is already there.
  for (const side of [-1, 1] as const) for (let x = Math.ceil((w.x0 + 0.8) / 5) * 5 - 1.5; x < w.x1; x += 5) {
    if (x < w.x0 + 0.4 || (side > 0 && WALKWAYS.some((q) => q.id !== 'quay' && x > q.x0 - 1.3 && x < q.x1 + 0.5))) continue;
    out.push({ x, side, bollard: !Object.values(BERTHS).some((b) => b.edge === 's' && side < 0 && Math.abs(b.x - x - 0.8) < 1.1) });
  }
  return out;
}
/** Poles and bollards: nobody sits or stands inside one. */
export const POSTS: readonly { x: number; z: number }[] = [
  ...WALKWAYS.flatMap((w) => poles(w).flat().map(([x, z]) => ({ x, z }))),
  ...fenders(quay).filter((f) => f.bollard).map((f) => ({ x: f.x + 0.8, z: (f.side > 0 ? south : north) - f.side * 0.35 })),
];
