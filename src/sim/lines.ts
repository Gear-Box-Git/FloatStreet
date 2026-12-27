import type { GameState, Id, Resident } from '@/core/types';
import { isWet, weatherAt } from './weather';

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
  /** For a tiff: what it was about, for the flag. {a} started it, {b} answered. */
  why?: string;
  /** For a tiff: how it is mended. Whoever comes to say sorry speaks first. */
  sorry?: string[];
}
type When = NonNullable<Topic['when']>;
const fact = (key: string, value: unknown = true) => (s: GameState) => s.facts[key] === value;
const like = (a: Resident, b: Resident): number => a.bonds[b.id]?.like ?? 0;
const grown = (r: Resident): boolean => r.body.age === 'adult' || r.body.age === 'elder';
/** How well they know each other. */
const strangers: When = (_, a, b) => like(a, b) < 15 && a.home !== b.home, friends: When = (_, a, b) => like(a, b) >= 50, close: When = (_, a, b) => like(a, b) >= 75;
const nearly: When = (_, a, b) => { const l = a.bonds[b.id]?.love ?? 0; return l >= 22 && l < 50; }, sweet: When = (_, a, b) => (a.bonds[b.id]?.love ?? 0) >= 50;
const sameRoof: When = (_, a, b) => a.home === b.home, apart: When = (_, a, b) => a.home !== b.home, both = (...all: When[]): When => (s, a, b) => all.every((w) => w(s, a, b));
const weekday = (...days: number[]): When => (s) => days.includes(((s.clock.day % 7) + 7) % 7);
const working = (what: RegExp): When => (_, a) => what.test(a.job ?? ''), keen = (what: RegExp): When => (_, a) => what.test(a.hobby ?? '');
/** On one of the moorings that face the quay, or at the seaward end of the long jetty. */
const onQuay: When = (s, a) => /^b[678]$/.test(s.houses[a.home]?.berth ?? ''), atSea: When = (s, a) => s.houses[a.home]?.berth === 'b1';
const cats: When = (s) => Object.keys(s.cats ?? {}).length > 0, chosen: When = (s, a) => Object.values(s.cats ?? {}).some((c) => c.chose === a.id);

const raining: When = (s) => isWet(s), fair: When = (s) => !isWet(s), stormy: When = (s) => weatherAt(s).storm > 0.3;

/** Two people's names in one key, whichever way round they are given. */
export const pairKey = (a: Id, b: Id): string => (a < b ? `${a}+${b}` : `${b}+${a}`);
/** A row is kept as `row.a+b` = "cause|when it began|when it was mended|who started it". */
export const justMended = (s: Readonly<GameState>, a: Id, b: Id): boolean => { const v = s.facts[`row.${pairKey(a, b)}`], at = typeof v === 'string' ? Number(v.split('|')[2] || NaN) : NaN; return s.clock.day * 1440 + s.clock.minute - at < 2 * 1440; };

