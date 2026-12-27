import { jobs } from '@/data/defs';

/** Work done at a proper piece of furniture in their own house. */
jobs.add(
  {
    id: 'tailor', name: 'Tailor', text: 'Takes things in, lets things out, and never says for whom.', icon: 'needle', place: 'the sewing',
    days: [0, 1, 3, 4], from: 600, to: 840, where: 'home', items: ['desk', 'workbench'], needs: 'a desk or a workbench', anims: ['knit'],
    ranks: [{ title: 'Holder of pins', pay: 48 }, { title: 'Hemmer', pay: 60 }, { title: 'Tailor', pay: 75 }, { title: 'Tailor of note', pay: 93 }, { title: 'Dresser of captains', pay: 114 }],
    doing: ['Letting out a captain’s waistcoat', 'Turning up trousers for a tall man on a short boat', 'Sewing on a button that means it this time', 'Darning somebody’s lucky sock', 'Talking through a mouthful of pins', 'Making a coat for a very particular dog'],
    tales: [
      'The captain says the sea shrank his waistcoat. I agreed. He tipped.', 'I found a love note in a lining. I’ve sewn it back in.', 'Finished the dog’s coat. The dog cried. Or it was the owner.',
      'One sleeve was longer. I made the other one longer too.', 'He asked for pockets inside the pockets. I didn’t ask.', 'Forty buttons, and I’ve one left over. I’ll hear about that.',
      'A bride wanted something that could swim. Done.', 'The bandmaster split his trousers in the loud bit. Nobody heard but me, professionally.', 'I’ve pinned my own sleeve to the job. We’re delivering it together.', 'Someone wanted a suit for sitting down in. He looks so good in it he’s gone dancing.',
    ],
    suits: ['knitting', 'just-so', 'show-off'], because: { knitting: 'On speaking terms with wool.', 'just-so': 'Sees a crooked hem from the ferry.', 'show-off': 'Knows what a good coat can do.' },
  },
  {
    id: 'sign-painter', name: 'Sign painter', text: 'Boat names, shop fronts, and “Mind the step” in eleven styles.', icon: 'brush', place: 'the signs',
    days: [1, 2, 4, 5], from: 780, to: 1020, where: 'home', items: ['easel', 'desk', 'workbench'], needs: 'an easel, a desk or a workbench', anims: ['paint'],
    ranks: [{ title: 'Filler-in of letters', pay: 48 }, { title: 'Straight liner', pay: 60 }, { title: 'Sign painter', pay: 76 }, { title: 'Gilder', pay: 95 }, { title: 'The hand behind the harbour', pay: 118 }],
    doing: ['Painting “Gladys” on a very small boat', 'Getting the G to sit up straight', 'Adding a shadow nobody asked for', 'Writing “Wet paint” in wet paint', 'Doing the fiddly bit of an ampersand', 'Running out of room at the end of “Fishmonger”'],
    tales: [
      'They wanted “Gladys”. I’d done “Gladly”. They’re keeping it.', 'I painted “Wet paint” so well that people kept touching it to check.', 'The butcher wanted a cow that looked optimistic. I’ve done my best.',
      'Ran out of board, so it’s “Fishmong”. He says everybody knows.', 'Somebody asked for a sign saying “No signs”. I charged double.', 'I got a perfect circle today, freehand. There was nobody in. Typical.',
      'A man renamed his boat after his wife. Then the other boat. Then he came back for a third.', 'The gold leaf blew away. There’s a very smart pigeon about.', 'I did “Mind the step” and fell over it.', 'The new café has asked for lettering that tastes of cinnamon. I used the brown.',
    ],
    suits: ['painting', 'show-off', 'just-so'], because: { painting: 'Already has the brushes, and the sleeves.', 'show-off': 'Signed, large, bottom right.', 'just-so': 'Straight lines are a comfort.' },
  },
);
