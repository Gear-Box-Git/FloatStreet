import type { BufferGeometry } from 'three';
import type { Resident } from '@/core/types';
import { buildPerson, outfitOf, type Built } from './geom/person';
import { makeRig, measure } from './geom/rig';
import { unpack } from './pack';
import type { Made, Order } from './workshop.worker';

/** Finished people are shared: a portrait and the person on the deck are the same meshes. */
export interface Shared { built: Built; simple: BufferGeometry | null; users: number }
const shelf = new Map<string, Shared>(), KEEP = 16;
export const looksKey = (r: Resident): string => JSON.stringify([r.body, r.hair, r.beard ?? 0, r.aids, outfitOf(r)]);

function store(key: string, s: Shared): void {
  shelf.delete(key); shelf.set(key, s);
  for (const [k, x] of shelf) { if (shelf.size <= KEEP) break; if (x.users <= 0 && k !== key) { x.built.parts.forEach((p) => p.geometry.dispose()); x.simple?.dispose(); shelf.delete(k); } }
}
export function borrow(r: Resident, key: string): Shared {
  const s = shelf.get(key) ?? { built: buildPerson(r), simple: null, users: 0 };
  s.users++; store(key, s);
  return s;
}
export function giveBack(key: string): void { const s = shelf.get(key); if (s) s.users--; }

/*
 * Sculpting and dressing someone takes long enough to drop a dozen frames on a tablet, so a second
 * thread does it. It goes away again when nobody has needed it for a while, to give its memory back.
 */
const IDLE = 20_000;
let worker: Worker | null = null, broken = typeof Worker === 'undefined' || typeof location === 'undefined' || new URLSearchParams(location.search).has('freeze'), rest = 0;
const asked = new Map<string, Resident>();
const giveUp = (): void => { broken = true; worker?.terminate(); worker = null; asked.clear(); };

/** True when this person can be shown without a wait. Otherwise they are being made; ask again next frame. */
export function ready(r: Resident, key = looksKey(r)): boolean {
  if (broken || shelf.has(key)) return true;
  // One order per person: while a slider is moving, only the newest look matters.
  for (const who of asked.values()) if (who.id === r.id) return false;
  asked.set(key, r);
  try {
    if (!worker) {
      worker = new Worker(new URL('./workshop.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<Made>) => {
        const { key: made, parts, simple } = e.data, who = asked.get(made);
        asked.delete(made);
        if (!parts || !simple || !who) return giveUp();
        const m = measure(who.body);
        if (!shelf.has(made)) store(made, { built: { parts: parts.map((p) => ({ key: p.key, geometry: unpack(p.geometry) })), m, rig: makeRig(m) }, simple: unpack(simple), users: 0 });
        clearTimeout(rest); if (!asked.size) rest = window.setTimeout(() => { if (!asked.size) { worker?.terminate(); worker = null; } }, IDLE);
      };
      worker.onerror = giveUp;
    }
    worker.postMessage({ key, who: r } satisfies Order);
  } catch { giveUp(); return true; }
  return false;
}
/** The same, for callers with no frame loop of their own. */
export async function prepare(r: Resident): Promise<void> { const key = looksKey(r); while (!ready(r, key)) await new Promise((next) => setTimeout(next, 30)); }
