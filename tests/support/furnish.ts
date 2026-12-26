/**
 * Plain stand-ins for furniture and clothes that other areas own. Each is added only if the real one
 * is missing, so these tests use the real pieces as soon as they exist.
 */
import '@/content';
import { clothing, items, type ItemDef, type Use } from '@/data/defs';
import type { ClothingLayer } from '@/core/types';
import { look } from '@/data/palette';

const use = (id: string, label: string, anim: string, x: number, z: number, face: number, gives: Use['gives'], minutes: number, y?: number, fromChair?: boolean): Use => ({ id, label, anim, spot: { x, z, ...(y ? { y } : {}) }, face, gives, minutes, ...(fromChair === undefined ? {} : { fromChair }) });
const list: [string, string, ItemDef['category'], ItemDef['mount'], number, number, number, Use[]?][] = [
  ['armchair', 'Armchair', 'seating', 'floor', 0.95, 0.9, 0.9, [use('seat', 'Sit down', 'sit-relax', 0, 0.05, 0, { rest: 15 }, 50, 0.43)]],
  ['coffee-table', 'Coffee table', 'tables', 'floor', 1.1, 0.55, 0.42], ['tv-stand', 'TV stand', 'storage', 'floor', 1.5, 0.42, 0.5], ['tv', 'Television', 'fun', 'surface', 1.1, 0.2, 0.7],
  ['counter', 'Counter', 'kitchen', 'floor', 0.9, 0.62, 0.92], ['cooker', 'Cooker', 'kitchen', 'floor', 0.6, 0.62, 0.92, [use('cook', 'Cook something', 'cook', 0, 0.62, Math.PI, { purpose: 16 }, 25)]],
  ['counter-sink', 'Sink', 'kitchen', 'floor', 0.9, 0.62, 0.92, [use('wash-up', 'Wash up', 'wash', 0, 0.62, Math.PI, { purpose: 6 }, 10)]], ['fridge', 'Fridge', 'kitchen', 'floor', 0.75, 0.7, 1.8],
  ['dining-table', 'Dining table', 'tables', 'floor', 1.7, 0.9, 0.74], ['dining-chair', 'Dining chair', 'seating', 'floor', 0.45, 0.48, 0.9, [use('seat', 'Sit at the table', 'sit', 0, 0.02, 0, { rest: 8 }, 30, 0.45)]],
  ['bed-double', 'Double bed', 'beds', 'floor', 1.65, 2.1, 1, [use('left', 'Sleep', 'sleep', -0.4, 0, 0, { rest: 12 }, 480, 0.5, false), use('right', 'Sleep', 'sleep', 0.4, 0, 0, { rest: 12 }, 480, 0.5, false)]],
  ['nightstand', 'Bedside table', 'storage', 'floor', 0.45, 0.4, 0.52], ['bookshelf', 'Bookshelf', 'storage', 'floor', 1, 0.34, 1.9, [use('read', 'Find a book', 'read', 0, 0.55, Math.PI, { purpose: 14 }, 40)]],
  ['bath', 'Bath', 'bathroom', 'floor', 1.7, 0.8, 0.6, [use('bath', 'Have a bath', 'wash', 0, 0.7, Math.PI, { rest: 12 }, 30)]], ['basin-cabinet', 'Basin', 'bathroom', 'floor', 0.8, 0.5, 0.85, [use('wash', 'Wash', 'wash', 0, 0.55, Math.PI, {}, 8)]],
  ['toilet', 'Toilet', 'bathroom', 'floor', 0.42, 0.68, 0.8], ['desk', 'Desk', 'tables', 'floor', 1.3, 0.62, 0.74], ['desk-chair', 'Desk chair', 'seating', 'floor', 0.55, 0.55, 0.9, [use('type', 'Work at the desk', 'type', 0, 0, 0, { purpose: 16 }, 60, 0.45)]],
  ['plant-bigleaf', 'Big-leaf plant', 'plants', 'floor', 0.6, 0.6, 1.4], ['plant-spiky', 'Spiky plant', 'plants', 'floor', 0.55, 0.55, 1.1], ['planter-box', 'Planter box', 'plants', 'floor', 1.2, 0.42, 0.7, [use('tend', 'Water the flowers', 'garden', 0, 0.55, Math.PI, { purpose: 14 }, 20)]],
  ['floor-lamp', 'Floor lamp', 'lights', 'floor', 0.4, 0.4, 1.6], ['table-lamp', 'Table lamp', 'lights', 'surface', 0.25, 0.25, 0.45], ['book-mug', 'Book and mug', 'clutter', 'surface', 0.3, 0.2, 0.1], ['cooking-pot', 'Pot', 'clutter', 'surface', 0.3, 0.3, 0.2], ['flower-pot', 'Flowers', 'plants', 'surface', 0.2, 0.2, 0.3], ['laptop', 'Laptop', 'clutter', 'surface', 0.35, 0.25, 0.25],
  ['rug-plain', 'Plain rug', 'rugs', 'rug', 2.4, 1.6, 0.02], ['rug-check', 'Check rug', 'rugs', 'rug', 2.4, 1.6, 0.02], ['picture-abstract', 'Picture', 'walls', 'wall', 0.6, 0.05, 0.8], ['curtains', 'Curtains', 'walls', 'wall', 1.7, 0.12, 1.6],
];
for (const [id, name, category, mount, w, d, h, uses] of list) if (!items.has(id)) items.add({ id, name, category, mount, price: 40, parts: ['One', 'Two', 'Three'], look: look('mist', 'sun', 'bark'), size: { w, d, h }, ...(uses ? { uses } : {}), sliders: [{ id: 'width', name: 'Width', def: 0.5 }] });

const wear: [string, string, ClothingLayer][] = [['scarf-knit', 'Knitted scarf', 'scarf'], ['hat-beanie', 'Beanie', 'hat'], ['top-tee', 'Tee', 'top'], ['dress-slip', 'Slip dress', 'dress'], ['coat-reefer', 'Reefer jacket', 'coat']];
for (const [id, name, layer] of wear) if (!clothing.has(id) && !clothing.all().some((c) => c.layer === layer)) clothing.add({ id, name, layer, price: 20, parts: ['Cloth', 'Print', 'Trim'], look: look('sun', 'white', 'sun') });
