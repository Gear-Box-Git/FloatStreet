import type { House } from '@/core/types';
import { emblemValue } from '@/data/emblems';
import { look } from '@/data/palette';
import { BACK, Builder, dye, hang, LEFT, RIGHT } from './builder';

/**
 * The ferry bakery. Everything downstairs is really one kitchen: two ovens, long counters, and a
 * floor chosen because crumbs do not show on it. Noor lives above it, where the warm goes.
 */
const hall = { w: 2, d: 4 }, bakery = { w: 4, d: 4 }, bath = { w: 3, d: 4 }, CRUMB = look('cream', 'oak', 'brick'), unit = look('#d9b56a', 'white', 'brick'), butter = look('cream', 'cream', 'cream');
export function noorHouse(): House {
  return new Builder('noor-house', 'The Ferry Bakery', 'b6', { w: 11, d: 12, maxRooms: 9 }, {
    roof: 'roof-hip', roofLook: look('bark', 'white', 'brick', null, { chimney: 1, pitch: 0.6 }), porch: 'porch-lean', porchLook: look('bark', 'white', 'white'), siding: 'siding-board', sidingLook: look('#f0e0b9', 'white', 'white'),
    hullLook: look('navy', 'white', 'soot'), railing: 'rail-picket', railingLook: look('white', 'white', 'white'), flagLook: look('brick', 'cream', 'white', null, { emblem: emblemValue('loaf') }),
  })
    .room('hall', 'hall', 2, 5, {
      wall: butter, wallStyle: 'panel', floor: CRUMB, floorStyle: 'terrazzo', holes: [['s', 'door-half', 1.15, look('brick', 'white', 'sun')], ['w', 'win-small', 3.45]],
      things: [],
    })
    .room('kitchen', 'kitchen', 4, 5, {
      wall: butter, wallStyle: 'panel', floor: CRUMB, floorStyle: 'terrazzo', holes: [['s', 'win-sash', 1.4], ['s', 'win-sash', 3.6], ['e', 'win-sash', 1.1], ['e', 'win-sash', 2.9]],
      things: [
        ['fridge', 4.52, 0.38, 0, dye(look('cream', 'white', 'sun', null, { height: 1, width: 0.8 }))], ['counter', 3.58, 0.34, 0, dye(unit, { key: 'a' })],
        ['flower-pot', 3.4, 0.32, 0, dye(look('brick', 'sun', '#57993f'), { on: 'a' })], ['cooking-pot', 3.8, 0.34, 0, dye(look('cream', 'brick', 'brick', null, { height: 1 }), { on: 'a' })],
        // The long table where the ferry's order is rolled, cut and worried about.
        ['dining-table', 2.35, 2.15, 0, dye(look('oak', '#d9b56a', 'white', null, { length: 1, width: 0.6 }), { key: 'bench' })],
        ['cooking-pot', 1.65, 2.05, 0.2, dye(look('sun', 'cream', 'brick'), { on: 'bench' })], ['cooking-pot', 2.1, 2.3, -0.3, dye(look('white', 'white', 'brick', null, { height: 0 }), { on: 'bench' })], ['book-mug', 2.65, 2.15, 0.2, dye(look('brick', 'cream', 'cream'), { on: 'bench' })], ['kettle', 3.1, 2.1, 0.5, dye(look('brick', 'oak', 'oak'), { on: 'bench' })],
        ['stool', 1.7, 2.95, 0, dye(look('brick', 'oak', 'oak'))], ['stool', 2.4, 2.95, 0, dye(look('sun', 'oak', 'oak'))], ['stool', 3.1, 2.95, 0, dye(look('cream', 'oak', 'oak'))],
        ['pendant-lamp', 1.8, 2.15, 0, dye(look('brick', 'ink', 'sun', null, { shade: 0.2 }))], ['pendant-lamp', 2.9, 2.15, 0, dye(look('brick', 'ink', 'sun', null, { shade: 0.2 }))],
        ['plant-bigleaf', 4.5, 3.5, 0, dye(look('#4f9a48', '#3f7f3c', 'brick', null, { spread: 0.1 }))],
      ],
    })
    .room('ovens', 'dining', 2, 1, {
      wall: look('#e8cf94', 'white', 'white'), wallStyle: 'tile', floor: CRUMB, floorStyle: 'terrazzo', holes: [['n', 'win-wide', 1.9], ['w', 'win-sash', 2.6]],
      things: [
        ['counter', 0.55, 0.34, 0, dye(unit, { key: 'a' })], ['counter-sink', 1.45, 0.34, 0, dye(unit)], ['cooker', 2.35, 0.35, 0, dye(look('brick', 'soot', 'sun', null, { window: 1 }), { key: 'o1' })], ['cooker', 3.25, 0.35, 0, dye(look('brick', 'soot', 'sun', null, { window: 1 }), { key: 'o2' })],
        ['cooking-pot', 2.2, 0.35, 0, dye(look('cream', 'cream', 'brick'), { on: 'o1' })], ['kettle', 3.4, 0.33, 0.4, dye(look('cream', 'oak', 'oak'), { on: 'o2' })], ['cooking-pot', 0.42, 0.34, 0.4, dye(look('white', 'sun', 'brick', null, { height: 1 }), { on: 'a' })],
        hang(bakery, 'wall-shelf', 'n', 0.45, 1.5, look('oak', 'white', 'brick', null, { width: 0, things: 1 })), hang(bakery, 'wall-shelf', 'n', 3.45, 1.5, look('oak', 'white', 'sun', null, { width: 0.1, things: 1 })),
        hang(bakery, 'coat-hooks', 'e', 1.9, 1.45, look('oak', 'ink', 'brick')), ['bookshelf', 0.24, 1.35, RIGHT, dye(look('oak', 'cream', 'brick', null, { books: 0.2, width: 0.1 }))], ['potting-table', 0.38, 3.35, RIGHT, dye(look('oak', 'cream', '#5aa04a', null, { width: 0 }))],
        // Where the loaves cool, and where they are counted, twice.
        ['dining-table', 2.05, 2.6, 0, dye(look('oak', 'cream', 'white', null, { length: 0.3, width: 0.1 }), { key: 'cool' })], ['cooking-pot', 1.6, 2.55, 0, dye(look('brick', 'cream', 'sun', null, { height: 0 }), { on: 'cool' })], ['flower-pot', 2.05, 2.55, 0, dye(look('sun', 'white', '#57993f'), { on: 'cool' })], ['cooking-pot', 2.45, 2.62, 0.5, dye(look('cream', 'sun', 'brick', null, { height: 0 }), { on: 'cool' })],
        ['rug-plain', 2.4, 1.4, 0, dye(look('brick', 'cream', 'cream', 'check', { width: 0.35, depth: 0 }))],
      ],
    })
    .room('bath', 'bathroom', 6, 1, {
      wall: look('blush', 'white', 'white'), wallStyle: 'brick', floor: look('white', 'chalk'), floorStyle: 'tile', holes: [['n', 'win-small', 1.5], ['e', 'win-small', 2.6], ['w', 'door-panel', 3.35, look('brick', 'white', 'sun')]],
      things: [
        ['bath', 1.75, 0.46, 0, dye(look('white', '#bfe0de', 'sun', null, { bubbles: 1 }))], ['basin-cabinet', 0.33, 1.75, RIGHT, dye(look('brick', 'white', 'sun'))], ['toilet', 2.58, 1.6, LEFT, dye(look('white', 'cream', 'sun'))], hang(bath, 'mirror', 'w', 1.75, 1.3, look('sun', '#b9d0da', 'white', null, { arch: 1 })),
        ['rug-plain', 1.5, 1.5, 0, dye(look('sun', 'cream', 'white', 'daisy', { width: 0, depth: 0 }))], ['plant-spiky', 2.45, 3.45, 0, dye(look('#3aa45c', '#5cbf72', 'white', null, { spread: 0 }))],
      ],
    })
    .room('landing', 'hall', 2, 5, {
      level: 1, wall: look('cream', '#e3c887', '#e3c887'), wallStyle: 'stripe', holes: [['s', 'win-sash', 1], ['w', 'win-sash', 2]],
      things: [hang(hall, 'picture-abstract', 'n', 0.6, 1.4, look('sun', 'peach', 'brick'))],
    })
    .room('sitting', 'living', 4, 5, {
      level: 1, wall: look('peach', 'cream', 'cream'), wallStyle: 'panel', holes: [['s', 'win-sash', 1.3], ['s', 'win-sash', 3.7], ['e', 'win-sash', 1.1], ['e', 'win-sash', 2.9]],
      things: [
        ['rug-plain', 2.75, 1.95, 0, dye(look('cream', 'brick', 'brick', 'scallops', { width: 0.5, depth: 0.5 }))], ['sofa-three', 2.55, 0.62, 0, dye(look('brick', 'cream', 'bark'))], ['coffee-table', 2.65, 1.75, 0, dye(look('oak', 'oak', 'oak'), { key: 'tea' })],
        ['kettle', 2.45, 1.75, 0.5, dye(look('cream', 'oak', 'oak'), { on: 'tea' })], ['book-mug', 2.9, 1.78, 0.2, dye(look('sun', 'white', 'cream'), { on: 'tea' })], ['armchair', 4.35, 1.95, LEFT, dye(look('sun', 'white', 'bark', null, { cushion: 1 }))],
        ['floor-lamp', 4.6, 0.5, 0, dye(look('cream', 'oak', 'oak'))], hang({ w: 5, d: 4 }, 'picture-abstract', 'n', 4.0, 1.4, look('brick', 'lagoon', 'sun')), ['bookshelf', 1.0, 0.24, 0, dye(look('white', 'peach', 'brick', null, { books: 0.9, width: 0 }))],
        ['plant-bigleaf', 4.4, 3.3, 0, dye(look('#4f9a48', '#3f7f3c', 'cream', null, { spread: 0.1 }))],
      ],
    })
    .room('bed', 'bedroom', 2, 1, {
      level: 1, wall: look('cream', 'fern', 'fern'), wallStyle: 'sprig', holes: [['n', 'win-sash', 2.2], ['w', 'win-sash', 2.9]],
      things: [
        ['bed-double', 2.2, 1.14, 0, dye(look('white', 'brick', 'oak', 'daisy'))], ['nightstand', 1.02, 0.3, 0, dye(look('white', 'cream', 'sun'), { key: 'l' })], ['nightstand', 3.38, 0.3, 0, dye(look('white', 'cream', 'sun'), { key: 'r' })], ['table-lamp', 1.02, 0.3, 0, dye(look('peach', 'white', 'white'), { on: 'l' })], ['flower-pot', 3.38, 0.3, 0, dye(look('brick', 'white', '#57993f'), { on: 'r' })],
        hang(bakery, 'curtains', 'n', 2.2, 0, look('brick', 'brick', 'oak')), ['wardrobe', 0.36, 1.55, RIGHT, dye(look('white', 'cream', 'sun'))], ['rug-plain', 2.2, 2.6, 0, dye(look('blush', 'cream', 'cream', null, { width: 0.3, depth: 0.1 }))],
      ],
    })
    .room('letters', 'study', 6, 1, {
      level: 1, wall: look('sage', 'white', 'white'), wallStyle: 'panel', holes: [['n', 'win-sash', 1.5], ['e', 'win-sash', 2.4]],
      things: [
        ['desk', 1.5, 0.4, 0, dye(look('oak', 'white', 'sun'), { key: 'desk' })], ['laptop', 1.4, 0.4, 0, dye(look('cream', 'ink', 'teal'), { on: 'desk' })], ['flower-pot', 2.0, 0.35, 0, dye(look('sun', 'white', '#57993f'), { on: 'desk' })], ['desk-chair', 1.5, 1.05, BACK, dye(look('brick', 'cream', 'oak'))],
        ['bookshelf', 2.76, 1.2, LEFT, dye(look('oak', 'cream', 'sun', null, { books: 1 }))], ['rug-plain', 1.5, 2.2, 0, dye(look('sun', 'white', 'white', 'lemons', { width: 0.1, depth: 0.2 }))], ['armchair', 2.35, 3.3, -2.5, dye(look('mint', 'white', 'oak', null, { width: 0 }))],
      ],
    })
    .deck([
      ['planter-box', 5.4, 9.36, 0, dye(look('white', 'sun', '#4f9a48', null, { length: 0.6, flowers: 1 }))], ['planter-box', 7.6, 9.36, 0, dye(look('white', 'brick', '#4f9a48', null, { length: 0.6, flowers: 1 }))],
      ['coffee-table', 8.9, 10.4, 0, dye(look('white', 'white', 'white', null, { length: 0.2 }), { key: 'tea' })], ['stool', 8.1, 10.4, 0, dye(look('brick', 'white', 'white'))], ['stool', 9.75, 10.4, 0, dye(look('sun', 'white', 'white'))], ['flower-pot', 8.9, 10.4, 0, dye(look('brick', 'white', '#57993f'), { on: 'tea' })],
      ['tree-pot', 10.2, 8.2, 0, dye(look('#5aa34a', 'walnut', 'brick', null, { height: 0.2, crown: 0.4 }))], ['planter-box', 9.4, 5.4, RIGHT, dye(look('white', 'coral', '#4f9a48', null, { length: 0.8, flowers: 1 }))], ['planter-box', 9.4, 3, RIGHT, dye(look('white', 'sun', '#4f9a48', null, { length: 0.8, flowers: 1 }))],
      ['potting-table', 10.6, 3.2, LEFT, dye(look('oak', 'brick', '#5aa04a'))], ['planter-box', 1.6, 6.8, RIGHT, dye(look('white', 'sun', '#4f9a48', null, { length: 0.8, flowers: 1 }))], ['bench', 1.0, 10.2, RIGHT, dye(look('oak', 'white', 'brick'))],
    ]).house;
}
