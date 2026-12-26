import { jobs } from '@/data/defs';
import { HUT, SITES } from './sites';

/** Work anyone can watch from the jetty. */
jobs.add(
  {
    id: 'lamp-keeper', name: 'Lamp keeper', text: 'Walks the jetty at dusk and talks each lamp into it.', icon: 'lantern', place: 'the lamps',
    days: [0, 1, 2, 4, 5], from: 1080, to: 1200, where: 'quay', spots: SITES.lamps,
    ranks: [{ title: 'Holder of the pole', pay: 46 }, { title: 'Bulb polisher', pay: 57 }, { title: 'Lamp keeper', pay: 70 }, { title: 'Keeper of the long jetty', pay: 86 }, { title: 'Harbour light', pay: 104 }],
    off: ['It’s getting dark. That’s my cue.', 'Number four’s been sulking. I’ll go and see.', 'Somebody’s got to switch the evening on.'],
    doing: ['Coaxing lamp number four', 'Polishing a bulb with a sleeve', 'Counting lamps, in case', 'Telling a moth to go home', 'Standing back to admire the evening'],
    tales: [
      'All of them lit first go. I stood there like a fool. It was lovely.', 'Number four only comes on if you hum.', 'There’s a moth who waits for me now. I’ve called it Kevin.',
      'A ferry flashed its lights back. I’ve never been so proud.', 'One of the bulbs was just the moon.', 'Someone was sitting in the dark on purpose, so I left that one till last.',
      'I counted eleven. There are ten. I’m not going back to check.', 'A child asked where the dark goes. I said we keep it in the end one.', 'Found somebody’s glove on lamp six. It looked like it was waving.', 'It’s a short job, being the reason people get home.',
    ],
    suits: ['stargazing', 'night-owl', 'stargazer'], because: { stargazing: 'Out there looking up in any case.', 'night-owl': 'Just waking up, really.', stargazer: 'Knows what it’s all competing with.' },
  },
  {
    id: 'net-mender', name: 'Net mender', text: 'Mostly holes, tied together. The trick is knowing which ones to keep.', icon: 'fence', place: 'the nets',
    days: [0, 2, 3, 5], from: 720, to: 900, where: 'quay', spots: SITES.nets,
    ranks: [{ title: 'Untangler', pay: 46 }, { title: 'Knot pupil', pay: 58 }, { title: 'Net mender', pay: 71 }, { title: 'Master of knots', pay: 88 }, { title: 'Never beaten by a knot', pay: 107 }],
    off: ['There’s a hole the shape of a seal. I’d like to see it.', 'Off to tie some holes together.', 'Bring a cushion, my knees said. So I have.'],
    doing: ['Mending a hole the shape of a seal', 'Untangling yesterday', 'Tying the good knot', 'Finding a fish’s opinion in the net', 'Undoing something a cat helped with', 'Pulling a string to see what happens'],
    tales: [
      'Mended all day, and there are still holes in it. That’s the point, they tell me.', 'I found a spoon in the net. From my own drawer. I’ve questions.', 'A cat sat on the net, so I mended round it.',
      'The knot I couldn’t undo turned out to be the good one.', 'A crab had moved in. We’ve come to terms. It keeps the corner.', 'I taught a boy the bowline. He’s tied up his brother. Very neat work.',
      'Pulled one loose end and the bench came with it.', 'The seal came back to look at my mending. It seemed impressed. Then it left by a new hole.', 'I did a whole row with my eyes shut, to show off. I’ve got to do that row again.', 'Somebody asked if I’m weaving a hammock. I am now.',
    ],
    suits: ['knitting', 'fishing', 'old-salt'], because: { knitting: 'It’s knitting, but angrier.', fishing: 'Has a personal interest in the holes.', 'old-salt': 'Born with a bit of string in hand.' },
  },
  {
    id: 'tea-hut', name: 'Tea-hut keeper', text: 'Two kettles, one hatch, and every bit of news in the harbour.', icon: 'mug', place: 'the tea hut',
    days: [1, 2, 4, 5, 6], from: 600, to: 840, where: 'quay', spots: SITES.hut, via: [{ x: HUT.x + 1.95, z: HUT.z + 1.3 }, { x: HUT.x + 1.95, z: HUT.z - 0.1 }],
    ranks: [{ title: 'Washer of mugs', pay: 44 }, { title: 'Pourer', pay: 55 }, { title: 'Tea-hut keeper', pay: 68 }, { title: 'Knows how you take it', pay: 84 }, { title: 'The hut itself', pay: 102 }],
    off: ['If the urn’s sulking, it’ll be coffee.', 'Someone out there hasn’t had their second mug.', 'I’ll bring back the news. And the biscuits that broke.'],
    doing: ['Warming the big pot', 'Remembering who takes three sugars', 'Buttering against the clock', 'Hearing both sides of it', 'Wiping the counter in a listening way', 'Breaking a biscuit so it can be free'],
    tales: [
      'A man asked for tea with nothing in it. I gave him a cup. He was delighted.', 'I heard three versions of the same argument and gave them all a scone.', 'The urn sang today. In tune, some of it.',
      'Someone asked for “the usual” and I’d never seen them before. Got it right, though.', 'A tug captain cried into his cocoa. Happy, he said. New grandson.', 'We ran out of milk, so everybody was suddenly very brave.',
      'I’ve started a page for people who’ll pay on Friday. It’s a nice page. It’s mostly drawings.', 'A gull got in. We served it. It was quicker.', 'Two people who don’t speak both leaned on my counter for an hour, not speaking. It’s progress.', 'Somebody left a tip and a poem. The poem was longer.',
    ],
    suits: ['baking', 'host', 'tea-first'], because: { baking: 'The scones go first.', host: 'Has never let a cup stand empty.', 'tea-first': 'Finally among their own people.' },
  },
  {
    id: 'band', name: 'Harbour band', text: 'Plays on the quay in most weathers. Knows four tunes and the ends of three.', icon: 'star', place: 'the band',
    days: [2, 3, 4, 5, 6], from: 960, to: 1080, where: 'quay', spots: SITES.band,
    ranks: [{ title: 'Carrier of the case', pay: 44 }, { title: 'Quietly at the back', pay: 56 }, { title: 'Second squeezebox', pay: 70 }, { title: 'First squeezebox', pay: 87 }, { title: 'The one people hum', pay: 108 }],
    off: ['They’re expecting the one with no ending.', 'If it rains we play faster.', 'One, two, and I’m late.'],
    doing: ['Playing the slow one, quickly', 'Taking a bow. A small one', 'Waiting for the bit they know', 'Playing something a gull requested', 'Tuning up, or possibly playing'],
    tales: [
      'An old couple danced to the tuning up. We didn’t like to say.', 'We finished together. All of us. It went very quiet.', 'Somebody threw a shell. A nice one, though. We think it was praise.',
      'The gull sang along and got the applause.', 'I came in a bar early and everyone followed me. That’s power.', 'A ferry hooted in our key. We kept it in.',
      'They asked for something cheerful, so we played the sad one in a hat.', 'A baby stopped crying. Then we stopped, and it started again. So we did an hour.', 'The wind took the music, so we played what was left.', 'Someone was humming us on the way home. I walked behind them the whole way.',
    ],
    suits: ['music', 'show-off', 'whistler'], because: { music: 'Practises anyway, loudly.', 'show-off': 'There’s an audience.', whistler: 'Brings three tunes, one of them finished.' },
  },
  {
    id: 'gardener', name: 'Quay gardener', text: 'Looks after every tub, pot and hopeful crack between here and the steps.', icon: 'plant', place: 'the tubs',
    days: [0, 1, 3, 4, 6], from: 780, to: 930, where: 'quay', spots: SITES.tubs,
    ranks: [{ title: 'Watering can', pay: 44 }, { title: 'Weeder', pay: 55 }, { title: 'Quay gardener', pay: 68 }, { title: 'Head gardener', pay: 84 }, { title: 'Head gardener, and only', pay: 103 }],
    off: ['The geraniums will be wondering.', 'It’s salt, wind and gulls out there. They need me.', 'I’m only popping out to say something to a fern.'],
    doing: ['Explaining salt to a geranium', 'Deadheading, with an apology first', 'Watering the brave one by the steps', 'Moving a snail somewhere better', 'Telling a tub it’s doing very well', 'Pretending not to see the nasturtiums'],
    tales: [
      'The one I’d given up on has done a flower. Just to be difficult.', 'A gull has been planting chips. None have come up.', 'I moved a snail to the far tub this morning. It beat me back.',
      'Someone’s been watering the plastic one. It does look better.', 'There’s a daisy growing out of a bollard. I’ve put a little fence round it.', 'I talked to the ferns for an hour. A man thought I was on the telephone.',
      'The wind took a whole tub of pansies out to sea. They looked thrilled.', 'I planted bulbs and forgot where. Spring’s going to be a surprise for all of us.', 'A child asked what my favourite weed is. I had to sit down and think.', 'Left a tomato on the wall. Somebody left a thank-you note. For the wall.',
    ],
    suits: ['gardening', 'green-thumb', 'optimist'], because: { gardening: 'Runs out of plants at home.', 'green-thumb': 'Things grow so as not to disappoint them.', optimist: 'Plants tomatoes facing the North Sea.' },
  },
);
