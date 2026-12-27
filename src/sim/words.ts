/** Turning what someone is doing into a sentence for the HUD. */
import type { PlacedItem, Resident } from '@/core/types';
import { items, type Use } from '@/data/defs';
import { hexOf, PALETTE } from '@/data/palette';

/** Everyday words for the palette's more poetic names. */
const PLAIN: Record<string, string> = {
  coral: 'coral', marigold: 'yellow', cream: 'cream', fern: 'green', tide: 'green', mist: 'blue', harbour: 'blue', plum: 'plum', white: 'white', chalk: 'white', pebble: 'grey', slate: 'grey', ink: 'dark', soot: 'black',
  rose: 'pink', blush: 'pink', salmon: 'pink', brick: 'brick-red', red: 'red', wine: 'wine-red', peach: 'peach', orange: 'orange', amber: 'amber', sun: 'yellow', lemon: 'lemon', sand: 'sandy', oak: 'oak', walnut: 'walnut', bark: 'brown', olive: 'olive',
  sage: 'green', mint: 'mint', bottle: 'dark green', teal: 'teal', lagoon: 'turquoise', sky: 'sky-blue', blue: 'blue', navy: 'navy', lilac: 'lilac', violet: 'violet',
};
export function colourWord(colour: string): string {
  if (PLAIN[colour]) return PLAIN[colour];
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), c = rgb(hexOf(colour));
  const near = PALETTE.map((p) => ({ id: p.id, d: rgb(p.hex).reduce((n, v, i) => n + (v - c[i]) ** 2, 0) })).sort((a, b) => a.d - b.d)[0];
  return PLAIN[near.id] ?? '';
}
const NOUNS = ['sofa', 'armchair', 'chair', 'stool', 'bench', 'bed', 'lamp', 'table', 'desk', 'bath', 'shower', 'basin', 'sink', 'cooker', 'bookshelf', 'shelf', 'plant', 'planter', 'piano', 'easel', 'hammock', 'telly'];
/** "Three-seat sofa" is a sofa to anyone sitting on it. */
export function shortName(def: string): string {
  const name = (items.find(def)?.name ?? 'thing').toLowerCase();
  return NOUNS.find((n) => name.split(/[\s-]/).includes(n)) ?? name;
}
const THEIR = { she: 'her', he: 'his', they: 'their' } as const;
const COLOURED = new Set(['seating', 'beds']);

export function doingWith(r: Resident, item: PlacedItem, use: Use, anim = use.anim): string {
  const def = items.find(item.def), thing = shortName(item.def), colour = def && COLOURED.has(def.category) ? `${colourWord(item.look.c[0])} ` : '';
  const the = `the ${colour}${thing}`, their = THEIR[r.pronouns], beside = r.aids.some((a) => a.def.includes('wheelchair'));
  switch (anim) {
    case 'sit-relax': if (thing === 'bath') return 'Having a long soak';
      return beside ? `Relaxing by ${the}` : `Relaxing on ${the}`;
    case 'sit-stretch': return beside ? `Relaxing by ${the}` : `Stretched out on ${the}`;
    case 'sit-doze': return beside ? `Dozing by ${the}` : `Dozing in ${the}`;
    case 'sit': return beside ? `Pulled up to ${the}` : `Sitting on ${the}`;
    case 'sleep': return beside ? `Asleep by ${the}` : `Asleep in ${the}`;
    case 'read': return def?.category === 'seating' ? `Reading on ${the}` : `Reading by ${the}`;
    case 'cook': return 'Cooking something';
    case 'eat': return 'Eating at the table';
    case 'wash': return def?.category === 'bathroom' ? (thing === 'bath' ? 'Having a long bath' : `Washing ${their} face`) : 'Washing up';
    case 'type': return `Working at ${the}`;
    case 'garden': return `Fussing over ${the}`;
    default: return use.label;
  }
}
