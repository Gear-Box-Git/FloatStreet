/** Stand-ins, at sensible sizes, for any piece of furniture that is not registered yet, so rules can be tested on their own. */
import '@/content';
import { items, type ItemCategory, type ItemDef } from '@/data/defs';
import { look } from '@/data/palette';

type Row = [id: string, category: ItemCategory, mount: ItemDef['mount'], w: number, d: number, h: number, top?: number];
const rows: Row[] = [
  ['armchair', 'seating', 'floor', 0.95, 0.9, 0.85], ['coffee-table', 'tables', 'floor', 1.1, 0.6, 0.42, 0.42], ['book-mug', 'clutter', 'surface', 0.35, 0.25, 0.12],
  ['tv-stand', 'storage', 'floor', 1.6, 0.42, 0.5, 0.5], ['tv', 'fun', 'surface', 1.2, 0.25, 0.75], ['plant-bigleaf', 'plants', 'floor', 0.9, 0.9, 1.25], ['plant-spiky', 'plants', 'floor', 0.95, 0.95, 0.8],
  ['floor-lamp', 'lights', 'floor', 0.4, 0.4, 1.6], ['picture-abstract', 'walls', 'wall', 0.6, 0.05, 0.8], ['curtains', 'walls', 'wall', 1.9, 0.15, 2.3], ['rug-plain', 'rugs', 'rug', 2.6, 1.8, 0.02], ['rug-check', 'rugs', 'rug', 2, 1.6, 0.02],
  ['counter', 'kitchen', 'floor', 0.9, 0.62, 0.92, 0.92], ['counter-sink', 'kitchen', 'floor', 0.9, 0.62, 0.92, 0.92], ['cooker', 'kitchen', 'floor', 0.9, 0.62, 0.92, 0.92], ['fridge', 'kitchen', 'floor', 0.75, 0.7, 1.8], ['cooking-pot', 'clutter', 'surface', 0.3, 0.3, 0.2],
  ['dining-table', 'tables', 'floor', 1.6, 0.85, 0.74, 0.74], ['dining-chair', 'seating', 'floor', 0.45, 0.45, 0.85], ['flower-pot', 'plants', 'surface', 0.25, 0.25, 0.35],
  ['bed-double', 'beds', 'floor', 1.65, 2.1, 1], ['nightstand', 'storage', 'floor', 0.45, 0.4, 0.52, 0.52], ['table-lamp', 'lights', 'surface', 0.28, 0.28, 0.45], ['bookshelf', 'storage', 'floor', 0.95, 0.32, 1.8],
  ['bath', 'bathroom', 'floor', 1.7, 0.78, 0.58], ['basin-cabinet', 'bathroom', 'floor', 0.85, 0.5, 0.88, 0.88], ['toilet', 'bathroom', 'floor', 0.45, 0.68, 0.8], ['desk', 'tables', 'floor', 1.3, 0.6, 0.74, 0.74], ['laptop', 'clutter', 'surface', 0.36, 0.28, 0.25],
  ['desk-chair', 'seating', 'floor', 0.5, 0.5, 0.85], ['planter-box', 'outdoor', 'floor', 1.2, 0.42, 0.7], ['wardrobe', 'storage', 'floor', 1.1, 0.58, 1.95], ['bench', 'seating', 'floor', 1.25, 0.45, 0.8], ['stool', 'seating', 'floor', 0.36, 0.36, 0.46],
  ['easel', 'fun', 'floor', 0.7, 0.65, 1.6], ['workbench', 'tables', 'floor', 1.5, 0.65, 0.9, 0.9], ['cot', 'beds', 'floor', 0.7, 1.3, 0.8], ['toy-box', 'storage', 'floor', 0.75, 0.45, 0.45, 0.45], ['games-table', 'fun', 'floor', 1.1, 1.1, 0.74, 0.74],
  ['potting-table', 'tables', 'floor', 1.2, 0.55, 0.85, 0.85], ['wall-shelf', 'storage', 'wall', 0.9, 0.22, 0.2, 0.05], ['coat-hooks', 'walls', 'wall', 0.7, 0.12, 0.2], ['side-table', 'tables', 'floor', 0.45, 0.45, 0.55, 0.55],
];
for (const [id, category, mount, w, d, h, top] of rows) if (!items.has(id)) items.add({
  id, name: id.replace(/-/g, ' '), category, mount, size: { w, d, h }, ...(top !== undefined ? { top } : {}), price: 40,
  parts: ['One', 'Two', 'Three'], look: look('oak', 'white', 'ink'), sliders: [{ id: 'width', name: 'Width', def: 0.5 }],
  ...(id === 'nightstand' ? { sizeFor: (s: Record<string, number>) => ({ w: 0.25 + 0.4 * (s.width ?? 0.5), d, h }) } : {}),
});
