/**
 * What a house has on its own pennant. One drawing serves the cloth in the harbour, the tiles in the
 * tray and the little house on the map card. Each fits a 100-unit square, y down.
 */
import type { House, Look } from '@/core/types';

export interface Emblem {
  id: string; name: string;
  /** Filled in the emblem's colour, then thick lines in the same colour. */
  fill: string; line?: string;
  /** Laid back over it in the colour of the cloth: shapes, then thin lines. */
  cut?: string; score?: string;
  /** And last of all, in the emblem's colour again. */
  over?: string;
}
export const LINE = 8, SCORE = 5;
const dot = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const oval = (x: number, y: number, a: number, b: number) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0Z`;
const star = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 19 : 46, a = (i * Math.PI) / 5; return `${i ? 'L' : 'M'}${(50 + r * Math.sin(a)).toFixed(1)} ${(53 - r * Math.cos(a)).toFixed(1)}`; }).join('') + 'Z';

/** Saves and friends know these by their place in the list, so only ever add to the end. There is room for 21. */
export const EMBLEMS: Emblem[] = [
  { id: 'gull', name: 'Gull', fill: 'M2 40C20 20 40 24 50 44 60 24 80 20 98 40 82 35 68 42 60 58L50 78 40 58C32 42 18 35 2 40Z' },
  { id: 'owl', name: 'Owl', fill: 'M16 6C26 14 36 16 50 16S74 14 84 6C84 18 88 26 88 40V60C88 82 70 94 50 94S12 82 12 60V40C12 26 16 18 16 6Z', cut: `${dot(32, 38, 16)}${dot(68, 38, 16)}M42 52H58L50 66Z`, over: `${dot(34, 38, 8)}${dot(66, 38, 8)}`, score: 'M34 74L40 80 46 74M54 74L60 80 66 74' },
  { id: 'anchor', name: 'Anchor', fill: dot(50, 17, 12), cut: dot(50, 17, 5), line: 'M50 28V90M30 40H70M12 60C16 80 32 90 50 90S84 80 88 60' },
  { id: 'loaf', name: 'Loaf', fill: 'M6 58C2 34 26 24 50 24S98 34 94 58C92 68 88 80 78 80H22C12 80 8 68 6 58Z', score: 'M28 36L38 56M48 32L58 54M68 35L77 54' },
  { id: 'lemon', name: 'Lemon', fill: 'M4 58C12 54 14 44 26 36 44 24 66 28 76 42 82 50 90 52 97 57 90 60 86 70 76 78 60 90 38 88 25 76 16 68 12 62 4 58ZM52 28C54 10 74 4 92 8 88 24 72 32 52 28Z', score: 'M30 58C32 50 38 45 46 43' },
  { id: 'moon', name: 'Moon', fill: 'M62 6A45 45 0 1 0 94 66 37 37 0 1 1 62 6Z' },
  { id: 'star', name: 'Star', fill: star },
  { id: 'fish', name: 'Fish', fill: 'M4 50C18 26 48 22 68 44L95 24C90 40 90 60 95 76L68 56C48 78 18 74 4 50Z', cut: dot(23, 45, 5), score: 'M38 36C46 44 46 56 38 64' },
  { id: 'crab', name: 'Crab', fill: `${oval(50, 60, 30, 21)}M30 34C14 40 6 28 10 10L22 22 32 8C42 18 40 30 30 34ZM70 34C86 40 94 28 90 10L78 22 68 8C58 18 60 30 70 34Z`, cut: `${dot(41, 54, 4)}${dot(59, 54, 4)}`, line: 'M27 32L34 48M73 32L66 48M22 62L6 58M24 72L10 82M78 62L94 58M76 72L90 82' },
  { id: 'cat', name: 'Cat', fill: 'M14 8L38 24Q50 21 62 24L86 8C90 30 90 42 88 54 84 78 68 90 50 90S16 78 12 54C10 42 10 30 14 8Z', cut: `${oval(33, 50, 6, 9)}${oval(67, 50, 6, 9)}M44 63H56L50 70Z`, score: 'M50 70V76M40 78Q46 82 50 76Q54 82 60 78' },
  { id: 'mug', name: 'Mug', fill: 'M14 40H70V76C70 86 64 92 54 92H30C20 92 14 86 14 76Z', line: 'M70 50H78C92 50 92 76 78 76H70M30 30C22 22 38 16 30 7M52 30C44 22 60 16 52 7' },
  { id: 'book', name: 'Book', fill: 'M4 22C20 14 36 16 50 26 64 16 80 14 96 22V80C80 73 64 75 50 84 36 75 20 73 4 80Z', score: 'M50 28V82M16 36Q28 33 40 40M16 52Q28 49 40 56M84 36Q72 33 60 40M84 52Q72 49 60 56' },
  { id: 'flower', name: 'Flower', fill: Array.from({ length: 6 }, (_, i) => dot(+(50 + 28 * Math.cos((i * Math.PI) / 3)).toFixed(1), +(50 + 28 * Math.sin((i * Math.PI) / 3)).toFixed(1), 18)).join('') + dot(50, 50, 24), cut: dot(50, 50, 12) },
  { id: 'boat', name: 'Boat', fill: 'M6 70H94C90 84 82 92 70 92H30C18 92 10 84 6 70ZM54 6C76 22 86 42 86 62H54ZM46 18V62H16C22 44 32 28 46 18Z' },
  { id: 'shell', name: 'Shell', fill: 'M50 90L34 88 38 78C16 70 4 54 6 38 14 34 18 30 20 22 28 22 34 18 38 10 44 14 56 14 62 10 66 18 72 22 80 22 82 30 86 34 94 38 96 54 84 70 62 78L66 88Z', score: 'M50 76V26M43 75L29 34M57 75L71 34M37 72L16 48M63 72L84 48' },
  { id: 'whale', name: 'Whale', fill: 'M6 60C6 40 26 32 46 34 62 36 70 50 80 48 84 40 78 34 70 28 80 24 86 28 88 32 90 26 94 24 99 26 98 38 96 44 92 52 88 76 66 88 42 86 20 84 6 78 6 60Z', cut: dot(24, 58, 4), score: 'M12 72Q26 80 42 72', line: 'M34 24C34 14 26 12 22 16M34 24C34 14 42 12 46 16' },
];

/** For houses that have never been given one, which is every house in an older save. */
const FIRST: Record<string, string> = { home: 'gull', 'oda-house': 'owl', 'finn-house': 'fish', 'noor-house': 'loaf', 'theo-house': 'lemon', 'wren-house': 'moon' };
const STEP = 0.05;
/** Kept as a slider value, so saves and friends' games need nothing new to carry it. */
export const emblemValue = (id: string): number => Math.round(Math.max(0, EMBLEMS.findIndex((e) => e.id === id)) * STEP * 100) / 100;
export function emblemOf(house: Pick<House, 'id' | 'exterior'>): Emblem {
  const v = house.exterior.flagLook.shape?.emblem;
  if (typeof v === 'number') return EMBLEMS[Math.round(v / STEP)] ?? EMBLEMS[0];
  // A friend's house has their name in front of its own.
  return EMBLEMS.find((e) => e.id === (FIRST[house.id.split('~').at(-1)!] ?? 'anchor')) ?? EMBLEMS[0];
}
export const withEmblem = (l: Look, id: string): Look => ({ c: [...l.c], print: l.print, shape: { ...l.shape, emblem: emblemValue(id) } });
