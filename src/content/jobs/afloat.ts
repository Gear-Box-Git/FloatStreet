import { jobs } from '@/data/defs';

/** Work that leaves by the launch from the end of the jetty. */
jobs.add(
  {
    id: 'baker', name: 'Ferry baker', text: 'Hot buns for the early ferry, from an oven with one good corner.', icon: 'bun', place: 'the ferry bakery',
    days: [0, 1, 3, 4, 5], from: 345, to: 540, where: 'away', by: 'launch',
    ranks: [{ title: 'Tin greaser', pay: 46 }, { title: 'Bun hand', pay: 58 }, { title: 'Second baker', pay: 72 }, { title: 'Ferry baker', pay: 88 }, { title: 'Keeper of the good corner', pay: 106 }],
    off: ['The buns won’t rise themselves. Well. They will. But still.', 'Back before the crumbs are.', 'If the ferry’s late, it’s not my fault.'],
    doing: ['Greasing tins in the ferry galley', 'Folding dough while the ferry leans', 'Icing buns between two harbour walls', 'Counting to thirteen, twelve times', 'Keeping an eye on the one good corner', 'Saving the captain a currant bun'],
    tales: [
      'The captain asked for one with no currants. Then he asked where the currants were.', 'Forty buns slid to port. We’re calling them ovals.', 'A gull took the last iced finger. It looked at me first. I respect that.',
      'Somebody proposed over a cheese scone. She said yes to the scone.', 'The oven went out at the lighthouse. The buns didn’t notice.', 'A little boy asked if the ferry runs on toast. I said partly.',
      'I burned one tray and it sold out first. People are strange before seven.', 'The new flour is very serious flour. Everything came out square.', 'We hit a wave in the middle of the meringue. It’s got more character now.', 'A man bought twelve and said they were for friends. He ate them on deck, alone, very happily.',
    ],
    suits: ['baking', 'cake-maker', 'early-tide'], because: { baking: 'Already up to the elbows in flour at home.', 'cake-maker': 'Thinks in tins.', 'early-tide': 'Up before the oven is.' },
  },
  {
    id: 'deckhand', name: 'Deckhand', text: 'Ropes, gangplanks, and telling people the ferry has in fact stopped.', icon: 'anchor', place: 'the ferry',
    days: [1, 2, 4, 5], from: 600, to: 870, where: 'away', by: 'launch',
    ranks: [{ title: 'Rope holder', pay: 52 }, { title: 'Rope thrower', pay: 64 }, { title: 'Deckhand', pay: 78 }, { title: 'Bosun', pay: 95 }, { title: 'Bosun with own whistle', pay: 116 }],
    off: ['Somebody’s got to hold the other end.', 'If it’s rough I’ll be soup by lunch.', 'Off to stop a ferry with a bit of string.'],
    doing: ['Throwing a rope at a patient bollard', 'Coiling the long one. Again', 'Pointing at the life jackets', 'Swabbing where the soup was', 'Explaining which end is the front', 'Leaning on the ferry until it stops'],
    tales: [
      'A lady asked what time the ten o’clock leaves. I said I’d find out.', 'Caught the bollard first throw. Nobody saw. There was a heron.', 'We carried a piano today. It was in better tune when it got off.',
      'Somebody left a boot. Just the one. We’ve put it in the window.', 'The captain waved at a buoy. It’s been a long week for the captain.', 'A dog got on by itself, sat by the rail, and got off at the island. It had a routine.',
      'Two people shared an umbrella and it wasn’t either of theirs.', 'I called “all aboard” and one man got off.', 'The fog came down, so we sang. It didn’t help, but the fog left.', 'Someone asked me if the sea was always here. I said I only do Tuesdays.',
    ],
    suits: ['swimming', 'old-salt', 'stubborn'], because: { swimming: 'Not worried about falling in. Has tried it.', 'old-salt': 'Can smell a rope getting tired.', stubborn: 'A ferry is also stubborn. They get on.' },
  },
  {
    id: 'post-rower', name: 'Post rower', text: 'Letters by oar to every house that floats, and three that shouldn’t.', icon: 'letter', place: 'the post round',
    days: [0, 2, 3, 5], from: 570, to: 780, where: 'away', by: 'launch',
    ranks: [{ title: 'Stamp licker', pay: 50 }, { title: 'Second oar', pay: 62 }, { title: 'Post rower', pay: 76 }, { title: 'Head of parcels', pay: 93 }, { title: 'Harbour postmaster', pay: 112 }],
    off: ['There’s a parcel that hums. I’m doing it first.', 'Neither rain nor geese.', 'I’ve got one with no address, just “the nice one”.'],
    doing: ['Rowing a birthday card upwind', 'Keeping a parcel off the wet end', 'Working out a doctor’s handwriting', 'Delivering a cactus, carefully', 'Reading postcards, but only the fronts', 'Being chased by a letterbox goose'],
    tales: [
      'Delivered a letter that only said “Look behind you”. So we both did.', 'The humming parcel was a hum. That was the whole present.', 'A goose signed for something. I’m counting it.',
      'Mrs Aldous gets one letter a week, from herself. She writes very well.', 'I rowed all the way out with a bill. They gave me cake. I felt awful. Good cake.', 'Somebody posted a sandwich. It got here before the mustard did.',
      'There’s a new address: “third wave from the left”. I found it.', 'I had a postcard from the island. It said they wished I was there. I was there.', 'The bag leaked. Three love letters are now one. It’s better, actually.', 'An old man read his letter, laughed, and gave me the envelope to look after.',
    ],
    suits: ['swimming', 'chatterbox', 'early-tide'], because: { swimming: 'Shoulders made for oars.', chatterbox: 'Would have knocked anyway.', 'early-tide': 'On the water before the geese are up.' },
  },
  {
    id: 'tug-pilot', name: 'Tug pilot', text: 'Small boat, large opinions. Moves things ten times its size by asking firmly.', icon: 'boat', place: 'the tug',
    days: [0, 1, 3, 4], from: 540, to: 840, where: 'away', by: 'launch', ages: ['adult', 'elder'], first: { job: 'deckhand', rank: 2, why: 'They only hand over the tug to someone who has thrown ropes for a while. Deckhand is the way in.' },
    ranks: [{ title: 'Holder of the horn', pay: 60 }, { title: 'Spare hand', pay: 74 }, { title: 'Tug mate', pay: 92 }, { title: 'Tug pilot', pay: 114 }, { title: 'Pilot of the Persuader', pay: 140 }],
    off: ['There’s a barge that won’t be told. We’ll see.', 'I’ll be the little one at the front.', 'Two toots means I’m fine. Three means lunch.'],
    doing: ['Nudging something enormous to the left', 'Having words with a barge', 'Parking a lighthouse’s spare door', 'Going backwards with great dignity', 'Tooting at a friend', 'Waiting for a ship to make up its mind'],
    tales: [
      'Moved a ship the size of a street. It said nothing. Not even thank you.', 'A barge of gravel got loose and went to look at the beach. I understand it.', 'We towed a floating bandstand. The band was still on it. They took requests.',
      'I tooted at a swan and it moved over. I’ve been promoted, in my own mind.', 'Two captains wanted the same bit of water. I had a biscuit until they’d finished.', 'Pulled a yacht off a sandbank. The owner said he’d meant to be there.',
      'The big crane waved. It may have been the wind. I waved back.', 'I put a tanker away so gently its cook didn’t spill the soup. He sent some over.', 'The fog was so thick I parked next to a warehouse and asked it the way.', 'Somebody asked if she’s a real tug. She heard. She’s sulking.',
    ],
    suits: ['model-boats', 'stubborn', 'old-salt'], because: { 'model-boats': 'Has parked smaller ones in the bath.', stubborn: 'It takes one to shift one.', 'old-salt': 'Knows what the tide is about to say.' },
  },
  {
    id: 'librarian', name: 'Library boat', text: 'Nine hundred books and a bell. Lends to anyone who can catch the rope.', icon: 'book', place: 'the library boat',
    days: [0, 2, 3, 5], from: 840, to: 1050, where: 'away', by: 'launch',
    ranks: [{ title: 'Shelf duster', pay: 48 }, { title: 'Stamp of the date', pay: 60 }, { title: 'Second librarian', pay: 74 }, { title: 'Librarian afloat', pay: 92 }, { title: 'Keeper of the long shelf', pay: 112 }],
    off: ['Someone up the creek has finished book six. They’ll be desperate.', 'I’m only going for the smell, really.', 'Quiet please. I mean goodbye.'],
    doing: ['Shelving nine hundred books on a slope', 'Stamping things with great tenderness', 'Whispering at a foghorn', 'Recommending the one with the whale', 'Finding out who did it', 'Drying out a very wet romance'],
    tales: [
      'A man returned a book from before I was born. He said he’d been savouring it.', 'We leaned, and Poetry fell on Engineering. They’re getting on.', 'Someone’s been correcting the crime novels in pencil. They’re right, too.',
      'A girl borrowed the atlas so her fish could see where it lives.', 'The bell stuck, so we were the loudest library on the coast for an hour.', 'Lent the whale book to a fisherman. He’s on its side, he says.',
      'Found a pressed flower in the tide tables. I put it back on the right day.', 'Somebody asked for “the blue one”. I knew exactly which. That’s the job.', 'A swan came aboard and sat in Biography.', 'I read to a boatful in the rain. Nobody went home until the butler was caught.',
    ],
    suits: ['reading', 'bookish', 'just-so'], because: { reading: 'Has read most of the stock already.', bookish: 'Would do it for the smell.', 'just-so': 'A shelf in order is a joy for ever.' },
  },
);
