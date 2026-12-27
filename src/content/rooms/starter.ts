import { rooms } from '@/data/defs';
import { look } from '@/data/palette';

/** The five rooms in the concept picture. x runs right, z runs forward; rot turns anticlockwise. */
const T = Math.PI / 2;
rooms.add(
  {
    id: 'living', name: 'Living room', kind: 'living', w: 5, d: 4, price: 320, open: true,
    wall: look('chalk'), wallStyle: 'paint', floor: look('oak'), floorStyle: 'plank',
    openings: [{ side: 'w', def: 'win-sash', t: 2 }, { side: 'n', def: 'win-sash', t: 2.5 }, { side: 's', def: 'win-sash', t: 2.5 }],
    furniture: [
      { def: 'rug-plain', x: 2.3, z: 2, look: look('chalk', 'pebble', 'cream') },
      { def: 'sofa-three', x: 2.5, z: 0.6, look: look('mist', 'sun', 'bark') },
      { def: 'armchair', x: 0.85, z: 1.75, rot: T * 0.75, look: look('marigold', 'sun', 'bark') },
      { def: 'coffee-table', x: 2.4, z: 1.75 }, { def: 'book-mug', x: 2.5, z: 1.75, y: 0.42, on: 3 },
      { def: 'tv-stand', x: 2.2, z: 3.35, rot: Math.PI }, { def: 'tv', x: 2.2, z: 3.35, y: 0.5, rot: Math.PI, on: 5 },
      { def: 'plant-bigleaf', x: 0.55, z: 0.55 }, { def: 'floor-lamp', x: 4.3, z: 0.5 },
      { def: 'picture-abstract', x: 0, z: 3.2, y: 1.5, wall: 'w', rot: T }, { def: 'curtains', x: 0, z: 2, y: 0, wall: 'w', rot: T, look: look('coral', 'coral', 'ink') },
    ],
  },
  {
    id: 'kitchen', name: 'Kitchen', kind: 'kitchen', w: 5, d: 4, price: 380, open: true,
    wall: look('cream'), wallStyle: 'paint', floor: look('oak'), floorStyle: 'plank',
    openings: [{ side: 'n', def: 'win-sash', t: 2.5 }, { side: 's', def: 'door-panel', t: 0.8 }, { side: 's', def: 'win-sash', t: 3 }],
    furniture: [
      { def: 'counter', x: 1.6, z: 0.32, look: look('tide', 'white', 'sun') }, { def: 'cooker', x: 2.5, z: 0.32 },
      { def: 'counter-sink', x: 3.4, z: 0.32, look: look('tide', 'white', 'sun') }, { def: 'fridge', x: 4.4, z: 0.36 },
      { def: 'cooking-pot', x: 1.6, z: 0.32, y: 0.92, on: 0, look: look('red', 'red', 'ink') },
      { def: 'dining-table', x: 2.4, z: 2.5 },
      { def: 'dining-chair', x: 1.95, z: 1.85, look: look('tide', 'tide', 'oak') }, { def: 'dining-chair', x: 2.85, z: 1.85, look: look('tide', 'tide', 'oak') },
      { def: 'dining-chair', x: 1.95, z: 3.15, rot: Math.PI, look: look('tide', 'tide', 'oak') }, { def: 'dining-chair', x: 2.85, z: 3.15, rot: Math.PI, look: look('tide', 'tide', 'oak') },
      { def: 'flower-pot', x: 2.4, z: 2.5, y: 0.74, on: 5 },
    ],
  },
  {
    id: 'bedroom', name: 'Bedroom', kind: 'bedroom', w: 4, d: 4, price: 300,
    wall: look('mist'), wallStyle: 'paint', floor: look('oak'), floorStyle: 'plank',
    openings: [{ side: 'n', def: 'win-sash', t: 2.2 }, { side: 's', def: 'win-sash', t: 2 }],
    furniture: [
      { def: 'bed-double', x: 2.2, z: 1.15, look: look('mist', 'marigold', 'oak') }, { def: 'nightstand', x: 1.05, z: 0.3 }, { def: 'nightstand', x: 3.35, z: 0.3 },
      { def: 'table-lamp', x: 1.05, z: 0.3, y: 0.52, on: 1 }, { def: 'table-lamp', x: 3.35, z: 0.3, y: 0.52, on: 2 },
      { def: 'bookshelf', x: 0.22, z: 2.3, rot: T }, { def: 'curtains', x: 2.2, z: 0, y: 0, wall: 'n', look: look('marigold', 'marigold', 'ink') },
    ],
  },
  {
    id: 'bathroom', name: 'Bathroom', kind: 'bathroom', w: 3, d: 4, price: 280,
    wall: look('#9dc6c0', 'white'), wallStyle: 'brick', floor: look('white', 'chalk'), floorStyle: 'tile',
    openings: [{ side: 'n', def: 'win-small', t: 1.5 }],
    furniture: [
      { def: 'bath', x: 1.75, z: 0.45 }, { def: 'basin-cabinet', x: 0.32, z: 1.9, rot: T, look: look('tide', 'white', 'sun') }, { def: 'toilet', x: 2.6, z: 1.9, rot: -T },
      { def: 'rug-plain', x: 1.5, z: 1.5, look: look('marigold', 'marigold', 'marigold', null, { width: 0, depth: 0 }) },
    ],
  },
  {
    id: 'study', name: 'Study', kind: 'study', w: 3, d: 4, price: 260,
    wall: look('sand'), wallStyle: 'paint', floor: look('oak'), floorStyle: 'plank',
    openings: [{ side: 'n', def: 'win-sash', t: 1.6 }],
    furniture: [
      { def: 'desk', x: 1.7, z: 0.4 }, { def: 'laptop', x: 1.7, z: 0.4, y: 0.74, on: 0 }, { def: 'desk-chair', x: 1.7, z: 1.05, rot: Math.PI, look: look('coral', 'coral', 'walnut') },
      { def: 'bookshelf', x: 0.22, z: 1.3, rot: T }, { def: 'curtains', x: 1.6, z: 0, y: 0, wall: 'n', look: look('tide', 'tide', 'ink') },
    ],
  },
);
