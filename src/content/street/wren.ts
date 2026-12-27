import type { House } from '@/core/types';
import { emblemValue } from '@/data/emblems';
import { look } from '@/data/palette';
import { BACK, Builder, dye, hang, LEFT, RIGHT } from './builder';

/**
 * Smart and navy from the ferry. Inside, every room is the best room. The left half of the raft is
 * a dance floor, the roof is for afterwards, and no chair in the place matches another on purpose.
 */
const live = { w: 5, d: 4 }, games = { w: 4, d: 4 }, bath = { w: 3, d: 4 }, robe = { w: 3, d: 4 };
export function wrenHouse(): House {
  return new Builder('wren-house', 'The Late Show', 'b7', { w: 14, d: 13, maxRooms: 8 }, {
    roof: 'roof-terrace', roofLook: look('oak', 'white', 'oak', null, { pergola: 1 }), porch: 'porch-none', siding: 'siding-board', sidingLook: look('navy', 'white', 'white'), deck: 'deck-parquet', deckLook: look('oak', 'walnut', 'oak'),
    hullLook: look('ink', 'white', 'red'), railing: 'rail-cable', railingLook: look('white', 'sun', 'pebble'), flagLook: look('ink', 'lemon', 'white', null, { emblem: emblemValue('moon') }),
  })
    .room('living', 'living', 6, 5, {
      wall: look('plum', 'sun', 'sun'), wallStyle: 'scallop', floor: look('walnut'), floorStyle: 'parquet', holes: [['s', 'win-wide', 1.6], ['s', 'win-sash', 4.0], ['w', 'win-arch', 2]],
      things: [
        ['rug-plain', 2.1, 2.05, 0, dye(look('navy', 'sun', 'sun', 'stars', { width: 0.7, depth: 0.55 }))], ['sofa-three', 1.88, 0.62, 0, dye(look('red', 'sun', 'sun', null, { arms: 1, back: 0.9 }))], ['armchair', 0.72, 2.2, RIGHT, dye(look('lagoon', 'rose', 'sun', null, { width: 0.6 }))], ['armchair', 3.7, 2.35, LEFT - 0.3, dye(look('sun', 'plum', 'soot'))],
        ['coffee-table', 2.1, 2.0, 0, dye(look('white', 'sun', 'sun', null, { corners: 1 }), { key: 'low' })], ['flower-pot', 1.85, 2.0, 0, dye(look('sun', 'red', '#57993f', null, { flowers: 1 }), { on: 'low' })], ['book-mug', 2.4, 2.0, 0.4, dye(look('lilac', 'sun', 'cream'), { on: 'low' })],
        ['floor-lamp', 0.36, 0.42, 0, dye(look('rose', 'sun', 'sun', null, { shade: 1, height: 0.8 }))], hang(live, 'picture-abstract', 'n', 1.0, 1.35, look('sun', 'red', 'sun', null, { width: 0.6 })), hang(live, 'mirror', 'n', 1.95, 1.3, look('sun', '#b9d0da', 'white', null, { arch: 1 })),
        ['pendant-lamp', 2.1, 2.0, 0, dye(look('red', 'sun', 'sun', null, { shade: 1 }))], ['plant-bigleaf', 0.55, 3.48, 0, dye(look('#2f9a5e', '#2b8048', 'sun', null, { height: 0.7, spread: 0.2 }))],
      ],
    })
    .room('hall', 'hall', 11, 5, {
      wall: look('white', 'ink', 'ink'), wallStyle: 'stripe', floor: look('white', 'ink'), floorStyle: 'check', holes: [['s', 'door-panel', 1.4, look('red', 'white', 'sun')], ['e', 'win-arch', 1.2]],
      things: [['rug-plain', 1.45, 2.4, RIGHT, dye(look('red', 'red', 'sun', null, { width: 0, depth: 0 }))]],
    })
    .room('games', 'games', 6, 1, {
      wall: look('teal', 'sun', 'sun'), wallStyle: 'panel', floor: look('walnut'), floorStyle: 'parquet', holes: [['n', 'win-arch', 0.95], ['n', 'win-arch', 3.0], ['w', 'door-garden', 2.9]],
      things: [
        ['rug-check', 2.35, 2.05, 0, dye(look('rose', 'red', 'red', null, { width: 0.5, depth: 0.9 }))], ['games-table', 2.35, 2.05, 0, dye(look('soot', 'white', 'red'))], ['stool', 2.35, 1.22, 0, dye(look('sun', 'soot', 'soot'))], ['stool', 2.35, 2.88, 0, dye(look('lagoon', 'soot', 'soot'))],
        ['tv-stand', 1.95, 0.3, 0, dye(look('soot', 'red', 'sun', null, { width: 0 }), { key: 'stand' })], ['tv', 1.95, 0.3, 0, dye(look('soot', 'soot', 'sun'), { on: 'stand' })], ['bookshelf', 3.76, 1.5, LEFT, dye(look('soot', 'red', 'sun'))],
        ['floor-lamp', 0.4, 0.42, 0, dye(look('sun', 'soot', 'soot'))], ['plant-spiky', 3.4, 0.42, 0, dye(look('#3aa45c', '#5cbf72', 'rose', null, { spread: 0 }))], hang(games, 'picture-abstract', 'e', 2.5, 1.3, look('rose', 'sun', 'soot')),
      ],
    })
    .room('kitchen', 'kitchen', 1, 1, {
      wall: look('rose', 'white', 'white'), wallStyle: 'tile', floor: look('white', 'plum', 'plum'), floorStyle: 'check', holes: [['n', 'win-wide', 1.9], ['w', 'win-sash', 2.4], ['s', 'door-garden', 3.4], ['s', 'win-sash', 1.4]],
      things: [
        ['counter', 0.55, 0.34, 0, dye(look('navy', 'white', 'sun'), { key: 'a' })], ['counter-sink', 1.45, 0.34, 0, dye(look('navy', 'white', 'sun'))], ['cooker', 2.35, 0.35, 0, dye(look('red', 'soot', 'sun', null, { window: 1 }), { key: 'o' })], ['counter', 3.25, 0.34, 0, dye(look('navy', 'white', 'sun'), { key: 'b' })], ['fridge', 4.3, 0.38, 0, dye(look('sun', 'sun', 'white', null, { height: 0.8 }))],
        ['kettle', 2.55, 0.33, 0.4, dye(look('sun', 'soot', 'soot'), { on: 'o' })], ['cooking-pot', 0.5, 0.34, 0, dye(look('lagoon', 'sun', 'sun', null, { height: 1 }), { on: 'a' })], ['flower-pot', 3.1, 0.34, 0, dye(look('white', 'rose', '#57993f'), { on: 'b' })], ['book-mug', 3.45, 0.36, 0.2, dye(look('red', 'sun', 'cream'), { on: 'b' })],
        ['dining-table', 2.2, 2.05, 0, dye(look('white', 'sun', 'sun', null, { length: 0.7, width: 0.2, corners: 1 }), { key: 'bar' })], ['cooking-pot', 1.75, 2.05, 0.3, dye(look('rose', 'white', 'sun'), { on: 'bar' })], ['flower-pot', 2.65, 2.05, 0, dye(look('red', 'sun', '#57993f', null, { flowers: 1 }), { on: 'bar' })],
        ['stool', 1.6, 2.75, 0, dye(look('red', 'sun', 'sun', null, { height: 0.5 }))], ['stool', 2.2, 2.75, 0, dye(look('lagoon', 'sun', 'sun', null, { height: 0.5 }))], ['stool', 2.8, 2.75, 0, dye(look('sun', 'white', 'white', null, { height: 0.5 }))],
        ['pendant-lamp', 1.75, 2.05, 0, dye(look('sun', 'ink', 'ink'))], ['pendant-lamp', 2.65, 2.05, 0, dye(look('red', 'ink', 'ink'))],
      ],
    })
    .room('bath', 'bathroom', 10, 1, {
      wall: look('lilac', 'white', 'white'), wallStyle: 'brick', floor: look('white', 'violet', 'violet'), floorStyle: 'check', holes: [['n', 'win-small', 1.7], ['e', 'win-small', 2.8], ['s', 'door-panel', 2.35, look('red', 'white', 'sun')]],
      things: [
        ['bath', 1.75, 0.46, 0, dye(look('sun', '#e8c6dd', 'white', null, { bubbles: 1 }))], ['basin-cabinet', 0.33, 1.75, RIGHT, dye(look('violet', 'white', 'sun', null, { width: 0.8 }))], ['toilet', 2.58, 1.6, LEFT, dye(look('white', 'red', 'sun'))], hang(bath, 'mirror', 'w', 1.75, 1.3, look('sun', '#b9d0da', 'sun', null, { arch: 1, width: 0.7 })),
        ['rug-plain', 1.5, 1.5, 0, dye(look('rose', 'white', 'sun', 'waves', { width: 0, depth: 0 }))], ['plant-bigleaf', 0.55, 3.45, 0, dye(look('#2f9a5e', '#2b8048', 'violet', null, { spread: 0.1 }))],
      ],
    })
    .room('bed', 'bedroom', 6, 5, {
      level: 1, wall: look('violet', 'rose', 'rose'), wallStyle: 'scallop', floor: look('blush'), floorStyle: 'carpet', holes: [['s', 'win-sash', 1], ['s', 'win-sash', 3], ['w', 'win-arch', 2.6], ['n', 'win-round', 0.7], ['n', 'win-round', 3.3]],
      things: [
        ['bed-double', 2.0, 1.2, 0, dye(look('red', 'sun', 'soot', 'zigzag', { width: 0.7, head: 1, throw: 0.8 }))], ['nightstand', 0.82, 0.3, 0, dye(look('soot', 'sun', 'sun'), { key: 'l' })], ['nightstand', 3.18, 0.3, 0, dye(look('soot', 'sun', 'sun'), { key: 'r' })], ['table-lamp', 0.82, 0.3, 0, dye(look('rose', 'sun', 'sun'), { on: 'l' })], ['table-lamp', 3.18, 0.3, 0, dye(look('rose', 'sun', 'sun'), { on: 'r' })],
        ['rug-plain', 2.0, 2.9, 0, dye(look('white', 'rose', 'sun', 'crests', { width: 0.5, depth: 0 }))], ['armchair', 0.72, 3.3, 2.4, dye(look('lagoon', 'sun', 'sun', null, { width: 0 }))],
      ],
    })
    .room('robe', 'study', 10, 5, {
      level: 1, wall: look('sun', 'white', 'white'), wallStyle: 'stripe', floor: look('blush'), floorStyle: 'carpet', holes: [['s', 'win-sash', 0.8], ['s', 'win-sash', 2.2], ['e', 'win-arch', 2.9]],
      things: [
        // The stairs come up through the middle, so everything that shows off stands round the edge.
        ['wardrobe', 0.37, 3.3, RIGHT, dye(look('white', 'red', 'sun', null, { width: 0.4, height: 1 }))], hang(robe, 'mirror', 'n', 0.55, 0.7, look('sun', '#b9d0da', 'red', null, { height: 1, arch: 1 })), hang(robe, 'picture-abstract', 'n', 1.55, 1.3, look('red', 'violet', 'white', null, { width: 0.5 })),
        hang(robe, 'coat-hooks', 'e', 0.72, 1.45, look('white', 'sun', 'red', null, { width: 0.8 })), hang(robe, 'coat-hooks', 'e', 1.88, 1.45, look('white', 'sun', 'lagoon', null, { width: 0.4 })), ['stool', 2.6, 3.55, 0, dye(look('red', 'sun', 'sun'))],
      ],
    })
    .roof([
      ['rug-check', 3.4, 2.9, 0, dye(look('white', 'rose', 'rose', null, { width: 0.8, depth: 0.6 }))], ['sofa-three', 3.3, 1.62, 0, dye(look('white', 'red', 'oak'))], ['coffee-table', 3.4, 2.85, 0, dye(look('oak', 'oak', 'white'), { key: 'low' })], ['flower-pot', 3.4, 2.85, 0, dye(look('sun', 'red', '#57993f'), { on: 'low' })],
      ['plant-bigleaf', 1.6, 1.6, 0, dye(look('#2f9a5e', '#2b8048', 'red'))], ['plant-spiky', 1.6, 4.4, 0, dye(look('#3aa45c', '#5cbf72', 'white'))], ['floor-lamp', 5.2, 1.5, 0, dye(look('sun', 'ink', 'ink'))],
      ['plant-bigleaf', 7.3, 8.2, 0, dye(look('#2f9a5e', '#2b8048', 'brick', null, { height: 0.8 }))], ['plant-spiky', 11.9, 8.2, 0, dye(look('#3aa45c', '#5cbf72', 'white', null, { height: 0.9 }))], ['planter-box', 9.5, 8.6, 0, dye(look('white', 'red', '#4f9a48', null, { length: 1, flowers: 1 }))], ['bench', 9.5, 6.4, 0, dye(look('oak', 'white', 'red', null, { width: 0.6 }))],
    ])
    .deck([
      // The dance floor. Two sofas, one rug, and a clear run to the kitchen.
      ['rug-check', 3.1, 8.6, 0, dye(look('white', 'red', 'sun', null, { width: 1, depth: 1, squares: 0.2 }))], ['sofa-three', 0.62, 8.6, RIGHT, dye(look('sun', 'red', 'oak'))], ['armchair', 5.1, 6.6, -2.3, dye(look('rose', 'white', 'oak'))], ['armchair', 5.42, 9.9, LEFT - 0.5, dye(look('lagoon', 'sun', 'oak'))],
      ['floor-lamp', 0.5, 6.9, 0, dye(look('red', 'sun', 'sun', null, { height: 1, shade: 0.8 }))], ['floor-lamp', 0.5, 10.4, 0, dye(look('sun', 'red', 'red', null, { height: 1, shade: 0.8 }))], ['tree-pot', 0.62, 5.6, 0, dye(look('#4f9a48', 'walnut', 'red', null, { crown: 0.4 }))],
      ['side-table', 1.0, 10.9, 0, dye(look('white', 'sun', 'sun'), { key: 'drinks' })], ['kettle', 1.0, 10.9, 0.3, dye(look('sun', 'red', 'red'), { on: 'drinks' })],
      ['planter-box', 7.6, 9.4, 0, dye(look('white', 'red', '#4f9a48', null, { length: 0.8, flowers: 1 }))], ['planter-box', 10.0, 9.4, 0, dye(look('white', 'red', '#4f9a48', null, { length: 0.6, flowers: 1 }))], ['plant-spiky', 13.4, 9.6, 0, dye(look('#3aa45c', '#5cbf72', 'sun', null, { spread: 0.2 }))], ['bench', 9.6, 10.9, BACK, dye(look('white', 'ink', 'red'))],
    ]).house;
}
