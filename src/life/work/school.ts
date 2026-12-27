import type { JobDef } from '@/data/defs';

/** Children have this in place of a job. It is not in the register, because nobody applies for it. */
export const SCHOOL: JobDef = {
  id: 'school', name: 'School', text: 'Sums, glue, and a hamster with a title.', icon: 'book', place: 'school',
  days: [0, 1, 2, 3, 4], from: 540, to: 720, where: 'away', by: 'foot', suits: [],
  ranks: [{ title: 'Goes to the harbour school', pay: 0 }],
  off: ['If it’s spelling I’m coming back.', 'It’s my turn with the hamster.', 'I’ve got a shell for show and tell. It’s a crab.'],
  doing: ['Learning the capital of somewhere', 'Drawing a boat in a sums book', 'Looking after the class hamster', 'Being a tree in the play', 'Asking what’s under the sea bed'],
  tales: [
    'We did volcanoes. Mine went off early. So did Miss.', 'The hamster got out. He was in the piano. He’s very musical now.', 'I got a star for reading and lost it for reading it too loud.', 'I showed them my crab. It showed them the door.',
    'We did sums about apples. Nobody would say where the apples were.', 'I’m a tree in the play. I’ve got one line. It’s “creak”.', 'We learned that whales sleep standing up. I tried it in assembly.', 'Miss asked what I want to be. I said four things, and she said pick one, so I said busy.',
    'I swapped my sandwich for a better sandwich. It’s called trade.', 'We planted beans. Mine’s called Gordon.',
  ],
};
