/** Everything people say about being asked round, being there, and having been. */
import type { Id } from '@/core/types';
import type { Occasion } from '../contracts';

type Lines = Record<Id, string[]>;
/** Coming over right now. */
export const YES: Lines = {
  finn: ['Now? I’ve got one boot on. Give me a minute for the other.', 'Is there tea? I’m already walking.', 'I’ll bring the story about the eel.'],
  noor: ['Oh! Yes. I’ll bring something. Don’t say don’t.', 'Now? I’m covered in flour. Is that all right?', 'I’d love to. I’ll just check the oven. Twice.'],
  theo: ['Lovely. I’ll tell the lemon where I’m going.', 'On my way. Whistling, probably.', 'Go on, then. It’s a good day for it.'],
  wren: ['I was hoping somebody would ask. I’ve been dressed since noon.', 'I’ll make an entrance. Leave me a doorway.', 'Yes. Is there anyone I should ignore?'],
  pip: ['YES! Do I need shoes?', 'I’m already halfway there!', 'Can I bring my jar?'],
  oda: ['I’ll come. I’m not being pushed, mind.', 'If there’s a kettle involved, dear.', 'Give me five minutes. I corner slowly.'],
  mara: ['Try and stop me.', 'Yes! Do you need anything holding up?'], ellis: ['Oh. Yes. I’ll finish this page. This chapter. I’ll be there.', 'I could come out. I’ll come out.'],
};
export const YES_ANY = ['That sounds nice. I’ll come now.', 'I’m on my way.', 'I’d like that.'];
/** Yes to something planned. */
export const LATER: Record<Occasion, string[]> = {
  tea: ['Tea. Yes. I’ll bring an opinion about biscuits.', 'I’ll be there. I’ll be early. I’m sorry in advance.', 'Is it proper tea? Then yes.'],
  supper: ['I’ll come hungry. I’ve started already.', 'Supper! I’ll bring a pudding, or a reason.', 'I’ll be there. I eat everything except olives.'],
  party: ['A party? I own a shirt for that.', 'I’ll dance if somebody else goes first.', 'I’m coming. I won’t be the last to leave. I will.'],
  story: ['Is it the one with the goat?', 'I’ll bring a cushion and keep quiet. Mostly quiet.', 'I do like a story where I’m not in it.'],
  music: ['I can hum. I’ve been told not to.', 'I’ll clap. I’m a good clapper.', 'Lovely. Who’s playing? No, don’t tell me.'],
};
export const LATER_OWN: Record<Id, Partial<Record<Occasion, string>>> = {
  finn: { tea: 'I’ll be there before the kettle is.', supper: 'If it’s fish, I probably know him.', story: 'I’ll bring one of mine, in case yours runs out.', music: 'I know a shanty. It’s got forty verses. I know nine.' },
  noor: { supper: 'I’ll bring bread. And more bread, in case of the first bread.', party: 'I’ll come. I may stand near the plates.', tea: 'I’ll bring a cake. It’ll be fine. It’ll be dry.' },
  theo: { supper: 'I’ll bring a lettuce. He’s ready.', party: 'I’ll be there. I’ve got a dance. It’s mostly knees.', music: 'I know three tunes. One of them’s finished.' },
  wren: { party: 'Darling. I’ve been ready since Tuesday.', story: 'I’ll do the voices, whether or not there are voices.', tea: 'Tea is a small party. I’ll dress for a small party.', music: 'I’ll need a light, and nobody in it.' },
  pip: { party: 'Is there going to be JELLY?', supper: 'Can I sit next to the big spoon?', story: 'Is it scary? It has to be a bit scary.' },
  oda: { story: 'I’ll tell one. You’ll need to sit down.', party: 'I’ll come. Clear the floor, I turn on a sixpence.', tea: 'I’ll bring the cake. You bring the listening.' },
};

/** Why not. {name} is whoever they would rather be with, or has upset them. */
export const NO = {
  asleep: ['Zzz. No. Zzz.', 'They’re asleep. One foot is out of the blanket, and it looks happy.'],
  night: ['It’s the middle of the night. I’ve got my good pyjamas on.', 'Ask me when the sun’s got its shoes on.'],
  work: ['I’m at work. I’m waving, but you can’t see it.', 'Can’t. Work. It’s the thing I do instead of this.'],
  away: ['Not here just now. There’s a note on the door. It says “Back”.'],
  out: ['I’m at {name}. There’s cake. I’m not made of stone.', 'I’m round at {name}. One set of biscuits at a time.'],
  busy: ['I’m in the middle of something. I couldn’t tell you what.', 'Not now. If I put this down it’ll never pick up again.'],
  huff: ['Is {name} going to be there? Then I’m washing my hair.', 'I’m not speaking to {name}. I’d have to do it all evening.'],
  just: ['I was there an hour ago. You’ve still got my cup.', 'Again? You’ll want me to pay rent.'],
  bedtime: ['That’s after bedtime. I checked. I checked with everyone.', 'I’m not allowed out after lamplight. I’m only little. On paper.'],
  early: ['I’m up before the gulls. I’d be asleep in the soup.', 'That’s past my bedtime, and I’ve got a very strict bedtime.'],
  lie: ['At that hour? I don’t exist yet.', 'I’ll be asleep. Beautifully.'],
  shift: ['I’m working then. Save me something with a lid on.', 'I’ll be at work. Think of me whenever it goes quiet.'],
  way: ['I’d love to. I can’t get aboard. There’s something in your gangway.'],
  moored: ['They’re moored with a friend. They have their own kettle, and their own plans.'],
};

