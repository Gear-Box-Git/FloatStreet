import type { House } from '@/core/types';
import { emblemValue } from '@/data/emblems';
import { look } from '@/data/palette';
import { BACK, Builder, dye, hang, LEFT, RIGHT } from './builder';

/**
 * The garden raft. Theo grows things, Pip finds things, and between them there is a clear path from
 * the gangway to the kettle most days. The lemon tree has the best view.
 */
const live = { w: 5, d: 4 }, eat = { w: 4, d: 4 }, bath = { w: 3, d: 4 }, pip = { w: 3, d: 4 };
const shut = look('white', 'ink', 'harbour'), LEAF = '#4f9a48', unit = look('fern', 'oak', 'sun'), pot = (c: string, f: string, s: Record<string, number> = {}) => look(c, f, '#57993f', null, s), box = (c: string, f: string, length = 0.5) => look(c, f, LEAF, null, { length, flowers: 1, height: 0.6 });
/** The harbour's first lemon tree. It leaves home when Theo gives it away. */
export const LEMON = 'theo-house.deck.lemon';
export function theoHouse(): House {
  return new Builder('theo-house', 'The Garden Raft', 'b5', { w: 15, d: 13, maxRooms: 9 }, {
    roof: 'roof-gable', roofLook: look('navy', 'white', 'brick', null, { pitch: 0.6 }), porch: 'porch-lean', porchLook: look('navy', 'white', 'white'), siding: 'siding-board', sidingLook: look('sage', 'white', 'white'),
    deck: 'deck-plank', deckLook: look('sand', 'white', 'sand'), hullLook: look('bottle', 'white', 'soot'), railing: 'rail-picket', railingLook: look('white', 'white', 'white'), flagLook: look('bottle', 'lemon', 'white', null, { emblem: emblemValue('lemon') }),
  })
    .room('living', 'living', 1, 5, {
      wall: look('mint', 'white', 'white'), wallStyle: 'panel', holes: [['s', 'win-shutter', 1.1, shut], ['s', 'win-shutter', 2.9, shut], ['w', 'win-small', 3.45]],
      things: [
        ['rug-plain', 2.6, 1.95, 0, dye(look('cream', 'fern', 'bottle', 'ferns', { width: 0.5, depth: 0.5 }))], ['sofa-three', 2.45, 0.62, 0, dye(look('fern', 'sun', 'bark'))], ['armchair', 4.3, 2.1, LEFT - 0.2, dye(look('sun', 'cream', 'bark', null, { width: 0.1 }))],
        ['coffee-table', 2.5, 1.75, 0, dye(look('oak', 'oak', 'oak'), { key: 'low' })], ['book-mug', 2.3, 1.75, 0.2, dye(look('bottle', 'sun', 'cream'), { on: 'low' })], ['flower-pot', 2.8, 1.72, 0, dye(pot('brick', 'white'), { on: 'low' })],
        ['plant-bigleaf', 3.95, 0.5, 0, dye(look('#2f9a5e', '#2b8048', 'brick', null, { spread: 0 }))], ['plant-spiky', 4.45, 3.45, 0, dye(look('#3aa45c', '#5cbf72', 'marigold', null, { spread: 0 }))],
        hang(live, 'wall-shelf', 'n', 1.75, 1.55, look('oak', 'ink', 'brick', null, { things: 1 })), hang(live, 'picture-abstract', 'n', 2.95, 1.4, look('sun', 'fern', 'oak')),
        ['stool', 2.5, 2.9, 0, dye(look('sun', 'oak', 'oak'))],
      ],
    })
    .room('table', 'dining', 6, 5, {
      wall: look('mint', 'white', 'white'), wallStyle: 'panel', holes: [['s', 'door-half', 0.95, look('sun', 'white', 'brick')], ['s', 'win-shutter', 2.8, shut], ['e', 'win-wide', 2.2]],
      things: [
        ['rug-check', 2.35, 2.0, 0, dye(look('cream', 'sage', 'fern', null, { width: 0.5, depth: 0.8 }))], ['dining-table', 2.35, 2.0, 0, dye(look('oak', 'oak', 'white'), { key: 't' })],
        ['dining-chair', 1.9, 1.38, 0, dye(look('fern', 'fern', 'oak'))], ['dining-chair', 2.8, 1.38, 0, dye(look('rose', 'rose', 'oak'))], ['dining-chair', 1.9, 2.62, BACK, dye(look('sun', 'sun', 'oak'))], ['dining-chair', 2.8, 2.62, BACK, dye(look('harbour', 'harbour', 'oak'))],
        ['flower-pot', 2.35, 2.0, 0, dye(pot('sun', 'white', { flowers: 1 }), { on: 't' })], ['book-mug', 2.9, 2.15, -0.3, dye(look('rose', 'lilac', 'cream'), { on: 't' })], ['cooking-pot', 1.85, 1.95, 0.3, dye(look('bottle', 'bottle', 'sun'), { on: 't' })], ['pendant-lamp', 2.35, 2.0, 0, dye(look('fern', 'ink', 'sun'))],
        hang(eat, 'coat-hooks', 's', 1.8, 1.5, look('oak', 'ink', 'sun', null, { width: 0 })), ['plant-bigleaf', 3.55, 3.5, 0, dye(look('#4f9a48', '#3f7f3c', 'cream', null, { spread: 0 }))],
      ],
    })
    .room('kitchen', 'kitchen', 5, 1, {
      wall: look('cream', 'fern', 'fern'), wallStyle: 'sprig', floor: look('oak'), holes: [['n', 'win-wide', 2.1], ['e', 'door-garden', 2.2]],
      things: [
        ['counter', 0.95, 0.34, 0, dye(unit, { key: 'a' })], ['counter-sink', 1.85, 0.34, 0, dye(unit, { key: 's' })], ['cooker', 2.75, 0.35, 0, dye(look('sun', 'soot', 'white'), { key: 'o' })], ['counter', 3.65, 0.34, 0, dye(unit, { key: 'b' })], ['fridge', 4.53, 0.38, 0, dye(look('mint', 'white', 'sun', null, { height: 0.5 }))],
        ['kettle', 2.95, 0.33, 0.4, dye(look('sun', 'oak', 'oak'), { on: 'o' })], ['flower-pot', 0.75, 0.32, 0, dye(pot('white', 'lemon'), { on: 'a' })], ['cooking-pot', 1.1, 0.36, 0, dye(look('brick', 'brick', 'sun'), { on: 'a' })], ['flower-pot', 3.5, 0.32, 0, dye(pot('brick', 'rose'), { on: 'b' })], ['flower-pot', 3.8, 0.32, 0, dye(pot('sun', 'white', { height: 0 }), { on: 'b' })],
        hang(live, 'wall-shelf', 'n', 3.75, 1.5, look('oak', 'ink', 'fern', null, { things: 1 })),
        // The island. It was for chopping. It is for seedlings.
        ['counter', 2.0, 2.15, 0, dye(unit, { key: 'i1' })], ['counter', 2.9, 2.15, 0, dye(unit, { key: 'i2' })], ['flower-pot', 1.75, 2.1, 0, dye(pot('brick', 'sun', { flowers: 1 }), { on: 'i1' })], ['flower-pot', 2.05, 2.2, 0, dye(pot('white', 'rose', { height: 0 }), { on: 'i1' })], ['flower-pot', 2.3, 2.08, 0, dye(pot('brick', 'white', { height: 1 }), { on: 'i1' })], ['cooking-pot', 2.8, 2.15, 0.4, dye(look('sun', 'sun', 'brick'), { on: 'i2' })], ['flower-pot', 3.18, 2.12, 0, dye(pot('harbour', 'lemon'), { on: 'i2' })],
        ['bookshelf', 0.24, 1.55, RIGHT, dye(look('oak', 'mint', 'brick', null, { books: 0.6, width: 0.1 }))],
      ],
    })
    .room('bath', 'bathroom', 2, 1, {
      wall: look('sage', 'white', 'white'), wallStyle: 'tile', floor: look('white', 'chalk'), floorStyle: 'tile', holes: [['n', 'win-small', 1.4], ['w', 'win-small', 2.9], ['e', 'door-panel', 3.35, look('harbour', 'white', 'sun')]],
      things: [
        ['bath', 1.75, 0.46, 0, dye(look('white', '#bfe0de', 'sun', null, { bubbles: 0.9 }))], ['basin-cabinet', 0.33, 1.75, RIGHT, dye(look('fern', 'white', 'sun'))], ['toilet', 2.58, 1.6, LEFT, dye(look('white', 'oak', 'sun'))], hang(bath, 'mirror', 'w', 1.75, 1.3, look('oak', '#b9d0da', 'white')),
        ['rug-plain', 1.5, 1.5, 0, dye(look('harbour', 'white', 'white', 'waves', { width: 0, depth: 0 }))], ['plant-bigleaf', 0.55, 3.48, 0, dye(look('#2f9a5e', '#2b8048', 'white', null, { spread: 0.1 }))],
      ],
    })
    .room('glass', 'garden', 10, 1, {
      wall: look('white'), wallStyle: 'board', floor: look('brick', 'cream'), floorStyle: 'tile', holes: [['n', 'win-wide', 1.3], ['n', 'win-tall', 3.2], ['e', 'win-tall', 0.8], ['e', 'win-tall', 2.0], ['e', 'win-tall', 3.2], ['s', 'win-tall', 0.62], ['s', 'door-garden', 2.02], ['s', 'win-tall', 3.4]],
      things: [
        ['potting-table', 1.0, 0.4, 0, dye(look('oak', 'brick', '#5aa04a', null, { pots: 1 }), { key: 'p' })], ['flower-pot', 0.7, 0.42, 0, dye(pot('brick', 'lemon'), { on: 'p' })], ['planter-box', 2.65, 0.34, 0, dye(box('#8a5c34', 'red', 0.6))],
        ['planter-box', 3.68, 1.5, LEFT, dye(box('#8a5c34', 'sun', 0.6))], ['tree-pot', 3.35, 3.15, 0, dye(look('#6fae45', 'walnut', 'brick', null, { height: 0.1, crown: 0.2 }))],
        ['plant-bigleaf', 0.55, 3.48, 0, dye(look('#2f9a5e', '#2b8048', 'sun', null, { spread: 0, height: 0.7 }))], ['stool', 2.0, 1.5, 0, dye(look('fern', 'oak', 'oak'))], ['pendant-lamp', 2.0, 2.0, 0, dye(look('white', 'ink', 'sun'))],
      ],
    })
    .room('pip', 'nursery', 7, 5, {
      // Forty-one things, all labelled, and a bed somewhere among them.
      level: 1, wall: look('lilac', 'white', 'white'), wallStyle: 'panel', floor: look('oak'), holes: [['s', 'win-shutter', 1.5, shut], ['e', 'win-shutter', 1.9, shut]],
      things: [
        ['cot', 0.5, 0.78, 0, dye(look('white', 'rose', 'sun', 'boats', { height: 0 }))], ['bookshelf', 1.45, 0.24, 0, dye(look('sun', 'lagoon', 'rose', null, { books: 0, width: 0.1 }))], ['toy-box', 2.42, 0.32, 0, dye(look('coral', 'sun', 'lagoon', null, { toys: 1 }))],
        hang(pip, 'wall-shelf', 'n', 2.42, 1.0, look('sky', 'ink', 'coral', null, { things: 1 })), hang(pip, 'wall-shelf', 'n', 2.42, 1.42, look('rose', 'ink', 'sun', null, { things: 1 })), hang(pip, 'wall-shelf', 'n', 2.42, 1.84, look('sun', 'ink', 'sky', null, { things: 1 })),
        ['toy-box', 0.35, 3.4, RIGHT, dye(look('sky', 'sun', 'red', null, { toys: 1 }))], ['desk', 1.6, 3.6, BACK, dye(look('white', 'sky', 'sun', null, { length: 0.1 }), { key: 'd' })], ['flower-pot', 1.25, 3.62, 0, dye(pot('rose', 'sky', { flowers: 0.1 }), { on: 'd' })], ['book-mug', 1.75, 3.6, 0.3, dye(look('sun', 'rose', 'cream'), { on: 'd' })], ['stool', 1.6, 3.0, 0, dye(look('rose', 'white', 'white'))],
        ['rug-plain', 1.7, 1.8, 0, dye(look('sky', 'white', 'white', 'gulls', { width: 0, depth: 0.3 }))],
      ],
    })
    .room('landing', 'hall', 1, 5, { level: 1, wall: look('mint', 'white', 'white'), wallStyle: 'panel', holes: [['s', 'win-shutter', 1, shut], ['n', 'win-round', 1]], things: [hang({ w: 2, d: 4 }, 'picture-abstract', 'w', 2, 1.4, look('lemon', 'fern', 'white'))] })
    .room('bed', 'bedroom', 3, 5, {
      level: 1, wall: look('sage', 'cream', 'cream'), wallStyle: 'panel', holes: [['s', 'win-shutter', 1.1, shut], ['s', 'win-shutter', 2.9, shut], ['n', 'win-sash', 2.2]],
      things: [
        ['bed-double', 2.2, 1.14, 0, dye(look('bottle', 'sun', 'oak', 'leaves'))], ['nightstand', 1.02, 0.3, 0, dye(look('oak', 'cream', 'sun'), { key: 'l' })], ['nightstand', 3.38, 0.3, 0, dye(look('oak', 'cream', 'sun'), { key: 'r' })], ['flower-pot', 1.02, 0.3, 0, dye(pot('white', 'lemon'), { on: 'l' })], ['table-lamp', 3.38, 0.3, 0, dye(look('cream', 'fern', 'fern'), { on: 'r' })],
        hang(eat, 'curtains', 'n', 2.2, 0, look('fern', 'fern', 'oak')), ['wardrobe', 3.62, 3.4, LEFT, dye(look('oak', 'sage', 'sun', null, { width: 0.1 }))], ['rug-plain', 2.0, 2.65, 0, dye(look('cream', 'fern', 'fern', 'lemons', { width: 0.3, depth: 0 }))], ['tree-pot', 0.62, 3.3, RIGHT, dye(look('#5aa34a', 'walnut', 'white', null, { height: 0, crown: 0 }))],
      ],
    })
    .deck([
      ['tree-pot', 11.9, 7.7, 0, dye(look('#79b648', 'walnut', 'sun', null, { height: 0.35, crown: 0.6 }), { key: 'lemon' })], ['bench', 13.2, 7.1, -2.5, dye(look('oak', 'white', 'sun', null, { width: 0.2 }))], ['stool', 12.3, 8.9, 0, dye(look('sun', 'oak', 'oak'))],
      ['planter-box', 1.7, 9.4, 0, dye(box('white', 'sun', 0.8))], ['planter-box', 3.6, 9.4, 0, dye(box('white', 'rose', 0.8))], ['planter-box', 8.7, 9.4, 0, dye(box('white', 'sun', 0.8))],
      ['planter-box', 1.2, 12.55, BACK, dye(box('#8a5c34', 'red', 1))], ['planter-box', 3.0, 12.55, BACK, dye(box('#8a5c34', 'peach', 1))], ['planter-box', 4.8, 12.55, BACK, dye(box('#8a5c34', 'lilac', 1))], ['potting-table', 0.45, 11.0, RIGHT, dye(look('oak', 'brick', '#5aa04a', null, { pots: 1 }))],
      ['plant-bigleaf', 10.7, 5.75, 0, dye(look('#2f9a5e', '#2b8048', 'brick'))], ['plant-spiky', 13.9, 5.8, 0, dye(look('#3aa45c', '#5cbf72', 'white'))], ['plant-bigleaf', 9.6, 12.4, BACK, dye(look('#4f9a48', '#3f7f3c', 'sun'))], ['plant-spiky', 10.7, 12.45, BACK, dye(look('#3aa45c', '#5cbf72', 'brick', null, { spread: 0.2 }))],
      ['tree-pot', 0.5, 9.75, 0, dye(look('#5aa34a', 'walnut', 'brick', null, { crown: 0 }))], ['planter-box', 11.6, 12.6, BACK, dye(box('white', 'lemon', 0.2))],
      ['planter-box', 2.3, 10.95, 0, dye(box('#8a5c34', 'sun', 1))], ['planter-box', 4.2, 10.95, 0, dye(box('#8a5c34', 'coral', 1))], ['planter-box', 10.4, 9.4, 0, dye(box('white', 'rose', 0.4))], ['tree-pot', 13.9, 9.2, 0, dye(look('#5aa34a', 'walnut', 'brick', null, { height: 0.1, crown: 0 }))], ['plant-bigleaf', 8.5, 12.4, BACK, dye(look('#2f9a5e', '#2b8048', 'brick', null, { spread: 0.1 }))],
      ['coffee-table', 6.6, 11.6, 0, dye(look('oak', 'oak', 'white'), { key: 't' })], ['kettle', 6.6, 11.6, 0.4, dye(look('fern', 'oak', 'oak'), { on: 't' })], ['stool', 5.75, 11.5, 0, dye(look('fern', 'oak', 'oak'))], ['stool', 7.5, 11.6, 0, dye(look('rose', 'oak', 'oak'))],
    ]).house;
}
