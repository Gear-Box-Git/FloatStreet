import type { Look, Recipe } from '@/core/types';
import { cloneLook, printColours, type Customisable } from '@/data/defs';
import { hexOf, PALETTE } from '@/data/palette';

/** Pure edits to a Look. Each returns a fresh one, so the store sees a clean change. */
export function withColour(look: Look, slot: 0 | 1 | 2, colour: string): Look { const l = cloneLook(look); l.c[slot] = colour; return l; }
const light = (c: string) => { const h = hexOf(c); return [1, 3, 5].reduce((s, i, k) => s + parseInt(h.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0); };
/** A print in the colour of the cloth would not show, so give it one that stands out. */
export function readable(def: Customisable, l: Look): Look {
  const { ground, ink } = printColours(def, l), slot = def.printSlot ?? 1;
  return Math.abs(light(ground) - light(ink)) > 34 ? l : withColour(l, slot, light(ground) > 120 ? 'navy' : 'cream');
}
export const withPrint = (look: Look, print: string | null): Look => ({ ...cloneLook(look), print });
export const withShape = (look: Look, id: string, value: number): Look => { const l = cloneLook(look); l.shape[id] = Math.round(value * 1000) / 1000; return l; };

/** Sets that sit well together; the first is the main cloth, then the accent, then the quiet part. */
const SETS: [string, string, string][] = [
  ['mist', 'marigold', 'bark'], ['coral', 'cream', 'walnut'], ['marigold', 'tide', 'bark'], ['tide', 'cream', 'oak'], ['harbour', 'coral', 'oak'],
  ['plum', 'blush', 'bark'], ['fern', 'lemon', 'walnut'], ['cream', 'coral', 'oak'], ['navy', 'sun', 'white'], ['sage', 'plum', 'oak'],
  ['blush', 'wine', 'walnut'], ['lagoon', 'peach', 'white'], ['sand', 'bottle', 'bark'], ['lilac', 'lemon', 'slate'], ['brick', 'sky', 'bark'],
  ['bottle', 'marigold', 'oak'], ['sky', 'red', 'white'], ['peach', 'teal', 'walnut'], ['white', 'navy', 'oak'], ['violet', 'orange', 'ink'],
];
/** `random` returns 0..1. Never hands back the colours it was given. */
export function surprise(def: Customisable, look: Look, prints: string[], random: () => number): Look {
  const pool = SETS.filter((s) => s.join() !== look.c.join());
  const l = cloneLook(look);
  l.c = [...pool[Math.floor(random() * pool.length)]];
  l.print = def.printable && prints.length && random() < 0.6 ? prints[Math.floor(random() * prints.length)] : null;
  // Stay away from the ends of a slider: a surprise should be pleasant.
  for (const s of def.sliders ?? []) l.shape[s.id] = Math.round((0.2 + 0.6 * random()) * 100) / 100;
  return l;
}
/** A few ready-made colourings to show as tiles beside the current one. */
export function variants(look: Look, count: number): Look[] {
  return SETS.filter((s) => s[0] !== look.c[0]).slice(0, count).map((c) => ({ ...cloneLook(look), c: [...c] }));
}

const rgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** A colour mixed by hand goes by the name of its nearest neighbour. */
function nameOf(c: string): string {
  const known = PALETTE.find((p) => p.id === c);
  if (known || !/^#[0-9a-f]{6}$/i.test(c)) return known?.name ?? 'Hand-mixed';
  const [r, g, b] = rgb(c), far = (hex: string) => { const q = rgb(hex); return Math.hypot(q[0] - r, q[1] - g, q[2] - b); };
  return [...PALETTE].sort((p, q) => far(p.hex) - far(q.hex))[0].name;
}
export function recipeName(look: Look, taken: string[]): string {
  const [a, b] = [nameOf(look.c[0]), nameOf(look.c[1])];
  const base = a === b ? `All ${a.toLowerCase()}` : `${a} and ${b.toLowerCase()}`;
  let name = base;
  for (let n = 2; taken.includes(name); n++) name = `${base} ${n}`;
  return name;
}
/** A recipe is a finish, so it carries colours and print, and leaves the piece's own shape alone. */
export const applyRecipe = (def: Customisable, look: Look, r: Recipe): Look => ({ c: [...r.look.c], print: def.printable ? r.look.print : null, shape: { ...look.shape } });
export const sameLook = (a: Look, b: Look): boolean => a.c.join() === b.c.join() && a.print === b.print;

/* Hue, strength and lightness (all 0..1) for hand-mixed colours. */
export function hslToHex(h: number, s: number, l: number): string {
  const f = (n: number) => { const k = (n + h * 12) % 12, v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(v * 255).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
}
export function hexToHsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = (hi + lo) / 2, d = hi - lo;
  if (!d) return [0, 0, l];
  const h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, d / (1 - Math.abs(2 * l - 1)), l];
}
