import { items, type ItemDef } from '@/data/defs';
import { itemDrawers, type Kit } from './contracts';

type Shape = Record<string, number>;
/** Register a piece of furniture: what it is, then how to draw it. Sliders left out of a shape count as their defaults everywhere. */
export function piece(def: ItemDef, draw: (k: Kit) => void): void {
  const rest = Object.fromEntries((def.sliders ?? []).map((s) => [s.id, s.def])), f = def.sizeFor;
  if (f) { def.sizeFor = (s) => f({ ...rest, ...s }); def.size = def.sizeFor({}); }
  items.add(def); itemDrawers.add({ id: def.id, draw });
}

/** Slider value from a shape. */
export const val = (s: Shape, id: string): number => s[id] ?? 0.5;
/** Footprint that follows the sliders. `piece` works out the default size from the same sum, so the two never drift apart. */
export function sized(f: (s: Shape) => { w: number; d: number; h: number }) { return { size: { w: 0, d: 0, h: 0 }, sizeFor: f }; }
