import type { House } from '@/core/types';
import { emblemValue } from '@/data/emblems';
import { look } from '@/data/palette';
import { BACK, Builder, dye, hang, LEFT, RIGHT } from './builder';

/**
 * Finn's place was a boat, then a shed, and is now a bit of both. Tarred boards, a tin roof, round
 * windows, and nowhere to put anything down. There is always room for a kettle.
 */
const TAR = '#31383d', BOARDS = look('cream', 'cream', 'cream'), hall = { w: 2, d: 4 }, bunk = { w: 4, d: 4 }, bath = { w: 3, d: 4 }, galley = { w: 5, d: 4 };
const net = look('sand', 'bark', 'bark', 'knots', { width: 0.3, length: 0, open: 0 }), port = look('white', 'ink', 'white'), deal = look('walnut', 'walnut', 'bark');
export function finnHouse(): House {
  return new Builder('finn-house', 'The Second Best Boat', 'b8', { w: 9, d: 12, maxRooms: 6 }, {
    roof: 'roof-curve', roofLook: look('slate', 'white', 'brick', null, { pitch: 0.6, eaves: 0.4, turn: 1 }), porch: 'porch-lean', porchLook: look('slate', 'white', 'white'),
    siding: 'siding-batten', sidingLook: look(TAR, 'white', 'white'), deck: 'deck-broad', deckLook: look('sand', 'pebble', 'sand'), hullLook: look('navy', 'white', 'soot'),
    railing: 'rail-rope', railingLook: look('walnut', 'sun', 'cream'), flagLook: look('navy', 'sun', 'white', null, { emblem: emblemValue('fish') }),
  })
    .room('hall', 'hall', 1, 5, {
      wall: BOARDS, wallStyle: 'board', floor: deal, holes: [['s', 'door-porthole', 1.25, look('orange', 'white', 'sun')], ['w', 'win-round', 3.45, port]],
      things: [
        hang(hall, 'coat-hooks', 'n', 0.45, 1.45, look('walnut', 'sun', 'navy')),
        ['rug-plain', 1.42, 2.1, RIGHT, dye(look('navy', 'navy', 'cream', null, { width: 0.1, depth: 0 }))],
      ],
    })
    .room('galley', 'kitchen', 3, 5, {
      wall: BOARDS, wallStyle: 'board', floor: deal, holes: [['s', 'win-sash', 1.35], ['s', 'win-sash', 3.65], ['e', 'win-round', 1.2, port], ['e', 'win-round', 2.7, port]],
      things: [
        ['counter', 0.55, 0.34, 0, dye(look('navy', 'oak', 'sun'), { key: 'side' })], ['cooker', 1.45, 0.35, 0, dye(look('ink', 'soot', 'sun'), { key: 'stove' })], ['counter-sink', 2.35, 0.34, 0, dye(look('navy', 'oak', 'sun'), { key: 'sink' })], ['fridge', 3.24, 0.37, 0, dye(look('cream', 'cream', 'slate', null, { height: 0.2, width: 0.2 }))],
        ['kettle', 1.67, 0.3, -0.5, dye(look('red', 'walnut', 'sun'), { on: 'stove' })], ['cooking-pot', 1.22, 0.36, 0.3, dye(look('slate', 'slate', 'ink'), { on: 'stove' })], ['book-mug', 0.45, 0.36, 0.2, dye(look('navy', 'sun', 'cream'), { on: 'side' })],
        hang(galley, 'wall-shelf', 'n', 0.6, 1.45, look('walnut', 'ink', 'sun')), hang(galley, 'wall-shelf', 'n', 2.35, 1.45, look('walnut', 'ink', 'red')),
        ['rug-plain', 2.75, 2.6, 0, dye(look('brick', 'cream', 'navy', 'waves', { width: 0.2, depth: 0.45 }))],
        ['dining-table', 2.75, 2.6, 0, dye(look('walnut', 'walnut', 'bark', null, { length: 0.05, width: 0.3 }), { key: 'table' })],
        ['dining-chair', 1.85, 2.6, RIGHT, dye(look('navy', 'navy', 'walnut'))], ['dining-chair', 3.65, 2.6, LEFT, dye(look('orange', 'orange', 'walnut'))],
        ['kettle', 2.95, 2.55, 0.7, dye(look('lagoon', 'oak', 'oak'), { on: 'table' })], ['book-mug', 2.5, 2.7, 0.3, dye(look('brick', 'white', 'cream'), { on: 'table' })],
        ['pendant-lamp', 2.75, 2.6, 0, dye(look('sun', 'ink', 'sun'))],
        ['armchair', 4.3, 3.3, -2.35, dye(look('brick', 'cream', 'bark', null, { width: 0 }))],
      ],
    })
    .room('bath', 'bathroom', 1, 1, {
      wall: look('mist', 'white', 'white'), wallStyle: 'panel', floor: look('white', 'navy', 'navy'), floorStyle: 'check', holes: [['n', 'win-round', 1.6, port], ['w', 'win-round', 2.4, port], ['s', 'door-panel', 1.4, look('navy', 'white', 'sun')]],
      things: [
        ['bath', 1.75, 0.46, 0, dye(look('white', '#bfe0de', 'sun', null, { bubbles: 0.2 }))], ['basin-cabinet', 0.33, 1.75, RIGHT, dye(look('navy', 'white', 'sun'))], ['toilet', 2.58, 1.9, LEFT, dye(look('white', 'oak', 'sun'))],
        hang(bath, 'mirror', 'w', 1.55, 1.3, look('walnut', '#b9d0da', 'sun')),
        ['rug-plain', 1.5, 1.45, 0, dye(look('orange', 'cream', 'navy', 'anchors', { width: 0, depth: 0 }))],
      ],
    })
    .room('bunk', 'bedroom', 4, 1, {
      // Oda's word for this room is "nets". Hers is the bed under the best one.
      wall: BOARDS, wallStyle: 'board', floor: deal, holes: [['n', 'win-sash', 2.75], ['e', 'win-round', 1.1, port], ['e', 'win-round', 2.6, port], ['s', 'door-panel', 3.35, look('navy', 'white', 'sun')]],
      things: [
        ['bed-double', 0.85, 1.14, 0, dye(look('navy', 'cream', 'walnut', 'stripe-breton', { width: 0, head: 0.2 }))], hang(bunk, 'curtains', 'n', 0.98, 0, net),
        ['nightstand', 1.78, 0.3, 0, dye(deal, { key: 'stand' })], ['table-lamp', 1.78, 0.3, 0, dye(look('sun', 'ink', 'ink'), { on: 'stand' })],
        ['toy-box', 2.75, 0.32, 0, dye(look('orange', 'bark', 'sun', null, { toys: 0.9 }))], ['bookshelf', 0.24, 3.1, RIGHT, dye(look('walnut', 'navy', 'orange'))],
        ['rug-check', 2.4, 2.35, 0, dye(look('cream', 'navy', 'navy', null, { width: 0.1, depth: 0.2 }))],
      ],
    })
    .room('charts', 'study', 1, 5, {
      level: 1, wall: look('sage', 'cream', 'cream'), wallStyle: 'board', floor: deal, holes: [['s', 'win-round', 0.75, port], ['s', 'win-round', 2.15, port], ['w', 'win-round', 1.2, port], ['w', 'win-round', 2.8, port]],
      things: [
        ['desk', 2.34, 0.4, 0, dye(look('walnut', 'walnut', 'sun', null, { length: 0.1 }), { key: 'desk' })], ['book-mug', 2.1, 0.4, 0.2, dye(look('navy', 'orange', 'cream'), { on: 'desk' })], ['table-lamp', 2.68, 0.3, 0, dye(look('bottle', 'sun', 'sun'), { on: 'desk' })],
        ['desk-chair', 2.34, 1.02, BACK, dye(look('brick', 'cream', 'walnut'))], hang({ w: 3, d: 4 }, 'picture-abstract', 'n', 2.34, 1.35, look('sun', 'navy', 'walnut')),
        ['toy-box', 2.4, 3.6, BACK, dye(look('navy', 'sun', 'orange', null, { toys: 1 }))],
      ],
    })
    .room('cabin', 'bedroom', 4, 5, {
      level: 1, wall: look('harbour', 'cream', 'cream'), wallStyle: 'board', floor: deal, holes: [['s', 'win-round', 1, port], ['s', 'win-round', 2.8, port], ['n', 'win-round', 3.2, port], ['e', 'win-round', 1.2, port], ['e', 'win-round', 2.8, port]],
      things: [
        ['bed-double', 1.55, 1.14, 0, dye(look('navy', 'orange', 'walnut', null, { width: 0.2, throw: 0.8 }))], ['nightstand', 2.65, 0.3, 0, dye(deal, { key: 'stand' })], ['kettle', 2.65, 0.3, 0.4, dye(look('marigold', 'walnut', 'walnut'), { on: 'stand' })],
        ['wardrobe', 3.66, 1.35, LEFT, dye(look('walnut', 'navy', 'sun', null, { width: 0.1 }))], hang(bunk, 'wall-shelf', 'n', 1.55, 1.6, look('walnut', 'sun', 'orange')),
        ['rug-plain', 1.75, 2.75, 0, dye(look('cream', 'navy', 'navy', 'boats', { width: 0.1, depth: 0.1 }))], ['armchair', 3.3, 3.3, -2.4, dye(look('sage', 'sun', 'bark', null, { width: 0 }))],
      ],
    })
    .deck([
      ['bench', 5.5, 9.42, 0, dye(look('walnut', 'ink', 'orange', null, { width: 0.2 }))], ['toy-box', 7.1, 9.36, 0, dye(look('walnut', 'bark', 'orange', null, { width: 1, toys: 1 }))], ['toy-box', 8.45, 7.6, LEFT, dye(look('navy', 'cream', 'sun', null, { toys: 0.8 }))],
      ['planter-box', 0.7, 9.4, 0, dye(look('#8a5c34', 'orange', '#4f9a48', null, { length: 0 }))], ['stool', 8.45, 9.5, 0.4, dye(look('walnut', 'bark', 'bark'))], ['plant-spiky', 8.45, 8.72, 0, dye(look('#5c8f5a', '#8fb37a', 'navy', null, { spread: 0.1 }))],
      ['workbench', 0.42, 3.2, RIGHT, dye(look('walnut', 'navy', 'orange', null, { width: 0 }))], ['stool', 0.5, 10.9, 0, dye(look('orange', 'bark', 'bark'))],
    ]).house;
}
