import type { GameState, Id, Resident } from '@/core/types';

/** Small talk. Lines alternate: whoever started, then the other one. */
export interface Topic {
  id: string; lines: string[];
  /** Only if one of these is true of the person starting it. */
  quirk?: string; who?: Id; to?: Id;
  from?: number; until?: number;
  when?: (s: GameState, a: Resident, b: Resident) => boolean;
  mood?: string;
  /** Ends badly. Rare, and always made up later. */
  tiff?: boolean;
}
const fact = (key: string, value: unknown = true) => (s: GameState) => s.facts[key] === value;

export const TOPICS: Topic[] = [
  { id: 'kettle', lines: ['Is the kettle on?', 'It’s always on.', 'That’s why I asked.'] },
  { id: 'weather', lines: ['Rain later, I think.', 'You said that yesterday.', 'And I’ll be right eventually.'] },
  { id: 'gull', lines: ['That gull’s back.', 'The one with the look?', 'The very one. It knows about the toast.'] },
  { id: 'ferry', lines: ['Ferry was early.', 'Was it? Or were we late?', 'I hadn’t thought of that.'], from: 420, until: 1140 },
  { id: 'wobble', lines: ['Did the house just move?', 'It’s a boat, more or less.', 'I keep forgetting.'] },
  { id: 'dream', lines: ['Dreamt we ran aground.', 'On what?', 'A golf course. We won.'], from: 360, until: 660 },
  { id: 'socks', lines: ['Have you seen my other sock?', 'The blue one?', 'They’re all the blue one.'] },
  { id: 'biscuit', lines: ['Who had the last biscuit?', 'Define last.', 'That’s what I thought.'] },
  { id: 'paint', lines: ['Should we repaint?', 'What colour?', 'A braver one.'] },
  { id: 'sunset', lines: ['Look at that sky.', 'Showing off again.', 'Let it.'], from: 1080, until: 1290 },
  { id: 'stars', lines: ['How many can you see?', 'Nine. Ten with my glasses.', 'Get the glasses.'], from: 1290 },
  { id: 'supper', lines: ['What’s for supper?', 'What would you like?', 'Something with a lid of cheese.'], from: 960, until: 1170 },
  { id: 'lantern', lines: ['Lantern Night tonight.', 'Have you made yours?', 'I’ve made most of one.'], when: (s) => s.clock.day % 7 === 5 },
  { id: 'knots', lines: ['I learned a new knot.', 'What does it hold?', 'So far, my thumb.'] },
  { id: 'cat', lines: ['A cat sat on me.', 'Which one?', 'Heavy one. I’m honoured.'] },
  { id: 'tide', lines: ['Tide’s high today.', 'Is it? I only noticed the ceiling.', 'It’s the same ceiling.'], from: 700, until: 960 },
  { id: 'hammer', quirk: 'tinkerer', lines: ['I fixed the shelf.', 'Was it broken?', 'It’s a very good shelf now.'] },
  { id: 'wood', quirk: 'tinkerer', lines: ['Do you ever just look at a joint?', 'Not since the roast.', 'I meant wood.'] },
  { id: 'chapter', quirk: 'bookish', lines: ['It was the lighthouse keeper.', 'I was still reading that.', 'You were on page four. In March.'] },
  { id: 'book', quirk: 'bookish', lines: ['This one’s got a map in the front.', 'Is it any good?', 'It’s got a map in the front.'] },
  { id: 'tea', quirk: 'tea-first', lines: ['Tea?', 'I’ve just had one.', 'That’s not what I asked.'] },
  { id: 'story', quirk: 'storyteller', lines: ['Did I ever tell you about the goat?', 'The one on the ferry?', 'It had a ticket. That’s the whole point.'] },
  { id: 'story2', quirk: 'storyteller', lines: ['In 1974 this was all herring.', 'All of it?', 'You could walk to the pub on them.'] },
  { id: 'hug', quirk: 'big-hugger', lines: ['You look like you need a hug.', 'Do I?', 'One of us does.'], mood: 'happy' },
  { id: 'cake', quirk: 'cake-maker', lines: ['Try this. Be honest.', 'It’s lovely.', 'That’s not honest, that’s nice.'] },
  { id: 'fish', quirk: 'fish-tales', lines: ['It was this big.', 'Last week it was that big.', 'It’s been growing.'] },
  { id: 'fish2', quirk: 'old-salt', lines: ['Wind’s in the west.', 'Is that good?', 'It’s in the west.'] },
  { id: 'ropes', quirk: 'worrier', lines: ['Did you hear a creak?', 'We live on a raft.', 'So yes.'] },
  { id: 'lemon', quirk: 'green-thumb', lines: ['The lemon’s put out a leaf.', 'How’s it feeling?', 'Leafy. Cautiously leafy.'], when: (s) => !s.facts['lemon.flower'] },
  { id: 'up', quirk: 'optimist', lines: ['Good day, isn’t it?', 'It’s raining on one side.', 'And the other side’s lovely.'] },
  { id: 'tune', quirk: 'whistler', lines: ['How does the end go?', 'You never got to the end.', 'I live in hope.'], when: (s) => s.facts['juno-tune.end'] !== 'ending' },
  { id: 'dress', quirk: 'show-off', lines: ['Be honest. Too much?', 'For the shops?', 'So, not enough.'] },
  { id: 'jar', quirk: 'magpie', lines: ['I found something.', 'What is it?', 'I don’t know. That’s the good bit.'] },
  { id: 'wet', quirk: 'splasher', lines: ['Guess how deep it is.', 'How deep?', 'Up to the pockets.'] },
  { id: 'crumbs', who: 'noor', lines: ['Mind the crumbs.', 'What crumbs?', 'Exactly. Keep it like that.'] },
  { id: 'steps', who: 'oda', lines: ['Still three of them.', 'Three what?', 'Steps. I count them daily. They don’t shrink.'], when: (s) => s.facts['oda.home'] !== true },
  { id: 'ramp', who: 'oda', lines: ['I went up my ramp twice today.', 'What did you forget?', 'Nothing. I just like it.'], when: fact('oda.fix', 'ramp'), mood: 'happy' },
  { id: 'hoist', who: 'oda', lines: ['Pip rang my bell again.', 'To visit?', 'To ride. I am second to a machine.'], when: fact('oda.fix', 'hoist'), mood: 'happy' },
  { id: 'move', who: 'oda', lines: ['I rolled straight out this morning.', 'No steps at all?', 'Not one. I went back in and did it again.'], when: fact('oda.fix', 'move'), mood: 'happy' },
  { id: 'oda-home', who: 'finn', lines: ['Quiet on the boat now Oda’s home.', 'You miss the company.', 'I miss the soup.'], when: (s) => s.facts['oda.home'] === true && !s.facts['finnoda.soup'] },
  { id: 'scarf-hat', who: 'finn', lines: ['People ask where I got the hat.', 'What do you say?', 'I say you can’t. It’s a one-off.'], when: fact('scarf.end', 'hat') },
  { id: 'scarf-truth', who: 'finn', lines: ['Oda’s knitting again.', 'For you?', 'We agreed on socks. Nobody sees socks.'], when: fact('scarf.end', 'truth') },
  { id: 'hush', to: 'mara', who: 'ellis', lines: ['Lovely and quiet.', 'I’m using the rubber hammer.', 'I love the rubber hammer.'], when: fact('nook.end', 'truce') },
  { id: 'wash', lines: ['Whose turn is it to wash up?', 'Yours. It’s always yours.', 'I walked into that.'], tiff: true, mood: 'cross' },
  { id: 'window', lines: ['Were you going to shut that window?', 'Was I?', 'It’s been open since Tuesday.'], tiff: true, mood: 'cross' },
];
export const GREETINGS: Record<string, string[]> = {
  finn: ['Ahoy. Got the kettle on?', 'Morning, or thereabouts.', 'Mind the third plank.'],
  noor: ['Fresh this morning.', 'Don’t look at my apron.'],
  theo: ['Seen the lemon?', 'Lovely growing weather.'],
  wren: ['You’re coming on Friday, yes?', 'Loving that deck.'],
  pip: ['I found a thing!', 'Watch this!'],
  oda: ['Afternoon, dear.', 'I can see you, you know.'],
  mara: ['Hello, you!', 'Come over!'],
  juno: ['Permission to come aboard. I’m aboard.', 'Don’t mind me. I’m only looking at your knots.'],
  ellis: ['Oh. Hello.', 'Nearly finished this chapter.'],
};
export const FALLBACK_GREETINGS = ['Hello there.', 'Lovely day for it.'];

/** What people say when you change something nearby. {thing} is the item's short name. */
export const REACTIONS: Record<string, string[]> = {
  'item.add': ['Ooh. A {thing}.', 'I like that {thing} there.', 'Is that {thing} for us?'],
  'item.look': ['That {thing} suits the light.', 'Bold. I’m in.', 'I’d forgotten what colour it was before.'],
  'item.move': ['Oh, that’s better there.', 'I’ll only walk into it twice.'],
  'room.style': ['That’s warmed the place up.', 'I keep looking at that wall.', 'Good colour. Smells a bit.'],
  'room.add': ['A whole new room. Listen to the echo.', 'Which of us gets it?'],
  'room.move': ['I was sitting in that. Briefly, I flew.', 'Same room, new view.'],
  'resident.wear': ['How do I look? Don’t answer.', 'Ooh, pockets?', 'I feel taller.'],
  'exterior.set': ['We look smart from the jetty.', 'The gulls have noticed.'],
};
export const STRANDED = ['Well. I appear to be shut in.', 'There used to be a way out of here.', 'I’ll just… go round.'];
export const REFUSALS = ['I can’t get to that.', 'There’s no way through to there.'];
