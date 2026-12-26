import { hobbies } from '@/data/defs';
import { look } from '@/data/palette';

hobbies.add(
  {
    id: 'painting', name: 'Painting', text: 'The harbour, mostly. It holds still, apart from all of it.', icon: 'brush', anims: ['paint'], items: ['easel'],
    ranks: ['Owns a brush', 'Does skies', 'Paints what’s there', 'Paints what isn’t', 'Real painter'],
    doing: ['Painting the harbour, slightly to the left', 'Mixing a blue that doesn’t exist', 'Waiting for a wave to come back', 'Painting out a gull that moved', 'Signing it before it’s finished'],
    gifts: [
      { item: 'made-picture', look: look('lagoon', 'orange', 'white', null, { size: 0.2, swell: 0.3 }), says: 'A first proper picture, framed and in the chest. The boat’s bigger than the sea because it was more interesting.' },
      { recipe: { name: 'Accidental sky', look: look('#9fc3cf', '#e9c7b0', '#6d86a0') }, says: 'A blue mixed by accident and never quite repeated. It’s with the saved finishes, for anything you like. It dries a bit pinker on Tuesdays.' },
      { item: 'made-picture', look: look('navy', 'sun', 'oak', null, { size: 0.65, swell: 0.9 }), says: 'A big storm for the wall, in the chest. Everything leans, including the frame. That’s the wind.' },
      { item: 'made-picture', look: look('teal', 'red', 'sun', null, { size: 1, swell: 0.5 }), unlock: 'item:made-picture', says: 'The good one, large enough to go over a sofa. The shop has asked for copies. The signature’s upside down, so we know it’s real.' },
    ],
    quirks: ['show-off', 'night-owl', 'optimist'], because: { 'show-off': 'Would like it to be looked at.', 'night-owl': 'Paints best when nobody’s up to ask what it is.', optimist: 'Never yet met a bad blue.' },
    pastimes: [{ doing: 'Sketching a boat that keeps moving', anim: 'paint', minutes: 40, where: 'edge', gives: { purpose: 15 }, from: 480, to: 1140, says: ['Hold still. Not you. The sea.', 'That’s not what it looks like. That’s what it’s like.'] }],
  },
  {
    id: 'reading', name: 'Reading', text: 'One more chapter, said four times.', icon: 'book', anims: ['read'], items: ['armchair', 'bookshelf', 'floor-lamp', 'nightstand', 'desk'],
    ranks: ['On page nine', 'Has a bookmark', 'Reads on the stairs', 'Has read the big one', 'Properly well read'],
    doing: ['One more chapter', 'Reading the end first, again', 'Lost somewhere in 1890', 'Telling the detective he’s wrong', 'Finding a biscuit from last time'],
    gifts: [
      { item: 'book-mug', look: look('navy', 'coral', 'cream', null, { stack: 0.1 }), says: 'A book they’re keeping and the mug that goes with it. There’s a ring on page forty. It’s a tense bit.' },
      { recipe: { name: 'Second-hand paperback', look: look('#e3d3ae', '#a8503c', '#7b5a3a') }, says: 'The exact colour of an old paperback, saved with the finishes. It ought to smell of biscuits, and we’ve done what we can.' },
      { item: 'wall-shelf', look: look('walnut', 'ink', 'sage', null, { width: 0.6, things: 1 }), says: 'A shelf, already full. They put it up themselves, so the books all lean the same way. Downhill.' },
      { item: 'bookshelf', says: 'A whole bookcase of ones they’ve finished, in the chest. They’re in order of how sad they are, so don’t move any.' },
    ],
    quirks: ['bookish', 'homebody', 'tea-first'], because: { bookish: 'Was going to anyway.', homebody: 'You can go to Peru without shoes on.', 'tea-first': 'Goes cold by chapter three, but still.' },
    pastimes: [{ doing: 'Reading on deck, page held down by a thumb', anim: 'read', minutes: 40, where: 'deck', gives: { purpose: 12, rest: 5 }, from: 480, to: 1260, says: ['Oh, you fool. Not you. Him.', 'I knew it was the gardener.'] }],
  },
  {
    id: 'baking', name: 'Baking', text: 'Flour on everything, including the cat next door.', icon: 'cake', anims: ['cook'], items: ['cooker', 'counter'],
    ranks: ['Licks the spoon', 'Scones, some of them round', 'Trusted with the good tin', 'Cakes that stand up', 'Real baker'],
    doing: ['Baking something that may be a loaf', 'Watching a cake rise, breathing quietly', 'Creaming butter with feeling', 'Rescuing the edges', 'Guessing at a tablespoon'],
    gifts: [
      { item: 'made-cake', look: look('blush', 'red', 'white', null, { layers: 0, lean: 0.6, candles: 0 }), says: 'A cake, in the chest, under a bowl. It slopes because the oven does. Eat it from the deep end.' },
      { item: 'cooking-pot', look: look('coral', 'ink', 'cream'), says: 'A good pot, won in a scone argument. There’s a dent where the point was made.' },
      { item: 'made-cake', look: look('mint', 'plum', 'chalk', null, { layers: 0.5, lean: 0.5, candles: 0 }), says: 'Two layers, and they’re nearly friends. The icing’s green on purpose. That’s what we’re saying.' },
      { item: 'made-cake', look: look('lemon', 'orange', 'white', null, { layers: 1, lean: 0.8, candles: 0 }), unlock: 'item:made-cake', says: 'Three layers and it stands by itself, mostly. The shop now takes orders. Do carry it with both hands and a prayer.' },
    ],
    quirks: ['cake-maker', 'host', 'early-tide'], because: { 'cake-maker': 'It’s not a hobby, it’s a position.', host: 'Someone’s bound to drop in.', 'early-tide': 'Bread keeps the same hours.' },
    pastimes: [{ doing: 'Writing a recipe down before it changes', anim: 'think', minutes: 14, where: 'room', gives: { purpose: 9 }, says: ['More butter. I’ll put “some”.', 'It wants an egg. Everything does.'] }],
  },
  {
    id: 'music', name: 'Music', text: 'A squeezebox found in a cupboard, still cross about it.', icon: 'note', anims: ['tune'], items: ['made-squeezebox'],
    ranks: ['Makes a noise', 'Makes the same noise twice', 'Has a tune', 'Has the end of the tune', 'Worth stopping for'],
    doing: ['Practising the slow one, quickly', 'Looking for the right wrong note', 'Playing to a gull who’s stayed', 'Going back to the good bit'],
    gifts: [
      { shells: 12, says: 'Somebody on a passing ferry threw twelve shells. We’ve decided it was for the playing, not to stop it.' },
      { item: 'made-squeezebox', says: 'The old squeezebox, taken apart and put back. There was a button left over. It plays every note but one, and nobody’s missed it.' },
      { recipe: { name: 'Bandstand', look: look('red', 'cream', '#caa04a') }, says: 'Bandstand red, cream and brass, saved with the finishes. It’s best at a slight distance, like the band.' },
      { item: 'made-squeezebox', look: look('teal', 'oak', 'cream', null, { puff: 1, buttons: 1 }), unlock: 'item:made-squeezebox', says: 'A second one, tuned to the first. They argue in the same key. The shop will do you another, if you’re sure.' },
    ],
    quirks: ['whistler', 'show-off', 'chatterbox'], because: { whistler: 'Has three tunes waiting for an instrument.', 'show-off': 'Can bow already.', chatterbox: 'It’s talking, with corners.' },
    pastimes: [
      { doing: 'Practising out on deck', anim: 'tune', minutes: 35, where: 'deck', gives: { purpose: 15, company: 5 }, from: 540, to: 1290, says: ['♪ … and round again ♪', 'That was meant to be sad.', '♪ da dum, da … hang on ♪'] },
      { doing: 'Practising indoors, sorry', anim: 'tune', minutes: 30, where: 'room', gives: { purpose: 14, company: 3 }, from: 600, to: 1290, says: ['The tiles help.', '♪ dum dum, wheeze ♪'] },
    ],
  },
  {
    id: 'knitting', name: 'Knitting', text: 'It was going to be a hat. We’ll see what it was going to be.', icon: 'needle', anims: ['knit'],
    ranks: ['Casting on', 'Knits a rectangle', 'Can turn a corner', 'Has done a sleeve', 'Knits in the dark'],
    doing: ['Knitting a sleeve for nobody yet', 'Counting. Don’t speak to them', 'Undoing yesterday', 'Following the pattern, loosely'],
    gifts: [
      { wear: { layer: 'scarf', def: 'scarf-knit', look: look('coral', 'cream', 'marigold', 'stripe', { length: 0.8 }) }, says: 'A scarf, in their wardrobe with the cold-weather things. It’s longer on one side because the film was good.' },
      { item: 'made-bunting', says: 'Knitted bunting, in the chest. It was going to be socks. There are eleven flags, and no two agree.' },
      { recipe: { name: 'End of the wool', look: look('coral', 'marigold', 'lilac', 'stripe') }, says: 'All the ends of the wool basket in one stripe, saved with the finishes. It changes its mind half way. So did they.' },
      { item: 'made-bunting', look: look('lagoon', 'white', 'red', null, { length: 1, sag: 0.8 }), unlock: 'item:made-bunting', says: 'Enough bunting for a ship. They didn’t notice the end of the wall go by. The shop is stocking the pattern.' },
    ],
    quirks: ['just-so', 'homebody', 'worrier'], because: { 'just-so': 'A row is either right or it isn’t.', homebody: 'Everything needed is in one basket.', worrier: 'Gives the hands something else to do.' },
    pastimes: [
      { doing: 'Knitting something with too many sleeves', anim: 'knit', minutes: 40, where: 'room', gives: { purpose: 13, rest: 4 }, says: ['Forty-one, forty-two … bother.', 'It’ll stretch.'] },
      { doing: 'Knitting out in the light', anim: 'knit', minutes: 35, where: 'deck', gives: { purpose: 13, rest: 4 }, from: 540, to: 1140, says: ['It’s either a hat or a very small tent.'] },
    ],
  },
  {
    id: 'model-boats', name: 'Model boats', text: 'All the pleasure of owning a yacht, and it fits on the shelf.', icon: 'boat', anims: ['work-hands'], items: ['workbench', 'desk'],
    ranks: ['Glued to the table', 'Has made a hull', 'Does rigging', 'Uses tweezers', 'Admiral of the shelf'],
    doing: ['Rigging a mast with an eyelash', 'Holding their breath over a tiny anchor', 'Looking for a rudder on the floor', 'Gluing a boat to a thumb'],
    gifts: [
      { item: 'made-boat', look: look('red', 'white', 'oak', null, { size: 0.15, mast: 0.3 }), says: 'A first boat, in the chest. It leans to port, as if it’s listening. There’s a thumbprint in the varnish for good luck.' },
      { item: 'made-bottle', says: 'A boat in a bottle. Don’t ask how it got in there, because it was in backwards the first time.' },
      { item: 'made-boat', look: look('navy', 'cream', 'walnut', null, { size: 0.8, mast: 0.9 }), unlock: 'item:made-boat', says: 'A tall one with all its rigging. There’s one rope that doesn’t go anywhere. It’s decorative now.' },
      { item: 'made-bottle', look: look('teal', 'sun', 'walnut', null, { size: 1, tide: 0.7 }), unlock: 'item:made-bottle', says: 'A big bottle with a proper sea in it. If you put your ear to it, it’s quiet, but in a nautical way. The shop has one like it.' },
    ],
    quirks: ['tinkerer', 'just-so', 'old-salt'], because: { tinkerer: 'Very small things to tighten.', 'just-so': 'There’s a right place for every tiny barrel.', 'old-salt': 'Can’t have the big one indoors.' },
    pastimes: [{ doing: 'Whittling a very small rudder', anim: 'work-hands', minutes: 35, where: 'deck', gives: { purpose: 14 }, from: 480, to: 1140, says: ['Nobody breathe.', 'That was the anchor. It’s fine. It’s in the rug.'] }],
  },
  {
    id: 'woodwork', name: 'Woodwork', text: 'Useful things, and some ducks.', icon: 'hammer', anims: ['work-hands'], items: ['workbench'],
    ranks: ['Has a saw', 'Has all their fingers', 'Cuts once', 'Dovetails, mostly', 'Real joiner'],
    doing: ['Sanding it so it doesn’t bite', 'Measuring it again, to be polite', 'Making a small thing out of a big thing', 'Sweeping up what isn’t a duck'],
    gifts: [
      { item: 'made-duck', says: 'A wooden duck, in the chest. One eye’s higher than the other, so it always looks as though it’s about to ask you something.' },
      { item: 'made-stool', says: 'A stool. One leg came out short, so there’s a wedge, and it’s orange so it looks meant. It’s perfectly safe if you don’t laugh.' },
      { item: 'coat-hooks', look: look('oak', 'sun', 'lagoon', null, { width: 0.6 }), unlock: 'item:made-duck', says: 'Coat hooks for the hall. They’re all different heights, for all different coats. The shop’s asked for ducks as well.' },
      { item: 'made-stool', look: look('walnut', 'lagoon', 'sun', null, { seat: 0.8, height: 0.7 }), unlock: 'item:made-stool', says: 'A stool with three good legs. They put the wedge on anyway. It didn’t look like theirs without it.' },
    ],
    quirks: ['tinkerer', 'stubborn', 'early-tide'], because: { tinkerer: 'Would like something of their own to tighten.', stubborn: 'The wood will give in first.', 'early-tide': 'Sawing at six. The neighbours know all about it.' },
    pastimes: [{ doing: 'Whittling something that might be a duck', anim: 'work-hands', minutes: 35, where: 'deck', gives: { purpose: 15 }, from: 420, to: 1140, says: ['It’s a duck if I stop now.', 'Measure twice. I’ve measured four times. It’s still short.'] }],
  },
);
