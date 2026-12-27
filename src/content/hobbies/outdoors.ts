import { hobbies } from '@/data/defs';
import { look } from '@/data/palette';

hobbies.add(
  {
    id: 'gardening', name: 'Gardening', text: 'Anything that will grow in a pot, and an argument with anything that won’t.', icon: 'plant', anims: ['garden'], items: ['potting-table', 'planter-box', 'plant-bigleaf', 'plant-spiky', 'tree-pot', 'lemon-tree', 'theo-lemon-tree'],
    ranks: ['Overwaters', 'Has kept one alive', 'Takes cuttings', 'Asked for advice', 'Real gardener'],
    doing: ['Talking a fern round', 'Turning a pot so the other side gets a go', 'Checking for shoots every ten minutes', 'Having a quiet word with some greenfly', 'Repotting, with commentary'],
    gifts: [
      { item: 'flower-pot', look: look('coral', 'sun', '#4f8f4a', null, { flowers: 0.7 }), says: 'A flower in a pot, grown from a seed that was meant to be a carrot. It’s doing its best with the news.' },
      { recipe: { name: 'Potting shed', look: look('#6f8f5a', 'brick', '#d9c39a') }, says: 'Leaf, clay and string, saved with the finishes. It looks as though it’s got soil under its nails.' },
      { item: 'plant-bigleaf', look: look('#2f9a5e', '#2b8048', 'lagoon'), says: 'A cutting that took. It grows towards whoever talked to it last, so it’s got a bit of a twist.' },
      { item: 'planter-box', says: 'A whole planter, raised from saved seed. Nobody wrote down what they were. It’s been a lovely few weeks finding out.' },
    ],
    quirks: ['green-thumb', 'optimist', 'early-tide'], because: { 'green-thumb': 'The plants asked.', optimist: 'It’s only resting. It’s been resting since May.', 'early-tide': 'Slugs keep early hours.' },
    pastimes: [{ doing: 'Telling the plants what’s in the news', anim: 'garden', minutes: 25, where: 'plant', gives: { purpose: 15, rest: 2 }, from: 390, to: 1200, says: ['Don’t slouch.', 'You’re doing very well. Not you.', 'I’ll read you the weather.'] }],
  },
  {
    id: 'fishing', name: 'Fishing', text: 'Sitting by water with an excuse.', icon: 'fish', anims: ['fish'],
    ranks: ['Feeds the fish', 'Has met a fish', 'Knows where they are', 'Knows what they’re thinking', 'Real angler'],
    doing: ['Fishing, in theory', 'Waiting for a fish with ambition', 'Discussing terms with a mackerel'],
    gifts: [
      { shells: 14, says: 'Sold three mackerel to the tea hut for fourteen shells. There were four. One of them made a good case.' },
      { item: 'made-fish', says: 'A carving of the one that got away, for the wall. It’s smaller than the story. The story’s been told.' },
      { recipe: { name: 'Mackerel sky', look: look('#8fb0b8', '#e8ecea', '#3f5f6e', 'waves') }, says: 'The colours off a mackerel’s back, saved with the finishes. They change if you look at them sideways, so don’t.' },
      { item: 'made-fish', look: look('salmon', 'sun', 'navy', null, { story: 1, grin: 0.9 }), unlock: 'item:made-fish', says: 'The same fish, two years on. It’s grown. Fish do, in the telling. The shop will do them in any size you can say with a straight face.' },
    ],
    quirks: ['old-salt', 'fish-tales', 'early-tide'], because: { 'old-salt': 'It’s been a while since anyone told them not to.', 'fish-tales': 'Will need the material.', 'early-tide': 'That’s when the good ones are up.' },
    pastimes: [{ doing: 'Fishing off the edge', anim: 'fish', minutes: 45, where: 'edge', gives: { purpose: 13, rest: 6 }, from: 330, to: 1230, says: ['Something’s thinking about it.', 'That’s weed. That’s good weed, though.', 'I’m not not catching anything.'] }],
  },
  {
    id: 'stargazing', name: 'Stargazing', text: 'Free, enormous, and on most nights. Bring a blanket.', icon: 'spyglass', anims: ['gaze'],
    ranks: ['Found the moon', 'Found the Plough', 'Can find north', 'Knows them by name', 'Knows which ones are ferries'],
    doing: ['Finding the Plough, again', 'Counting, then losing count', 'Following a star that turned out to be a ferry'],
    gifts: [
      { item: 'made-chart', look: look('navy', 'lemon', 'oak', null, { size: 0.2, stars: 0.2 }), says: 'A star chart, drawn on deck in the dark. There’s one constellation called the Kettle. We’ve looked. It’s there.' },
      { recipe: { name: 'Half past midnight', look: look('#1b2b4a', '#f2dc7a', '#5b4a86', 'stars') }, says: 'The colour of half past midnight, saved with the finishes. It’s darker than you think and there’s a bit of purple in it. That’s the neighbours’ telly.' },
      { item: 'table-lamp', look: look('navy', 'lemon', 'walnut'), says: 'A lamp with a dark shade, so it doesn’t bother the stars. It doesn’t do much for reading, either.' },
      { item: 'made-chart', look: look('violet', 'white', 'sun', null, { size: 0.9, stars: 1 }), unlock: 'item:made-chart', says: 'The whole sky, on a roller. It took eleven clear nights. The gap at the top is where it was cloudy.' },
    ],
    quirks: ['stargazer', 'night-owl', 'optimist'], because: { stargazer: 'Goes out there when the lamps go off in any case.', 'night-owl': 'Awake, and nobody to talk to but Vega.', optimist: 'There’s always a gap in the cloud.' },
    pastimes: [{ doing: 'Out with the spyglass', anim: 'gaze', minutes: 35, where: 'edge', gives: { purpose: 14, rest: 6 }, from: 1200, to: 1440, says: ['That one’s Vega. That one’s a mast light.', 'If you look just beside it, it’s there.', 'It’s all still up. Good.'] }, { doing: 'Looking for the moon in the daytime', anim: 'gaze', minutes: 18, where: 'edge', gives: { purpose: 9 }, from: 600, to: 1140, says: ['There. Pretending to be a cloud.'] }, { doing: 'One last look before the sun', anim: 'gaze', minutes: 20, where: 'edge', gives: { purpose: 11 }, from: 0, to: 330, says: ['Go on then. One more.'] }],
  },
  {
    id: 'shells', name: 'Shell collecting', text: 'The good ones for the jar, the rest for the shops.', icon: 'shell', anims: ['work-hands'],
    ranks: ['Pockets full', 'Knows a whelk', 'Has a system', 'Has a second jar', 'Curator'],
    doing: ['Looking for shells', 'Sorting the pinks from the nearly pinks', 'Deciding between two identical ones'],
    gifts: [
      { shells: 15, says: 'Fifteen shells that weren’t quite good enough for the jar. They’re perfectly good for the shops, who are less fussy.' },
      { item: 'made-jar', look: look('peach', 'white', 'oak', null, { size: 0.3, full: 0.6 }), says: 'A jar of the good ones, in the chest. One of them has somebody living in it. We’ve left the lid loose.' },
      { recipe: { name: 'Inside of a shell', look: look('#f3ddd3', '#d98a9a', '#cfd8dc') }, says: 'The pink from the inside of a shell, saved with the finishes. It’s only there when the light’s right, like the shell.' },
      { item: 'made-jar', look: look('lilac', 'sun', 'lagoon', null, { size: 1, full: 1 }), unlock: 'item:made-jar', says: 'The big jar, full. They’re arranged by how they felt that day. The shop’s bought the idea, not the feelings.' },
    ],
    quirks: ['magpie', 'splasher', 'early-tide'], because: { magpie: 'Finds one or two wherever the tide has been.', splasher: 'Is generally down there already.', 'early-tide': 'First on the tideline gets the whole ones.' },
    pastimes: [{ doing: 'Looking along the edge for good ones', anim: 'work-hands', minutes: 25, where: 'edge', gives: { purpose: 14 }, from: 360, to: 1200, says: ['Ooh. No. Yes.', 'This one’s got a hat.', 'I’ve got one like it. Now I’ve got one more like it.'] }, { doing: 'Sorting the pinks from the nearly pinks', anim: 'think', minutes: 18, where: 'room', gives: { purpose: 11 }, says: ['That’s a nearly.'] }],
  },
  {
    id: 'swimming', name: 'Swimming', text: 'In off the front, twice round the house, and out before the ferry.', icon: 'swim', anims: ['swim'],
    ranks: ['In up to the knees', 'In', 'Round the house', 'Round next door’s house', 'Known to the seals'],
    doing: ['Round the house again', 'Floating, professionally', 'Racing a duck, who hasn’t noticed'],
    gifts: [
      { shells: 16, says: 'Sixteen shells, straight off the bottom, one breath at a time. They’re still a bit surprised.' },
      { item: 'made-float', says: 'A glass float, found bobbing by the far buoy. It’s got a bubble in it from wherever it was blown. We’re calling that foreign air.' },
      { recipe: { name: 'Under the jetty', look: look('#2f7f83', '#9fd0c4', '#5a3524') }, says: 'The green you only see from underneath, saved with the finishes. It’s a cold colour, but you get used to it.' },
      { item: 'made-float', look: look('#4d6fb0', 'cream', 'oak', null, { size: 1, rope: 1 }), unlock: 'item:made-float', says: 'A big blue float, towed home by the teeth. The rope’s on inside out. A seal helped.' },
    ],
    quirks: ['splasher', 'early-tide', 'show-off'], because: { splasher: 'Will be in there regardless.', 'early-tide': 'It’s warmest at dawn. That’s a lie, but a brave one.', 'show-off': 'Has a dive. It’s seen best from the ferry.' },
    pastimes: [{ doing: 'In for a dip', anim: 'swim', minutes: 26, where: 'water', gives: { purpose: 16, rest: 6 }, from: 450, to: 1170, says: ['It’s lovely. It’s horrible. It’s lovely.', 'Come in. No, don’t.', 'Something touched my foot. It was my other foot.'] }, { doing: 'Testing it with one toe', anim: 'idle', minutes: 20, where: 'edge', gives: { rest: 9, purpose: 6 }, from: 480, to: 1200, says: ['That’s as far as I’m going.'] }],
  },
);
