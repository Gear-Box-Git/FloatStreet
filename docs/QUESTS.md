# Quests

How to write one, and the whole list. The rule from the concept page: **a quest is a neighbour with a problem, not a shopping list.** Two answers or more, one of them something the player designs, and the answer stays afterwards.

## How they run
A quest is data in `src/content/quests/<id>.ts` (a story's parts share one file). It is offered, then stepped through, by `src/quests/runner.ts`. Read `noor-crumbs.ts` first: it is a complete, typical favour.

- `steps` run in order unless an effect says `{ do: 'step', step }`. `phase` is the dot on the card: 0 asking, 1 making, 2 after.
- A making step has `tool` (which screen), `goal` (is it done, how far, and a hint) and `talk` starting at `again`.
- Every `again` node offers a choice with id `on` that reopens the tool, and lets the player **change their mind** to each other answer (`when: answerOf(s, ID) !== 'x'`).
- The last step is a goodbye with no goal. When it has been said, the rewards arrive.
- `visitors` come and wait on the player's deck. Anyone spoken to must be Mara, Ellis, Oda or a visitor.
- Text can use `{me}` and any quest variable or fact, such as `{colour}`.
- `goals.ts` has the questions goals ask. Use `noteItems`/`freshItems`, `noteRooms`/`freshRooms` and `noteClothes`/`changedClothes`, so a goal is never met before the player has done anything.
- Parts of a story use `series`, and `when: (s) => rested(s, 'story-1', 2)` for the days between.
- `smallTalk` and `habits` in `legacy.ts` put what happened back on the street: a line people say from now on, someone who now comes by.
- A present is locked by being a present (`locks.ts`). Each `unlock` key is given by one quest only.

## What makes a good one
- **The problem is a person's, and it is specific.** Not "Finn needs a chair" but "Finn has been standing up since Tuesday, because Oda sat in the chair and it is still warm".
- **The answers are different ideas**, not three sizes of one. Two are usually made (in different screens if possible), and one is said, funny, and just as respectable.
- **Goals judge the idea, not the item.** "Somewhere dry to lie down", "two seats that face each other", "a colour the heron can see". Many things should count. Two or three parts, each with a plain hint.
- **It must be possible** with unlocked things, on a starter raft, for about 250 shells, unless `when` makes sure of more. Building at Oda's or a site is free.
- **The talk notices what was made.** At least one line changes with the colour, the print, the place or how much was done.
- **Something stays.** Set a fact `<quest>.end`, and use it in small talk, a habit, or a later quest.
- Nobody is mocked for who they are. Oda is never brave or inspiring; she is busy. Hijab, wheelchair, glasses and age are how people look, not what quests are about.
- Nobody dies, nothing is timed, nobody is cross for long.

## The voice
Plain British English, warm and dry. People say odd things calmly. One joke a line, and stop when it lands. Specific beats clever: eleven tassels, page nine, a goat with a ticket. No morals at the end. No catchphrases: `lines.ts` has used up the kettle, the biscuits and the goat.

| Who | Sounds like |
|---|---|
| Oda | Dry, exact, unimpressed. Was a storyteller for a living. Everything is a better story than it was. |
| Finn | Slow, polite, baffled. Understates feelings, overstates fish. |
| Noor | Quick, anxious, precise about baking and nothing else. Brave when it counts. |
| Theo | Gentle, sincere, optimistic. Talks about plants as colleagues. |
| Wren | Grand announcements in short sentences. They/them. Kinder than they let on. |
| Pip | Ten. Facts, bargains and dampness. Lives with Theo, her uncle. |
| Mara | Practical, big-hearted, cannot leave a screw alone. |
| Ellis | Shy, bookish, precise. Funniest when pretending not to be upset. |
| Juno | Works the ferry's ropes. Blunt, cheerful, travels light. Whistles. Sea legs on land. |

Mechanics the tests check: a line is 135 letters or fewer and a choice 42; summaries 62, titles 30, tasks 70. Curly quotes only (’ “ ”). At most one exclamation mark, and rarely. Icons come from the list in `tests/quests.test.ts`.

## Testing
Each content file has `tests/quests/<same name>.test.ts`, which calls `playQuest(id, ways, before?)`. A way lists what to `say`, what to `make`, and words that must `also` be heard. The harness plays it in the real game, closes and reopens the game half way, leaves the tool and comes back, and fails if any line can never be heard. Make things through real commands (`p.game.store.dispatch('room.add', …)`, `item.add`, `room.style`, `exterior.set`, `resident.wear`) so the test also proves the rules allow it. Use `p.put` only where the exact spot does not matter.

## The favours
Order 1 to 6 are the scarf, page nine, the crumbs, the party, the lemon and the museum. All need `oda.home`. `juno-bunk`, `noor-dawn`, `fog-lamp` and `juno-tune` need `lost-luggage`. Three minutes each.

| # | Id | Who | The problem | Answers (last one is said, not made) | Present |
|---|---|---|---|---|---|
| 7 | `finn-drip` | Finn | A drip over his bunk. It has a rhythm. He has started to anticipate it. | A dry bed for the night at yours, near nothing that drips · Dress him to sleep under it: a sleep outfit with a hat · Sit up and swap fish stories | `print:anchors` |
| 8 | `lost-luggage` | Juno | New on the ferry. Her case went over the side and is now, she says, travelling without her. One set of clothes, wet. | Kit her out for the ropes: warm, and visible from a wheelhouse · Dress her to match somebody at home, so she looks as if she's from here · Tea while it dries | `railing:rail-rope` |
| 9 | `oda-owls` | Oda | Eleven china owls have faced a wall since the house was raised. She feels judged. | At Oda's: a shelf by a window, so they can look out · At Oda's: a room painted for owls, dark and wise · Give one to each neighbour | `opening:win-lattice` |
| 10 | `noor-dawn` | Noor | Starts at three in the morning and keeps walking off the end of the jetty in the dark. Twice is a habit. | Work clothes that can be seen in the dark · Lights along your deck, for her to steer by · Ask the ferry to want its buns at six | `print:leaves` |
| 11 | `mara-bench` | Mara | Has lost the tape measure. Is measuring things in forearms. The shelf is one forearm out. | A proper bench with a light over it · A whole workshop, or a corner of one, in her colours · Admit it is behind her ear | `siding:siding-batten` |
| 12 | `theo-heron` | Theo | A heron is eating his seedlings, slowly, with eye contact. | Something it won't walk past: flag, hull or rail in a colour that shouts · Dress Theo so loudly that it thinks again · Ask Oda, who knows the heron | `print:ferns` |
| 13 | `pip-den` | Pip | Needs headquarters. The last one was under Theo's bed, and has been hoovered. | An indoor den: rug, light, two low seats, close together · A lookout on deck with a view of the ferry · Under the table, with the rules read aloud | `item` gift, a recipe |
| 14 | `juno-bunk` | Juno | Lodges over a shop with two parrots who only know the shipping forecast. | A bed at yours, and something in her colour: she **moves in** · A bed at Oda's: she lodges there · A hammock on the ferry | `opening:door-half` |
| 15 | `ferry-postcard` | Wren | The ferry wants a postcard of the prettiest raft. Wren has told them it is yours. The boat passes tomorrow. | Repaint the outside: walls and one more thing · A deck so full of green it needs no caption · Everyone stand in a row and look windswept | `print:boats` |
| 16 | `wren-sorry` | Wren | Sat on Finn's barometer. Has been telling him the weather by hand ever since. | Two seats that face each other, and something on a table between them · Dress for an apology: nothing louder than the word sorry · Just say it, now, out loud | `porch:porch-gable` |
| 17 | `ellis-letter` | Ellis | Has owed his sister a letter for six years. It has to be a good one by now. | A desk at a window, with a light · Dress like somebody who writes back · A postcard that says sorry, hello, love | `opening:win-tall` |
| 18 | `fog-lamp` | Juno | Fog. The ferry has been asking the same buoy for directions. | Three lights or more on your deck · Paint the front so it can be seen through soup · Everybody bang a pot | `opening:win-round` |
| 19 | `oda-nine` | Oda | Has invited nine to tea. Owns two chairs, one of which she brought with her. | At Oda's: seats enough, round something · At Oda's: a deck picnic, rugs and low things and shade · Two sittings, like a railway | `wallStyle:scallop` |
| 20 | `juno-tune` | Juno | Whistles one tune. It has no end. The street has begun to walk in time. | A soft room to whistle in: rug, curtains, cushions · Something round her neck to whistle into · Write it an ending | `print:zigzag` |
| 21 | `finn-chart` | Finn | Has drawn a chart of an island he saw once in 1969. Everybody is being kind about it. | A wall the colour of that sea, with something hung on it · A table and lamp, to work out where it was · Believe him | `floorStyle:parquet` |
| 22 | `theo-seeds` | Theo | Planted one packet. It said forty. It meant forty. | Give six of them a home indoors · A deck nursery, in rows, with somewhere to sit and worry · One each, to everyone | `porch:porch-pergola` |
| 23 | `noor-cake` | Noor | The ferry captain is sixty. The cake must be a surprise, and is already the size of the captain. | A table where everything on it shares a colour · Dress the cake's escort: Noor, in her party best · A very small cake, very good | `floorStyle:check` |
| 24 | `mara-stairs` | Mara | Has never seen over the boathouse. It is starting to feel personal. Needs a raft for six. | Build upstairs: any room on the first floor · A new roof, so the house stands taller · Stand on Ellis | `roof:roof-terrace` |
| 25 | `pip-portrait` | Pip | Picture day. Last year's was mostly elbow. | Dress her as what she wants to be · Paint a wall worth standing in front of · Elbow again, on purpose | `print:daisy` |
| 26 | `gull-lodger` | Ellis | The gull with the look has moved on to the roof. It has brought things. | Make the roof somewhere a gull would not be seen dead: new colours, bold · Give it a better address on the deck · Agree terms | `print:gulls` |

## The life stories
Three parts each, two days or more between parts. Later parts remember earlier ones, and how it ends depends on what the player chose. Five minutes a part. `when` for part one: `tally(s) >= n`.

People move, marry and change jobs in these, so a story also waits for the favours it would make untrue. If you write a favour that needs somebody where they started, add it to the list here and to `when`.

| Story | Waits for | Because |
|---|---|---|
| `small-boat-2` | `finn-drip` | He leaves the bunk with the drip |
| `other-oven-1` | `noor-crumbs`, `noor-dawn` | She stops baking for the ferry |
| `two-parties-1` | `lost-luggage`, `wren-party` | Fridays have to be Wren’s first |
| `unfinished-1` | `mara-bench` | Dad sends her a bench |
| `bottle-1` | `pip-museum` | The letters ask after the collection |
| `tie-up-1` | `juno-bunk`, `noor-dawn`, `fog-lamp`, `juno-tune`, `two-parties-3`, `light-3` | She may be at sea by the end |

Habits for Noor and Juno ask `noorAbout(s)` and `junoAshore(s)`, in `street.ts`.

**1. A very small boat** (`small-boat-1..3`, Finn and Oda, n = 4). Finn misses his lodger and will not say so; he says he misses the soup.
1. *Soup for two.* He has asked Oda to supper and has one bowl. A table for two on your deck · Dress him for it, party best · Tell her he counts the spoons. Bond and a little love. Present `wallStyle:sprig`.
2. *Two front doors.* They want to marry. She will not leave her house, he will not leave his boat. At Oda's: a room or corner for Finn, in his colours · A light on each deck, so each can see the other is in · Leave them to argue; they are enjoying it. Fact `finnoda.live` = `together` or `apart`. Present `opening:win-arch`.
3. *A very small boat.* The wedding. The boat holds two and a half people. Dress both of them, to match somehow · Dress your deck for everybody who won't fit · The ferry captain does it, mid-crossing, between two buoys. If `together`, Finn moves in with Oda. Hearts on the flag. Present `print:scallops`, a recipe, 240 shells.

**2. The other oven** (`other-oven-1..3`, Noor, n = 7). A new job.
1. *Head of Buns.* The ferry line offers her the big kitchen in the city. Dress her for the interview, work outfit · Practise in a kitchen that looks the part (yours) · Ask what she would miss. Present `print:chequer`.
2. *Trial week.* She is away days, back nights. Ellis is covering the buns. They are load-bearing. Fix up your kitchen so he can cope · Something of hers to take along: her colours · Tell the ferry the truth about Ellis. Present `deck:deck-parquet`.
3. *What Noor wants.* A stall of her own, on your deck, to try it out → `bakery` · A proper send-off, dressed for the city → `city`, home at weekends · Both, badly, until she knows → `both`. `about` sets her job. Present `floorStyle:terrazzo`.

**3. Two parties** (`two-parties-1..3`, Wren and Juno, n = 10). A rivalry. Needs `lost-luggage`.
1. *Friday.* Both have promised everyone a party on the same Friday. Lightning. Help Wren: a deck with one idea · Help Juno: a room to dance in · Say nothing and own two hats. Fact `parties.side`. Feud on. Present `railing:rail-picket`.
2. *Whose bunting.* Decorations go missing. Pip knows; Pip is wearing some. Dress the go-between so both sides trust them · Make something neither can beat, on neutral ground (your deck) · Tell each what the other said, nicely improved. Present `opening:door-garden`.
3. *One Friday.* It ends as one party, as a yearly contest, or as two parties and one queue between them. Feud off. A recipe, 240 shells.

**4. Page three hundred** (`page-300-1..3`, Ellis, n = 13). He is writing a novel about a harbour. It is not about this harbour.
1. *Not about anybody.* He needs somewhere to write that isn't about reading. · A study or a corner with a desk and nothing to look at · Dress as the detective, to see if it fits · Write on the ferry, both ways. A recipe.
2. *The woman with the owls.* Oda has read a page. She has notes. She is not angry; she wants more lines. · Mend it with a proper reading at Oda's: seats and a lamp · Give the character a disguise: dress Oda as somebody else entirely · Put in more owls. Present `wallStyle:panel`.
3. *The end, or near it.* A launch on your deck · Print a cover: a finish of the player's, on something in the house · One copy, for the shelf. A recipe, 240 shells.

**5. The unfinished boat** (`unfinished-1..3`, Mara, n = 9). Her dad, alive and well in a flat with no water near it, has sent on his tools and half a model boat.
1. *A crate from Dad.* Make room for his bench · Hang his things where they will be looked at · Leave it shut until Sunday. Present `siding:siding-shake`.
2. *What it was going to be.* The boat has no plans. Dad says she would know. · Paint a real thing in the boat's colours: your hull · Work out how he works: dress like him, coat and hat · Ring him, and don't talk about the boat. A `give`.
3. *Finished, or not.* A room that is his when he visits · Leave it unfinished, on a shelf, lit · Launch it as it is. Present `wallStyle:board`.

**6. The first lemon** (`first-lemon-1..3`, Theo, n = 12). Needs `theo-lemon`.
1. *A flower.* It needs bees, and they must be asked. · A deck in flower · Dress Theo as something a bee would visit · A paintbrush, and dignity. Gift.
2. *Forty-seven first slices.* There is a lemon. He has promised the first slice to everybody. · A table to seat the whole claim · Dress a judge · Tell them all the truth at once. Present `wallStyle:stripe`.
3. *Lemon.* Noor will make one thing with it → tart, for all · Plant it → a room or deck for its children · Don't pick it. If the player was kind about Noor in part 2, Theo and Noor begin to be sweet on each other. A recipe, 240 shells.

**7. The bottle** (`bottle-1..3`, Pip, n = 15). Pip lives with Theo while her mum is away on a survey ship.
1. *Dear Finder.* A bottle with half a letter. The sea has had the other half. · Somewhere to lay out the evidence: table, light · Dress a proper detective · Guess the rest, together. Present `print:crests`.
2. *Answering a bottle.* They come every few weeks, from the same way. Someone is counting on the tide. · A flag that can be read from a ship · A light to leave on · Send one back. A recipe.
3. *The survey ship.* It was Mum all along, and Pip has known since the second bottle. She is home for a week. · A room for the two of them · Dress Pip as somebody seven months taller · Just be on the jetty. Present `opening:door-porthole`, 240 shells.

**8. Somewhere to tie up** (`tie-up-1..3`, Juno, n = 17). Needs `juno-bunk`.
1. *The bag by the door.* It has been packed since she came. · A place for its contents: storage, hooks, in her colours · Clothes that would not fit in it · Ask what it is for. A recipe.
2. *Mate's ticket.* There is an exam, on knots, lights and the law of the sea. · A quiet place to swot · Dress her for the examiner · Finn asks the questions. He is a hard marker. A `give`.
3. *Ship's papers.* A berth on a tall ship, for a year. · Give her a reason: a room that is properly hers → `stays` · Kit for the voyage → `sails`, and writes; she comes back in every summer · Toss a shell. A recipe, 240 shells.

## The harbour projects
Jobs for the whole street. The place is tied up in the harbour as a house nobody lives in, and the player rebuilds it with the ordinary tools, free of charge. Three parts each, two days or more between them. The last part opens a new mooring. What was built stays, and the player can go on changing it. `when` for part one: `tally(s) >= n`.

**1. The old boathouse** (`boathouse-1..3`, Mara and Finn, site `boathouse`, berth `p1`, n = 3). It leans. It has a tree in it.
1. *It still floats.* Make it sound: a roof that isn't the old one, walls in a colour somebody chose. Three ideas of what it should look like: as it was · as it never was · whatever paint is left. Reward **a raft for six rooms**.
2. *What it is for.* Boat school (workbench, light, somewhere to sit) · dance floor (clear floor, rug, lights) · everybody's shed (storage, and lots of it). Fact `boathouse.use`. Present `deck:deck-broad`.
3. *Doors open.* Everybody comes. Dress the deck, dress the crew, or just prop the door. Reward `roof:roof-barn`, `berth:boathouse-side`.

**2. The light on the point** (`light-1..3`, Juno and Finn, site `harbour-light`, berth `p2`, n = 11). It went out in 1988 and everybody thought somebody else had rung somebody.
1. *Out since 1988.* Get in: it needs a floor above and a way to it, or a lamp room at deck height, or a borrowed lamp for now.
2. *What colour is safe?* The light can be seen for miles, so the street has opinions. Lights and walls. Reward **a raft for eight rooms**.
3. *Lighting it.* A keeper's room, lived in by turns · a rota, in uniform · Finn, who was going to be up anyway. Reward `berth:light-side`.

**3. The landing** (`landing-1..3`, Oda and Noor, site `landing`, berth `p3`, n = 18). The ferry stops where the steps are. Oda has not been on it for four years and would like a word.
1. *Mind the gap.* A ramp or a hoist to a raised waiting room, or bring it down to the deck: whichever it is, wheels must get in. Oda is in charge, and is enjoying it.
2. *Somewhere to wait.* Shelter, seats and something to look at. Reward **a raft for ten rooms**.
3. *All aboard.* Oda takes the ferry. She does not say where. Reward `berth:landing-side`.

**4. The book barge** (`book-barge-1..3`, Ellis and Oda, site `book-barge`, berth `p4`, n = 24). A barge of water-stained books, going cheap.
1. *Slightly damp.* Shelves, a dry room, or sell the wet ones as sculpture.
2. *Quiet, please.* A place to read, a place to be read to, a place for Pip. Reward **a raft for twelve rooms**.
3. *Overdue.* Opening day, and somebody returns a book from 1961. Reward `berth:barge-side`.