/** Coming through the door. */
export const ARRIVE: Lines = {
  finn: ['I followed my nose. It’s a good nose.', 'I’ve brought a fish. It’s for later. Much later.'], noor: ['I’ve brought a loaf. And a spare loaf.', 'Am I early? I walked round twice.'],
  theo: ['I’ve brought a lettuce. Be gentle.', 'Something smells marvellous. It’s not me, is it?'], wren: ['I’m here. You can begin.', 'Oh, it’s everyone. Good. I dressed for everyone.'],
  pip: ['I’m here! I’m mostly dry!', 'Is there a big spoon?'], oda: ['Nobody get up. I haven’t.', 'I heard there’d be food. Also people, I suppose.'],
  mara: ['Come in, come in!'], ellis: ['Hello. Yes. Come in.'],
};
export const ARRIVE_ANY = ['Only me.', 'I’ve brought something. It’s in a tin.', 'What a lovely lot of people.'];
export const WELCOME = ['Come in, come in. Mind the everything.', 'You made it. Coats anywhere.', 'There’s tea. There’s always tea.', 'Sit wherever’s left.', 'Good. Now it’s started.'];
export const FAREWELL: Lines = {
  finn: ['That’s me. The boat will be wondering.', 'Best soup since ’74. Night, all.'], noor: ['I’ve got to be up for the bread. It was lovely. Was it? It was.', 'I’ve wrapped you the leftovers. And the wrapping.'],
  theo: ['Right. Somebody small is asleep on their feet.', 'I’ll be whistling this all week.'], wren: ['I’m leaving while they still want more.', 'Don’t look at me go. All right, do.'],
  pip: ['That was the BEST one.', 'I’m not tired. I’m just lying down standing up.'], oda: ['I’ll see myself down. No pushing.', 'Same again soon, dear. Louder.'],
};
export const FAREWELL_ANY = ['That was lovely. Thank you.', 'I should go. I don’t want to, but I should.', 'Lovely evening. Lovely chairs.'];
export const CALL = {
  tea: ['Tea’s up. Sit, sit.', 'It’s poured. Who’s having the big cup?', 'Tea. And something flat that was meant to rise.'],
  supper: ['It’s ready. It’s hot. It’s mostly on the plates.', 'Supper. Sit before it does something else.', 'Come and eat. Bring your own elbows.', 'It’s on the table. Most of it’s on the table.'],
};
export const TABLE = ['Pass the salt. No, the other salt.', 'Who made this? I’d like to marry it.', 'Is there more, or was that the more?', 'Elbows. Mine, I mean. They’re in the butter.', 'I’ll have what I’m already having.', 'Nobody talk to me for one minute.', 'To the cook.', 'I’m saving room. I’m not sure for what. More of this.'];
export const HUMMING = ['♪ Oh, the ferry was late and the kettle was on ♪', '♪ and my love had a hat like a lemon meringue ♪', '♪ dee dum, something something, the sea ♪', '♪ and she never came back for her umbrella ♪', '♪ so roll me home, but not too fast ♪', '♪ I’ve forgotten this bit, but it’s sad ♪', '♪ and we all fell in, and we all got out ♪', '♪ one more time, with the elbows ♪'];