export const TOPICS: Topic[] = [
  { id: 'rain-roof', lines: ['Listen to that on the roof.', 'I could listen to it all day.', 'You may have to.'], when: raining },
  { id: 'rain-later', lines: ['I said rain later.', 'You said it every day for a month.', 'And look.'], when: raining },
  { id: 'rain-bucket', lines: ['Is that a drip?', 'It’s a very regular drip.', 'I’ll get the good saucepan.'], when: both(raining, sameRoof) },
  { id: 'rain-washing', lines: ['Did anyone bring the washing in?', 'Define in.', 'So it’s having another wash.'], when: both(raining, sameRoof) },
  { id: 'rain-wet', lines: ['You’re dripping.', 'I came by jetty.', 'You could have come by umbrella.'], when: both(raining, apart) },
  { id: 'rain-ducks', lines: ['Nice weather for ducks.', 'I asked one. It’s had enough.', 'Then it’s nobody’s.'], when: raining },
  { id: 'storm-ropes', lines: ['Did you check the ropes?', 'Twice.', 'Shall we say three times?', 'Three times.'], when: stormy },
  { id: 'storm-count', lines: ['You count from the flash.', 'And then what?', 'Then you’ve something to do besides worry.'], when: stormy },
  { id: 'storm-soup', lines: ['The soup’s leaning.', 'The soup’s level. We’re leaning.', 'It’s still soup, then.'], when: stormy },
  { id: 'storm-salt', quirk: 'old-salt', lines: ['Call this a storm?', 'What would you call it?', 'Tuesday.'], when: stormy },
  { id: 'storm-worry', quirk: 'worrier', lines: ['What if we float off?', 'We float already.', 'Off, though.', 'Then we’ll have a nice view of it.'], when: stormy },
  { id: 'kettle', lines: ['Is the kettle on?', 'It’s always on.', 'That’s why I asked.'] },
  { id: 'weather', lines: ['Rain later, I think.', 'You said that yesterday.', 'And I’ll be right eventually.'], when: fair },
  { id: 'gull', lines: ['That gull’s back.', 'The one with the look?', 'The very one. It knows about the toast.'] },
  { id: 'ferry', lines: ['Ferry was early.', 'Was it? Or were we late?', 'I hadn’t thought of that.'], from: 420, until: 1140 },
  { id: 'wobble', lines: ['Did the house just move?', 'It’s a boat, more or less.', 'I keep forgetting.'] },
  { id: 'dream', lines: ['Dreamt we ran aground.', 'On what?', 'A golf course. We won.'], from: 360, until: 660 },
  { id: 'socks', lines: ['Have you seen my other sock?', 'The blue one?', 'They’re all the blue one.'] },
  { id: 'biscuit', lines: ['Who had the last biscuit?', 'Define last.', 'That’s what I thought.'] },
  { id: 'paint', lines: ['Should we repaint?', 'What colour?', 'A braver one.'] },
  { id: 'sunset', lines: ['Look at that sky.', 'Showing off again.', 'Let it.'], from: 1080, until: 1290, when: fair },
  { id: 'stars', lines: ['How many can you see?', 'Nine. Ten with my glasses.', 'Get the glasses.'], from: 1290, when: fair },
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
  // Anybody, any day.
  { id: 'plank', lines: ['The third plank’s loose again.', 'It’s always been loose.', 'I know. I step on it to say hello.'] },
  { id: 'jumper', lines: ['Is that a new jumper?', 'It’s an old one, inside out.', 'It’s working for you.'] },
  { id: 'spoons', lines: ['We’re down to three spoons.', 'Where do they go?', 'I think the harbour eats soup.'] },
  { id: 'door', lines: ['I walked into a room and forgot why.', 'Which room?', 'I’ve forgotten that as well.', 'Then it’s going well.'] },
  { id: 'list', lines: ['I’ve made a list.', 'What’s on it?', '“Make a list.” I’m having a good day.'] },
  { id: 'horizon', lines: ['Is that a ship or a bird?', 'It’s flapping.', 'Could be a very keen ship.'], from: 420, until: 1200 },
  { id: 'soup', lines: ['It’s soup again.', 'Same soup?', 'Same pot. The soup has moved on.'], from: 1000, until: 1230 },
  { id: 'toast', lines: ['I burnt the toast.', 'I like it burnt.', 'Then I made you toast.'], from: 360, until: 640 },
  { id: 'nap', lines: ['I sat down for a minute.', 'When was that?', 'What day is it?'], from: 840, until: 1080 },
  { id: 'umbrella', lines: ['Why have you got an umbrella?', 'So it won’t rain.', 'It isn’t raining.', 'You’re welcome.'], when: fair },
  { id: 'fog', lines: ['Foggy first thing.', 'I didn’t see any fog.', 'No. That’s how thick it was.'], from: 360, until: 660 },
  { id: 'bath-duck', lines: ['There was a duck in the bath.', 'A rubber one?', 'It is now a matter of opinion.', 'Whose opinion?', 'The duck’s.'] },
  { id: 'rope-end', lines: ['What’s this rope for?', 'Don’t pull it.', 'I’ve pulled it.', 'Then we’ll both find out.'] },
  { id: 'horn', lines: ['The ferry hooted at me.', 'Friendly hoot?', 'I was wearing a towel.'], from: 420, until: 1140 },
  { id: 'shopping', lines: ['Did you get milk?', 'I got a hat.', 'Can you put a hat in tea?', 'Not twice.'] },
  { id: 'moon', lines: ['Big moon tonight.', 'It’s the usual one.', 'It’s making an effort, then.'], from: 1200 },
  { id: 'quiet', lines: ['Quiet, isn’t it?', 'Lovely.', 'I’ve ruined it, haven’t I?'], from: 1260 },
  { id: 'late-snack', lines: ['Is that cheese?', 'It’s a midnight snack.', 'It’s nowhere near midnight.', 'I’m early. I’m very organised.'], from: 1230 },
  { id: 'first-light', lines: ['You’re up early.', 'I’m up late.', 'Then we’ve met in the middle.'], from: 300, until: 430 },
  { id: 'crab', lines: ['A crab looked at me.', 'How?', 'Sideways.'] },
  { id: 'barnacle', lines: ['We’ve got barnacles.', 'Do they pay rent?', 'They hold the whole thing together.', 'So, more than I do.'] },
  { id: 'potato', lines: ['This potato looks like someone.', 'Who?', 'I’d rather not say. He lives nearby.'] },
  { id: 'left', lines: ['Port is left, isn’t it?', 'If you’re facing forwards.', 'And if you’re facing the biscuits?', 'Then it’s wherever the biscuits are.'] },
  { id: 'gull-name', lines: ['I’ve named the gull.', 'What?', 'Mister Peters.', 'It’s laid an egg.', 'Then I’ve met a very modern Mister Peters.'] },
  { id: 'exercise', lines: ['I’ve taken up exercise.', 'What kind?', 'I live at the far end of the jetty from the shop.'], when: atSea },

  // The day of the week.
  { id: 'monday', lines: ['Is it Monday?', 'All day.', 'I thought I could smell it.'], when: weekday(0) },
  { id: 'wednesday', lines: ['Bins today.', 'We haven’t got bins.', 'And yet I always feel I’ve forgotten.'], when: weekday(2) },
  { id: 'friday', lines: ['Friday, at last.', 'You haven’t done anything all week.', 'And it’s been exhausting.'], when: weekday(4) },
  { id: 'sunday', lines: ['Plans for Sunday?', 'I’m in the middle of one.', 'You’re sitting down.', 'It’s a long plan.'], when: weekday(6) },
  { id: 'lantern-after', lines: ['One of my lanterns came back.', 'From sea?', 'With a note. It said “Yours, I think.”'], when: weekday(6, 0) },
  { id: 'lantern-glue', lines: ['I’ve got glue in my hair.', 'Lantern?', 'No, just glue. The lantern’s tomorrow.'], when: weekday(4) },

  // Houses that float, and who is tied up beside whom.
  { id: 'swing', lines: ['Our house has turned round.', 'It’s the same way as yesterday.', 'Then it’s been all the way.'], when: apart },
  { id: 'curtains', lines: ['I can see your curtains from mine.', 'Is that a compliment?', 'It’s mostly geography.'], when: apart },
  { id: 'kettle-heard', lines: ['I heard your kettle.', 'From over there?', 'I’ve trained for this.'], when: both(apart, friends) },
  { id: 'quayside', lines: ['How is it, facing the quay?', 'I’ve stopped waving at everyone.', 'Good.', 'Now they wave first. It’s a trap.'], when: (s, a, b) => onQuay(s, b, a) && a.home !== b.home },
  { id: 'farend', lines: ['Bit quiet up your end.', 'We get the weather first.', 'And you never pass any on.'], when: (s, a, b) => atSea(s, b, a) && a.home !== b.home },
  { id: 'boatname', lines: ['“{boat}.” Good name for a house.', 'It came with the house.', 'So did the damp, and you’re not proud of that.'], when: (s, a, b) => a.home !== b.home && !!s.houses[b.home] },
  { id: 'tow', lines: ['Do you ever think of moving?', 'I’d only have to untie one rope.', 'That’s what makes it so hard to storm off slowly.'] },
  { id: 'upstairs', lines: ['Have you thought of another floor?', 'For what?', 'For being further from the washing up.'], when: sameRoof },

  // Strangers, who soon will not be.
  { id: 'new-hello', lines: ['We haven’t really met.', 'I’ve seen you wave.', 'That was a wasp.', 'I waved back.', 'Then I suppose we have met.'], when: strangers },
  { id: 'new-name', lines: ['It’s {you}, isn’t it?', 'It is. And you’re {me}.', 'Good. That’s the difficult bit done.'], when: strangers },
  { id: 'new-borrow', lines: ['Could I borrow some sugar?', 'How much?', 'I don’t need any. I was told this is how it’s done.'], when: strangers },
  { id: 'new-which', lines: ['Which house is yours?', 'The floating one.', 'Oh, very good.'], when: strangers },
  { id: 'new-weather', lines: ['Nice weather.', 'Very.', 'Well. That’s all I’d prepared.', 'We could do tides?', 'I’d like that.'], when: both(strangers, fair) },

  // Friends.
  { id: 'old-joke', lines: ['Did I tell you the one about…', 'Yes.', '…the bucket?', 'Yes. Go on, though.'], when: friends },
  { id: 'borrowed', lines: ['Is that my mug?', 'It’s been your mug since April.', 'I meant to come and visit it.'], when: both(friends, apart) },
  { id: 'spare-key', lines: ['I’ve still got your spare key.', 'I haven’t got a lock.', 'I know. I just like having it.'], when: both(close, apart) },
  { id: 'good-company', lines: ['Nothing to report.', 'Nor me.', 'Good. Same time tomorrow?'], when: close },
  { id: 'honest', lines: ['Tell me honestly.', 'It’s awful.', 'I haven’t asked yet.', 'I was saving time.'], when: close },
  { id: 'sulk', lines: ['You’re quiet.', 'I’m fine.', 'You’ve polished that spoon twice.', 'It’s a very good spoon.'], when: friends },

  // More than friends, or on the way there.
  { id: 'near-button', lines: ['You’ve got something on your sleeve.', 'Have I?', 'No. I’d run out of things to say.'], when: nearly, mood: 'love' },
  { id: 'near-passing', lines: ['I was just passing.', 'You live the other way.', 'I was passing thoroughly.'], when: both(nearly, apart), mood: 'love' },
  { id: 'near-tea', lines: ['I made too much tea.', 'You made two cups.', 'Exactly. Look at it. Masses.'], when: nearly, mood: 'love' },
  { id: 'near-biscuit', lines: ['You have the last biscuit.', 'Are you sure?', 'I’ve never been less sure of anything. Take it.'], when: nearly, mood: 'love' },
  { id: 'sweet-hand', lines: ['Your hands are freezing.', 'They’re fishing hands.', 'You don’t fish.', 'I know. Hold them anyway.'], when: sweet, mood: 'love' },
  { id: 'sweet-list', lines: ['I like your face.', 'It’s just the front of my head.', 'It’s the best side of it.'], when: sweet, mood: 'love' },
  { id: 'sweet-walk', lines: ['Shall we walk to the end?', 'We’ve been to the end.', 'It’s different every time you’re there.', 'That was nearly smooth.'], when: sweet, mood: 'love' },
  { id: 'sweet-stars', lines: ['I’ve named a star after you.', 'Which one?', 'That one. It’s moving.', 'That’s a boat.', 'It’s a very good boat.'], from: 1230, when: sweet, mood: 'love' },
  { id: 'sweet-toast', lines: ['I made you toast.', 'It’s shaped like a heart.', 'It’s shaped like an accident. But yes.'], from: 360, until: 640, when: both(sweet, sameRoof), mood: 'love' },

  // Just made up.
  { id: 'made-up', lines: ['So. We’re all right?', 'We’re all right.', 'Good. I’d run out of ways to not look at you.'], when: (s, a, b) => justMended(s, a.id, b.id), mood: 'happy' },
  { id: 'made-up2', lines: ['I’d written you a stern letter.', 'Can I see it?', 'I used the back for a shopping list.', 'You’ve spelled “eggs” very sternly.'], when: (s, a, b) => justMended(s, a.id, b.id), mood: 'happy' },

  // Work.
  { id: 'job-ferry', lines: ['How was the ferry?', 'It went over there.', 'And then?', 'I don’t want to spoil it. It came back.'], when: (_, __, b) => /ferry|deck/i.test(b.job ?? '') && !/bak/i.test(b.job ?? '') },
  { id: 'job-bake', lines: ['Forty-two buns this morning.', 'Is that a lot?', 'Ask my elbow.'], when: working(/bak/i), until: 900 },
  { id: 'job-late', lines: ['I nearly missed work.', 'What happened?', 'I got there.'], when: (_, a) => !!a.job },
  { id: 'job-none', lines: ['What is it you do, exactly?', 'About what?', 'That answers it nicely.'], when: (_, a, b) => !!a.job && !b.job && grown(b) },
  { id: 'job-tired', lines: ['Long day?', 'Usual length.', 'It’s how they’re stacked, isn’t it?'], when: (_, __, b) => !!b.job, from: 960, until: 1290 },
  { id: 'job-post', lines: ['Any post?', 'A postcard for you.', 'Who from?', 'I didn’t read it. It’s raining in Whitby and Jean says hello.'], when: (_, __, b) => /post|letter/i.test(b.job ?? '') },

  // Hobbies.
  { id: 'hob-build', lines: ['What are you building?', 'I’ll know when it’s finished.', 'How will you know it’s finished?', 'There’ll be no wood left.'], when: (_, __, b) => /build|wood|carp/i.test(b.hobby ?? '') },
  { id: 'hob-read', lines: ['Good book?', 'Somebody’s about to do something foolish.', 'Who?', 'Everybody. It’s chapter nine.'], when: (_, __, b) => /read|book/i.test(b.hobby ?? '') },
  { id: 'hob-paint', lines: ['Is that me?', 'It’s a heron.', 'It’s got my nose.'], when: (_, __, b) => /paint|draw/i.test(b.hobby ?? '') },
  { id: 'hob-music', lines: ['Was that you practising?', 'Could you hear it?', 'The gulls left in an orderly fashion.'], when: (_, __, b) => /music|sing|fiddle|piano|whistl/i.test(b.hobby ?? '') },
  { id: 'hob-cook', lines: ['It needs something.', 'Salt?', 'Another go.'], when: keen(/cook|bak/i) },
  { id: 'hob-garden', lines: ['I’ve got one tomato.', 'Congratulations.', 'We’re dividing it on Thursday. You’re down for a sixth.'], when: keen(/garden|grow|lemon|plant/i) },
  { id: 'hob-fish', lines: ['Catch anything?', 'A boot.', 'Again?', 'I’m two boots off a full set of boots.'], when: (_, __, b) => /fish/i.test(b.hobby ?? '') || b.quirks.includes('old-salt') },
  { id: 'hob-none', lines: ['I should take something up.', 'Like what?', 'The carpet, maybe.'], when: (_, a) => !a.hobby },

  // Cats.
  { id: 'cat-named', lines: ['{cat} was on your roof.', 'Doing what?', 'Supervising.'], when: cats },
  { id: 'cat-fish', lines: ['{cat} brought me a fish.', 'That’s kind.', 'It was my fish.'], when: cats },
  { id: 'cat-vote', lines: ['{cat} likes me best.', 'What makes you say that?', 'Only blinked at me once. The rest of you got the back.'], when: cats },
  { id: 'cat-chosen', lines: ['I’ve got a cat now.', 'Did you choose it?', 'Nobody told me I was being interviewed.'], when: chosen },
  { id: 'cat-lap', lines: ['I couldn’t get up. Cat.', 'For how long?', 'I’ve missed two meals and a birthday.'], when: chosen },
  { id: 'cat-proper', quirk: 'cat-person', lines: ['Hello, {cat}.', 'I’m {you}.', 'I was talking to the cat.'], when: cats },

  // What each sort of person is like.
  { id: 'q-owl', quirk: 'night-owl', lines: ['I had an idea at three this morning.', 'What was it?', 'I wrote it down. It says “more boats”.'] },
  { id: 'q-early', quirk: 'early-tide', lines: ['You missed a sunrise.', 'I’ve seen one.', 'This one had pink in it.', 'They’ve all got pink in them.'], until: 720 },
  { id: 'q-salt', quirk: 'old-salt', lines: ['There’s weather coming.', 'When?', 'Oh, at some point.'] },
  { id: 'q-tidy', quirk: 'just-so', lines: ['I moved your rug.', 'Where to?', 'Four degrees that way. You can breathe now.'] },
  { id: 'q-host', quirk: 'host', lines: ['You’ll have a biscuit.', 'I’m really all right.', 'That wasn’t the question part.'] },
  { id: 'q-chat', quirk: 'chatterbox', lines: ['I won’t keep you.', 'You said that an hour ago.', 'And have I been wrong yet?'] },
  { id: 'q-worry', quirk: 'worrier', lines: ['What if the rope breaks?', 'There are four ropes.', 'So four times the worry.', 'I’d stop counting ropes.'] },
  { id: 'q-stub', quirk: 'stubborn', lines: ['I don’t need any help.', 'I didn’t offer.', 'Good. Hold this.'] },
  { id: 'q-show', quirk: 'show-off', lines: ['Did you see me on the rail just now?', 'I saw the splash.', 'That was the encore.'] },
  { id: 'q-star', quirk: 'stargazer', lines: ['That one’s Orion.', 'That’s the lighthouse.', 'He’s got very low.'], from: 1230 },
  { id: 'q-home', quirk: 'homebody', lines: ['I went out today.', 'Where?', 'Here. This is it. I’m out.'] },

  // Particular people.
  { id: 'finn-pike', who: 'finn', lines: ['I had him on the line for an hour.', 'The fish?', 'The harbourmaster. He wanted a chat.'] },
  { id: 'finn-hands', who: 'finn', lines: ['It was as long as my arm.', 'Your arm was longer on Tuesday.', 'It’s been a long week for my arm.'] },
  { id: 'finn-swim', who: 'finn', lines: ['I can’t swim, you know.', 'You’ve lived on a boat for fifty years.', 'That’s how come I’ve never got off it.'] },
  { id: 'finn-oda-tale', who: 'finn', to: 'oda', lines: ['That goat story. I was there.', 'You were asleep.', 'I was there, asleep.'], mood: 'happy' },
  { id: 'oda-finn-soup', who: 'oda', to: 'finn', lines: ['You’ve got soup in your beard.', 'That’s from yesterday.', 'I wasn’t accusing it of being fresh.'] },
  { id: 'oda-young', who: 'oda', lines: ['I was thrown out of a circus once.', 'What for?', 'For good. It was a very tall horse.'] },
  { id: 'oda-hill', who: 'oda', lines: ['People ask if I need a push.', 'What do you tell them?', 'That I’m parked.'] },
  { id: 'oda-pip', who: 'oda', to: 'pip', lines: ['How fast did you say?', 'As fast as you can!', 'I hope nobody’s watching. Hold on.'], mood: 'happy' },
  { id: 'noor-count', who: 'noor', lines: ['I dreamt about rolls.', 'Nice ones?', 'They were short by two. I’m still upset.'], until: 780 },
  { id: 'noor-taste', who: 'noor', lines: ['Is it dry?', 'It’s cake.', 'So it’s dry.', 'It’s lovely!', 'You said that very fast.'] },
  { id: 'noor-theo', who: 'noor', to: 'theo', lines: ['If you ever get a second lemon…', 'You’ll be the first to know.', 'I’ve only got the one recipe. It’s been waiting two years.'] },
  { id: 'theo-lemon2', who: 'theo', lines: ['I read to the lemon last night.', 'What did you read?', 'A recipe. I realised halfway through. I had to make up the ending.'] },
  { id: 'theo-pip', who: 'theo', to: 'pip', lines: ['Why are your socks in the greenhouse?', 'They were wet.', 'They’re growing.', 'So it’s working.'] },
  { id: 'theo-worm', who: 'theo', lines: ['Met a very promising worm.', 'Promising what?', 'Drainage.'] },
  { id: 'wren-cape', who: 'wren', lines: ['I’m thinking of a cape.', 'To wear?', 'To arrive in. It’s different.'] },
  { id: 'wren-list', who: 'wren', lines: ['You’re on the list.', 'What list?', 'It’s one list. Everyone’s on it. That’s why it’s good.'] },
  { id: 'wren-dawn', who: 'wren', lines: ['I saw the morning today.', 'What did you think?', 'Very bright. Badly attended.'], until: 780 },
  { id: 'wren-finn', who: 'wren', to: 'finn', lines: ['Have you ever danced?', 'In 1968.', 'How did it go?', 'I’m still not allowed in Hull.'] },
  { id: 'pip-tooth', who: 'pip', lines: ['I found a tooth.', 'Is it yours?', 'I counted. No.'] },
  { id: 'pip-dry', who: 'pip', lines: ['I’ve been dry for an hour.', 'Are you all right?', 'It’s itchy.'] },
  { id: 'pip-shell', who: 'pip', lines: ['You can hear the sea in this.', 'You live on the sea.', 'So it’s accurate.'] },
  { id: 'pip-ellis', who: 'pip', to: 'ellis', lines: ['What’s that book about?', 'Loneliness, mainly.', 'Has it got a shark in it?', 'It could do with one.'] },
  { id: 'mara-shelf', who: 'mara', lines: ['I could put a shelf there.', 'For what?', 'For having a shelf.'] },
  { id: 'mara-ellis', who: 'mara', to: 'ellis', lines: ['Hold this end.', 'What is it?', 'Your bookcase. Don’t look down.'] },
  { id: 'mara-measure', who: 'mara', lines: ['How tall are you?', 'Why?', 'I’ve made a doorway and I’m feeling hopeful.'] },
  { id: 'ellis-hush', who: 'ellis', lines: ['I’ve been thinking of joining in more.', 'With what?', 'Oh, I haven’t got as far as a subject.'] },
  { id: 'ellis-glasses', who: 'ellis', lines: ['Have you seen my glasses?', 'You’re wearing them.', 'Then I should have seen them.'] },
  { id: 'ellis-ending', who: 'ellis', lines: ['I read the last page first.', 'Why?', 'I like to know who’s going to be worth meeting.'] },

  // What the favours left behind.
  { id: 'after-lemon', who: 'theo', lines: ['It’s happier at yours.', 'It’s a lemon.', 'It’s a lemon with a view.'], when: (s) => typeof s.facts['lemon.end'] === 'string' },
  { id: 'after-crumbs', who: 'noor', lines: ['I dropped a crumb on purpose.', 'How was it?', 'Awful. I’m going to try again on Sunday.'], when: (s) => typeof s.facts['crumbs.end'] === 'string', mood: 'happy' },
  { id: 'after-party', who: 'wren', lines: ['Fridays are full now.', 'Of what?', 'Fridays.'], when: (s) => typeof s.facts['party.end'] === 'string' },
  { id: 'after-museum', who: 'pip', lines: ['The museum had a visitor.', 'Who?', 'Me. I signed the book twice.'], when: (s) => typeof s.facts['museum.end'] === 'string', mood: 'happy' },
  { id: 'after-scarf', who: 'oda', to: 'finn', lines: ['Are you wearing the thing I made?', 'In spirit.', 'And on your body?', 'Also in spirit.'], when: (s) => typeof s.facts['scarf.end'] === 'string' },
  { id: 'after-nook', who: 'ellis', lines: ['I’ve got a corner now.', 'Everyone’s got corners.', 'This one’s got me in it.'], when: (s) => typeof s.facts['nook.end'] === 'string', mood: 'happy' },

  // Rows. Both sides are always a little bit right.
  { id: 'wash', lines: ['Whose turn is it to wash up?', 'Yours. It’s always yours.', 'I walked into that.'], tiff: true, mood: 'cross', when: sameRoof, why: '{a} and {b} have had words about the washing up', sorry: ['I’ve done the washing up. All of it.', 'Even the pan?', 'The pan’s soaking. I’m sorry, not a miracle.'] },
  { id: 'window', lines: ['Were you going to shut that window?', 'Was I?', 'It’s been open since Tuesday.'], tiff: true, mood: 'cross', when: sameRoof, why: '{a} and {b} disagree about a window', sorry: ['I’ve shut the window.', 'I was just about to open it. For you.', 'Halfway, then?', 'Halfway.'] },
  { id: 'snore', lines: ['You snore.', 'I breathe with conviction.', 'The neighbours have complained. In writing.'], tiff: true, mood: 'cross', when: sameRoof, why: '{a} says {b} snores. {b} says otherwise', sorry: ['I shouldn’t have called it a foghorn.', 'The ferry did turn round.', 'It was a very calm sort of foghorn.'] },
  { id: 'row-saw', lines: ['Must you saw things at breakfast?', 'The saw doesn’t know it’s breakfast.', 'You do, though.'], tiff: true, mood: 'cross', who: 'ellis', to: 'mara', until: 720, why: 'Ellis has had enough of sawing at breakfast', sorry: ['I’ve bought you earplugs.', 'I’ve oiled the saw.', 'Shall we just have breakfast?'] },
  { id: 'row-rope', lines: ['This is my rope. You’ve given it back shorter.', 'It was always that long.', 'It used to reach!'], tiff: true, mood: 'cross', when: apart, why: '{b} borrowed {a}’s good rope and it came back shorter', sorry: ['I’ve found the other half of the rope.', 'Where was it?', 'Being useful. I’m sorry.'] },
  { id: 'row-music', lines: ['Was that you, singing at midnight?', 'It was barely eleven.', 'It was barely singing.'], tiff: true, mood: 'cross', when: apart, why: '{a} said a thing about {b}’s singing', sorry: ['I’ve been humming that tune all day.', 'The one you hated?', 'It’s a terrible tune. I can’t stop. I’m sorry.'] },
  { id: 'row-cake', lines: ['You said my cake was “interesting”.', 'It was!', 'People say that about rashes.'], tiff: true, mood: 'cross', when: (_, a) => a.quirks.includes('cake-maker'), why: '{b} called {a}’s cake “interesting”', sorry: ['About the cake.', 'Go on.', 'I went back for thirds. In the dark. I’m sorry.'] },
  { id: 'row-boots', lines: ['Whose boots are these on my clean deck?', 'They’re drying.', 'On me?'], tiff: true, mood: 'cross', when: apart, why: '{b}’s boots have been on {a}’s clean deck', sorry: ['I’ve come in my socks.', 'So I see. They’re wet.', 'It’s a gesture.', 'It’s a puddle. Come in.'] },
  { id: 'row-story', lines: ['You told my story. As yours.', 'I improved it.', 'I was in it! You weren’t even born!'], tiff: true, mood: 'cross', when: (_, a) => a.quirks.includes('storyteller') || a.quirks.includes('fish-tales'), why: '{b} told {a}’s best story, and got the ending wrong', sorry: ['I told them it was your story.', 'And?', 'They said it was better when you did it. It was. I’m sorry.'] },
  { id: 'row-plant', lines: ['Who’s been watering my ferns?', 'They looked thirsty.', 'They look drowned!'], tiff: true, mood: 'cross', when: (_, a) => a.quirks.includes('green-thumb'), why: '{b} watered {a}’s ferns. A great deal', sorry: ['I’ve brought your fern a card.', 'What does it say?', '“Get dry soon.” I’m sorry.'] },
  { id: 'row-late', lines: ['You said eight.', 'It’s eight somewhere.', 'It’s cold supper here.'], tiff: true, mood: 'cross', from: 1080, when: friends, why: '{b} was late for supper. {a}’s pie took it personally', sorry: ['I’m early.', 'You’re a day late.', 'Then I’m very early for next time. I’m sorry.'] },
  { id: 'row-draughts', lines: ['You moved my piece.', 'The house tilted.', 'It tilted in your favour.'], tiff: true, mood: 'cross', when: friends, why: '{a} and {b} fell out over a game of draughts', sorry: ['You won. I’ve thought about it.', 'I did cheat a little.', 'I know. So did I. Rematch?'] },
];
export const GREETINGS: Record<string, string[]> = {
  finn: ['Ahoy. Got the kettle on?', 'Morning, or thereabouts.', 'Mind the third plank.', 'Wind’s behaving itself.'],
  noor: ['Fresh this morning.', 'Don’t look at my apron.', 'I brought a loaf. It’s fine. It’s nearly fine.', 'Is it a bad time? I can go.'],
  theo: ['Seen the lemon?', 'Lovely growing weather.', 'Your planters look cheerful.', 'I’ve wiped my boots. Mostly.'],
  wren: ['You’re coming on Friday, yes?', 'Loving that deck.', 'I’m not stopping. Shall I sit here?', 'Don’t get up. Do look up, though.'],
  pip: ['I found a thing!', 'Watch this!', 'Guess what’s in my pocket.', 'I’m not dripping. Much.'],
  oda: ['Afternoon, dear.', 'I can see you, you know.', 'Budge up. I’ve brought my own seat.', 'Don’t fuss. Put the kettle on.'],
  mara: ['Hello, you!', 'Come over!', 'Need anything put up? Or taken down?'],
  juno: ['Permission to come aboard. I’m aboard.', 'Don’t mind me. I’m only looking at your knots.', 'I counted the planks. You’ve one too many.'],
  ellis: ['Oh. Hello.', 'Nearly finished this chapter.', 'I came out. On purpose.'],
};
export const FALLBACK_GREETINGS = ['Hello there.', 'Lovely day for it.', 'Only me.'];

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
/** Saying sorry when it was the other one who should have. */
export const SORRY: string[][] = [
  ['I came to say sorry.', 'I was going to say it first.', 'Then we’re level. Kettle?'],
  ['I’ve forgotten what it was about.', 'I haven’t.', 'Was I right?', 'No.', 'Then I’m sorry.'],
  ['Shall we stop?', 'I stopped on Tuesday. I was waiting for you.', 'You could have said.'],
];
/** What a go-between says at the door. */
export const PEACE: string[][] = [
  ['{them} says sorry.', 'In those words?', 'In a lot more words. I’ve tidied them.'],
  ['{them} misses you.', '{them} said that?', '{them} looked at your chair and sighed. It was very clear.'],
];
/** At a door with a lightning flag over it. */
export const KNOCKS = ['Knock knock. Is it safe?', 'I’ll just knock.', 'I saw the flag. Shall I come back?'], ANSWERS = ['Come in. Mind the silence.', 'It’s safe. Don’t mention it.', 'Come in. We’re not talking, but you can.'], LEFT = 'I’ll come back when it’s blown over.';
export const STRANDED = ['Well. I appear to be shut in.', 'There used to be a way out of here.', 'I’ll just… go round.'];
export const REFUSALS = ['I can’t get to that.', 'There’s no way through to there.'];
