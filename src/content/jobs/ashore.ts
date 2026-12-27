import { jobs } from '@/data/defs';

/** Work on dry land, on foot along the quay. */
jobs.add(
  {
    id: 'boat-builder', name: 'Boat builder', text: 'Wood in at one end of the shed, boats out at the other, eventually.', icon: 'hammer', place: 'the boat shed',
    days: [0, 1, 3, 4], from: 480, to: 780, where: 'away', by: 'launch',
    ranks: [{ title: 'Sweeper of shavings', pay: 54 }, { title: 'Apprentice, second plank', pay: 67 }, { title: 'Boat builder', pay: 82 }, { title: 'Shipwright', pay: 100 }, { title: 'Master shipwright', pay: 122 }],
    off: ['There’s a keel with my name on it. In pencil.', 'Measure twice. Then have a biscuit. Then measure.', 'If it floats, I’ll be home for lunch.'],
    doing: ['Planing a keel until it agrees', 'Holding the other end of a plank', 'Steaming a rib, politely', 'Looking for the pencil behind their ear', 'Caulking a seam with their tongue out', 'Standing back and going “hm”'],
    tales: [
      'I sanded one plank all day. It’s the best plank I’ve ever met.', 'We launched her and she went backwards. The owner says he prefers it.', 'Somebody’s built a nest in the bow. So she’s late now. So’s the owner. He doesn’t mind.',
      'The varnish is dry. I checked with my sleeve.', 'We found the lost pencil. It was in the boat. Inside the boat. It lives there now.', 'I hit my thumb and learned a new word from the foreman.',
      'A plank came out exactly right first time. We all stood round it for a bit.', 'The client wants it “more boat-like”. We’ve added a rope.', 'I told a joke and the bandsaw laughed. You had to be there. So did the bandsaw.', 'We named her this afternoon. The bottle bounced. Nobody’s sure what that means.',
    ],
    suits: ['woodwork', 'model-boats', 'tinkerer'], because: { woodwork: 'Knows which way wood wants to go.', 'model-boats': 'Has built forty. They were only small.', tinkerer: 'Will tighten it. Whatever it is.' },
  },
  {
    id: 'storyteller', name: 'Storyteller at the school', text: 'Twenty small people, one rug, and a story that had better have a goat in it.', icon: 'chat', place: 'the school',
    days: [0, 1, 2, 3, 4], from: 600, to: 720, where: 'away', by: 'foot',
    ranks: [{ title: 'Turner of pages', pay: 42 }, { title: 'Doer of voices', pay: 53 }, { title: 'Storyteller', pay: 66 }, { title: 'Storyteller by request', pay: 81 }, { title: 'The one with the goat', pay: 98 }],
    off: ['They’ve asked for the goat again.', 'If I come back hoarse, the dragon won.', 'I’ve not decided how it ends. Nor have they.'],
    doing: ['Doing all eleven voices', 'Being a dragon, on a very small chair', 'Answering “but why” for the ninth time', 'Making a goat make sense', 'Leaving a pause exactly here', 'Being told how it should have ended'],
    tales: [
      'They made me do the ending again, but with the villain sorry.', 'A boy asked what happened to the horse. There wasn’t a horse. There is now.', 'I did the scary bit and frightened the teacher.',
      'Someone fell asleep on my shoe. I told the last half in a whisper.', 'Nobody believed the true one.', 'They voted. The goat is mayor.',
      'I forgot the middle, so they told it to me. Theirs has a submarine.', 'A small girl said, “You’re quite good at this.” I may frame it.', 'We ran out of time on the cliff edge. Twenty people are furious with me until tomorrow.', 'I said “once upon a time” and somebody said “which one”.',
    ],
    suits: ['reading', 'storyteller', 'fish-tales'], because: { reading: 'Never short of a middle.', storyteller: 'Would be telling it anyway.', 'fish-tales': 'Bigger every time, which children like.' },
  },
);