/** Told properly, with pauses. */
export const STORIES: { who?: Id; quirk?: string; name: string; lines: string[] }[] = [
  { who: 'oda', name: 'the one with the goat', lines: ['It was the last ferry of the year, and there was a goat on it.', 'The goat had a ticket. Remember that.', 'Halfway over, the inspector gets up. Big man. Small hat.', '“Tickets,” he says. And nobody can find theirs. Nobody.', 'Except the goat.', 'So forty of us were put off at the next stop. And she sailed on. Alone. First class.'] },
  { who: 'oda', name: 'the trombone in the fog', lines: ['You couldn’t see your own hand that night. Mine was somewhere in Hull.', 'And out of the fog comes a trombone. Just the sound of it.', 'Low. Sad. A bit flat.', 'We followed it for two hours, thinking it was the harbour horn.', 'It was a man called Derek, in a rowing boat, also lost.', 'He’d been following us.'] },
  { who: 'finn', name: 'the eel that knew his name', lines: ['I’ve never told anybody this. Except Tuesday.', 'I’m out past the light. Flat calm. And something says, “Finn.”', 'I look down. It’s an eel. Long as this jetty.', 'I said, “How do you know my name?”', 'He said, “It’s painted on your lunch.”', 'We shared the lunch. Lovely manners. Wouldn’t touch the pickle.'] },
  { who: 'finn', name: 'the size of the cod', lines: ['She was this big. No. Move back. This big.', 'She towed me to Denmark. I’d only gone out for milk.', 'In Denmark they gave her a medal.', 'I got a bun.', 'Every year she sends a card.', 'You can laugh. It’s got a stamp on.'] },
  { who: 'wren', name: 'their one night in the opera', lines: ['Picture it. Three thousand people. A chandelier. Me.', 'I had no lines. I was “a servant, with tray”.', 'The soprano faints. There is silence. Everybody looks at the tray.', 'So I sang the menu.', 'All of it. The soup went up at the end. People wept.', 'I’ve not been asked back. You can’t follow that. Even I can’t.'] },
  { quirk: 'bookish', name: 'the lighthouse that read aloud', lines: ['There was a keeper who read to the ships. Every night, out of the window.', 'The ships started coming in closer, to hear.', 'Too close, really. Eleven of them, in a ring, engines off.', 'And one night he gets to the last page, and he stops.', '“It’s been torn out,” he says.', 'They’re still there. They think he’ll find it.'] },
  { quirk: 'cake-maker', name: 'the cake that went to sea', lines: ['It was a wedding cake. Five floors. It had more floors than the hotel.', 'We put it on the ferry. On its own seat. By the window.', 'And the ferry left. And we didn’t.', 'It went back and forth all day. People were very moved.', 'By the evening it was down to three floors, and engaged to a postman.'] },
  { name: 'the night everybody’s house drifted', lines: ['It was so calm that nobody noticed the ropes had gone.', 'We all went to bed in one order and woke up in another.', 'I put my foot out of the door and said good morning to the wrong family.', 'They gave me breakfast. They thought I was the cousin.', 'I went to that cousin’s wedding, in the end. As the cousin.'] },
];

export const DISHES: { who?: Id; quirk?: string; names: string[] }[] = [
  { who: 'noor', names: ['Noor’s onion tart', 'Noor’s bread with a whole dinner inside it'] }, { who: 'mara', names: ['Mara’s structural pie', 'a stew with good foundations'] },
  { who: 'ellis', names: ['Ellis’s soup, from a book', 'a risotto that took two chapters'] }, { quirk: 'old-salt', names: ['a chowder with a past'] }, { quirk: 'cake-maker', names: ['a pie the size of a hat'] },
  { quirk: 'green-thumb', names: ['a very local salad and a less local pie'] }, { names: ['the big fish pie', 'stew, with a lid of cheese', 'something golden from the oven', 'pancakes, in the end', 'a pot of something with dumplings'] },
];
export const CAKES = ['lemon cake', 'a ginger loaf', 'scones that leaned', 'toast, cut into sails', 'a seed cake with opinions', 'shortbread anchors'];

export const NAMES: Record<Occasion, { name: string; at: string; of: string; ask: string; about: string }> = {
  tea: { name: 'Tea', at: 'for tea', of: 'tea', ask: 'Ask them for tea', about: 'Something warm, something sweet, and somewhere to sit.' },
  supper: { name: 'Supper', at: 'for supper', of: 'supper', ask: 'Ask them to supper', about: 'A pot on the cooker and everyone round the table.' },
  party: { name: 'A party', at: 'to a party', of: 'the party', ask: 'Tell them there’s a party', about: 'Dancing, wherever there’s most room for elbows.' },
  story: { name: 'A story evening', at: 'for stories', of: 'the story evening', ask: 'Ask them for stories', about: 'Somebody tells one. Everyone else pretends to believe it.' },
  music: { name: 'Music', at: 'for some music', of: 'the music', ask: 'Ask them for music', about: 'Songs people half know, sung all the way through.' },
};

/** The odd thing that people will still be talking about next week. {a} and {b} were there. */
export const ODD: Record<Occasion, string[]> = {
  tea: ['{a} dunked a biscuit for so long that there was a short silence for it.', '{b} read {a}’s tea leaves. They said “more tea”.', 'The teapot was emptied four times and nobody saw anyone fill it.', '{a} took the smallest slice, three times.'],
  supper: ['{a} proposed a toast to the potatoes, and people stood.', '{b} asked for the recipe. There isn’t one. There was a drawer, and a decision.', '{a} fell asleep holding a fork, very straight.', '{a} and {b} fought over the last spoonful by being polite at it.'],
  party: ['{a} did a dance that nobody could name and everybody then did.', '{b} danced with a coat for a while. The coat had a lovely time.', 'A passing ferry slowed down to look. {a} bowed.', '{a} went home in {b}’s hat, and it suits them both less than they think.'],
  story: ['{b} had heard it before, and gasped a line too early.', '{a} asked what happened to the goat. There was no goat in this one.', 'At the sad part a gull laughed. It was asked to leave.', '{a} is now sure that it all happened to {a}.'],
  music: ['{a} knew all the words and none of the tune. {b} had it the other way round.', 'They sang the last verse twice, because nobody had agreed on it.', 'A boat out in the dark joined in on the chorus. Nobody knows whose.', '{b} clapped on the wrong beat until it became the right one.'],
};
export const pickOwn = (l: Lines, id: Id, any: string[]): string[] => l[id] ?? any;
