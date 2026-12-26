import { rooms } from '@/data/defs';
import { look } from '@/data/palette';

/** The other seven rooms. Furniture stands against the back and left walls so an opened house reads well. */
const T = Math.PI / 2;
const oak = { floor: look('oak'), floorStyle: 'plank', wallStyle: 'paint' };
rooms.add(
  {
    id: 'hall', name: 'Hallway', kind: 'hall', w: 2, d: 4, price: 160, open: true, ...oak,
    wall: look('cream'), openings: [{ side: 's', def: 'door-panel', t: 1 }],
    furniture: [
      { def: 'rug-plain', x: 1.05, z: 2.1, rot: T, look: look('brick', 'brick', 'cream', null, { width: 0.2, depth: 0 }) },
      { def: 'coat-hooks', x: 0, z: 2.9, y: 1.45, rot: T, wall: 'w', look: look('oak', 'sun', 'ink') },
      { def: 'side-table', x: 0.36, z: 0.4, look: look('white', 'oak', 'oak') }, { def: 'flower-pot', x: 0.36, z: 0.4, y: 0.55, on: 2 },
    ],
  },
  {
    id: 'dining', name: 'Dining room', kind: 'dining', w: 4, d: 4, price: 300, open: true, ...oak,
    wall: look('peach'), openings: [{ side: 'n', def: 'win-sash', t: 2 }, { side: 'w', def: 'win-sash', t: 2 }],
    furniture: [
      { def: 'rug-plain', x: 2.1, z: 2.1, look: look('cream', 'pebble', 'cream') },
      { def: 'dining-table', x: 2.1, z: 2.1, look: look('walnut', 'walnut', 'walnut') },
      { def: 'dining-chair', x: 1.65, z: 1.45, look: look('sun', 'sun', 'sun') }, { def: 'dining-chair', x: 2.55, z: 1.45, look: look('coral', 'coral', 'coral') },
      { def: 'dining-chair', x: 1.65, z: 2.75, rot: Math.PI, look: look('coral', 'coral', 'coral') }, { def: 'dining-chair', x: 2.55, z: 2.75, rot: Math.PI, look: look('sun', 'sun', 'sun') },
      { def: 'flower-pot', x: 2.1, z: 2.1, y: 0.74, on: 1 },
      { def: 'plant-bigleaf', x: 0.55, z: 0.55 }, { def: 'curtains', x: 2, z: 0, y: 0, wall: 'n', look: look('brick', 'brick', 'ink') },
    ],
  },
  {
    id: 'studio', name: 'Studio', kind: 'studio', w: 4, d: 4, price: 340, ...oak,
    wall: look('white'), openings: [{ side: 'n', def: 'win-sash', t: 1.2 }, { side: 'n', def: 'win-sash', t: 2.8 }],
    furniture: [
      { def: 'rug-check', x: 2.3, z: 2.4, look: look('blush', 'white', 'white') },
      { def: 'easel', x: 1.1, z: 1.3, rot: T * 0.5 }, { def: 'stool', x: 1.8, z: 2, rot: T * 2.5, look: look('lagoon', 'oak', 'oak') },
      { def: 'workbench', x: 3.0, z: 0.45, look: look('oak', 'white', 'slate') }, { def: 'cooking-pot', x: 2.7, z: 0.45, y: 0.9, on: 3, look: look('sun', 'sun', 'ink') },
      { def: 'bookshelf', x: 0.22, z: 3.1, rot: T, look: look('white', 'coral', 'white') },
      { def: 'plant-spiky', x: 3.55, z: 3.45 },
    ],
  },
  {
    id: 'nursery', name: 'Nursery', kind: 'nursery', w: 3, d: 4, price: 280, ...oak,
    wall: look('mint'), openings: [{ side: 'n', def: 'win-sash', t: 1.9 }],
    furniture: [
      { def: 'rug-plain', x: 1.65, z: 2.2, look: look('lemon', 'lemon', 'white', null, { width: 0, depth: 0.2 }) },
      { def: 'cot', x: 0.55, z: 0.9, rot: T, look: look('white', 'sky', 'white') }, { def: 'toy-box', x: 2.4, z: 0.4, look: look('coral', 'sun', 'white') },
      { def: 'armchair', x: 0.65, z: 3.1, rot: T, look: look('lilac', 'white', 'oak') },
      { def: 'curtains', x: 1.9, z: 0, y: 0, wall: 'n', look: look('lilac', 'lilac', 'ink') },
    ],
  },
  {
    id: 'garden', name: 'Garden room', kind: 'garden', w: 4, d: 4, price: 320, floor: look('pebble', 'chalk'), floorStyle: 'tile', wallStyle: 'paint',
    wall: look('sage'), openings: [{ side: 'n', def: 'win-sash', t: 1.1 }, { side: 'n', def: 'win-sash', t: 2.9 }, { side: 'w', def: 'win-sash', t: 2 }],
    furniture: [
      { def: 'potting-table', x: 1.5, z: 0.42 }, { def: 'flower-pot', x: 1.2, z: 0.42, y: 0.85, on: 0 },
      { def: 'planter-box', x: 0.36, z: 2, rot: T }, { def: 'plant-bigleaf', x: 3.4, z: 0.6, look: look('fern', 'bottle', 'brick') }, { def: 'plant-spiky', x: 0.45, z: 3.45 },
      { def: 'bench', x: 2.4, z: 3.35, rot: Math.PI, look: look('oak', 'fern', 'oak') },
    ],
  },
  {
    id: 'workshop', name: 'Workshop', kind: 'workshop', w: 4, d: 4, price: 300, ...oak,
    wall: look('harbour'), openings: [{ side: 'n', def: 'win-small', t: 3.1 }],
    furniture: [
      { def: 'workbench', x: 1.4, z: 0.45, look: look('oak', 'red', 'slate') }, { def: 'stool', x: 1.4, z: 1.2, look: look('red', 'slate', 'slate') },
      { def: 'wall-shelf', x: 1.4, z: 0, y: 1.5, wall: 'n', look: look('oak', 'ink', 'oak') },
      { def: 'bookshelf', x: 0.22, z: 2.4, rot: T, look: look('slate', 'sun', 'slate') }, { def: 'toy-box', x: 3.4, z: 0.4, look: look('oak', 'bark', 'ink') },
      { def: 'floor-lamp', x: 3.6, z: 3.5, look: look('sun', 'ink', 'ink') },
    ],
  },
  {
    id: 'games', name: 'Games room', kind: 'games', w: 4, d: 4, price: 340, ...oak,
    wall: look('plum'), openings: [{ side: 'w', def: 'win-sash', t: 2 }],
    furniture: [
      { def: 'rug-check', x: 2.2, z: 2.3, look: look('navy', 'sun', 'sun') },
      { def: 'games-table', x: 2.2, z: 2.3, look: look('walnut', 'bottle', 'sun') },
      { def: 'stool', x: 2.2, z: 1.45, look: look('sun', 'ink', 'ink') }, { def: 'stool', x: 2.2, z: 3.15, rot: Math.PI, look: look('coral', 'ink', 'ink') },
      { def: 'tv-stand', x: 2.2, z: 0.32 }, { def: 'tv', x: 2.2, z: 0.32, y: 0.5, on: 4 },
      { def: 'floor-lamp', x: 0.4, z: 0.4 }, { def: 'plant-spiky', x: 0.45, z: 3.5 },
    ],
  },
);
