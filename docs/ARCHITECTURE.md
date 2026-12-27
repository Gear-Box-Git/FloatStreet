# Architecture

TypeScript, Three.js (WebGL 2) for the harbour, Preact for the interface, Vite to build, Capacitor to wrap it as an Android app. Everything is drawn by code: there are no model or texture files.

## The four rules
1. **The save is one plain JSON document** (`src/core/types.ts`). Nothing derived goes in it. Collections are Records keyed by id.
2. **Every change is a command** (`store.dispatch('room.move', {...})`). Commands give undo, autosave and multiplayer their patches. Per-frame movement lives in `game.actors` instead, and the sim copies it into the save now and then.
3. **Areas talk through services and events, never by importing each other's insides.** An area's public face is its `contracts.ts`. You may import another area's `contracts.ts`, plus pure helpers in `build/layout.ts`, `data/` and `core/`.
4. **Content registers itself.** Any file under `src/content/**` is loaded automatically, so adding a hat or a quest never edits a shared list. One theme per file.

## Folders
| Folder | Holds |
|---|---|
| `core` | Types, store, events, registry, services. Change only when several areas need it. |
| `data` | Palette and the shape of every content def. No Three.js. |
| `content` | Rooms, decor, clothing, house styles, people, quests. |
| `art` | The drawing kit, materials, textures and prints. |
| `world` | Renderer, camera, gestures, water, sky, jetties, house views, thumbnails. |
| `build` | Layout, placement rules, build and decorate commands and tools. |
| `characters` | Bodies, faces, hair, clothes on bodies, animation, dressing-room stage. |
| `sim` | Clock, needs, flags, walking, what people choose to do. |
| `life` | The street around the house: neighbours' homes, moorings and towing, visits and gatherings, cats, work and hobbies, growing older, Lantern Night. |
| `quests` | Quest runner and conversations. |
| `ui` | Everything drawn in HTML. |
| `audio` `save` `net` | Sound and music, saves, friends. |
| `app` | Starts it all. `newGame.ts` is the opening state. |

## Space
Metres. In a house, x runs right, z runs towards the front, y is up from the deck, and the origin is the back-left corner of the raft. Rooms sit on a 1 m grid. A room keeps its furniture in its own unturned space, which is why a finished room can be picked up with everything in it. Raised rooms stand 0.54 m up, on three steps.

`deriveLayout(house)` turns rooms into walls, doorways and floors. The renderer, the nav grid and the tools all read that one result, so what you see is what people can walk through.

## Life on the street
Each folder in `src/life` is one part with a `LifePart` in its `index.ts`. `src/life/index.ts` starts them in order, and most leave a service behind (`moorings`, `company`, `cats`, `work`, `evening`).
- **What people do** is added with `habits.add` (`sim/habits.ts`). A habit can offer things to choose from, insist on something, or look in once a minute. It never edits the brain.
- **Where people may stand** on the jetties and the quay is `sim/places.ts`. Claim a place before you walk to it, so two people never share a spot. The quay itself is laid out in `world/quay.ts`, which both the picture and the walking read.
- **Somebody who is busy** has `mind.visit` set. Look at it before you send them anywhere.
- **Screens** live in `src/ui/life`. `ui/extend.ts` is how they join in without editing anybody's screen: whole modes, panels, rows on the card when something is tapped, and pieces of the HUD. A HUD piece with a `low` number joins the stack in the bottom corner, lowest number first, so pieces never cover each other.
- **Lantern Night** is `life/lantern`. `evening.ts` is the script of the night and works with no screen, `scene.ts` draws it, `people.ts` moves the cast. The count and the lanterns come from the `lantern` service in `net`, alone or with friends. Neighbours make 40 less one for each player, so everybody's lantern matters and nobody is ever stuck.
- **Weather** is worked out from the save by `sim/weather.ts`: `weatherAt`, `isWet` and `forecast` can be asked anywhere. `life/weather` brings people in and times the lightning (`weather.lightning` on the bus), `world/weather.ts` draws it, and `audio/harbour.ts` plays it. `/?weather=dry|rain|storm` holds one kind, for pictures.

## Building rules
`build/rules.ts` answers "may this go here?" with null or one plain sentence, `build/aim.ts` turns a finger into a place, and `build/tools` draws the crane and handles. All commands go through the same rules.
- Rooms may reach three edges of the raft. A metre along the front and the deck by the gangway stay clear.
- Furniture never blocks a doorway or the stairs. Joining doorways pick a clear stretch of wall by themselves.
- Moving a room carries its furniture, its people and its steps. Deck things in the way step aside, or go to storage if the deck is full. The command's `value.notes` says so.
- You can change only your own house, or one with the fact `lend.<house id>`. Lent houses cost nothing, and their things cannot be packed away.
- A wheelchair needs 1 in 10 or gentler, 0.9 m of width, and 0.9 m of clear deck at the bottom (`build/wayUp.ts`).

## Drawing
A `Drawer` adds primitives to a `Kit`. The kit merges them into one mesh per surface with colours in the vertices, and prints are a mask with an ink colour in the vertices. A room's furniture is merged again by surface, so a full house is tens of draw calls. UVs are in metres.

Printed parts show the print at its own size in metres. For a picture or a plate, set `geometry.userData.fit = true` and give UVs from 0 to 1: one whole drawing fills them. `printSlot` says which colour is the ink, and `printOn` what lies under it. Players' own prints are in `art/drawn` (dots, stamps, commands) and `ui/prints` (the print table). A wall or floor style takes prints when its shape has `print: true`. A lamp calls `k.anchor('light', ...)` to glow after dark.

Scenery that never moves goes through `whole()` (`world/whole.ts`): one mesh for everything, cut into lengths so what is off screen costs nothing. Closed houses do the same, and drop their smallest parts with distance (`thinOut` in `house/mesher.ts`). Anything smaller than about 17 pixels is not worth its triangles.

Budgets on a mid-range tablet (30 fps floor, 60 target): 200 draw calls, 350k triangles on screen, most furniture under 3k triangles, a resident under 14k, 2048 shadow map. The house you are in is full detail. Others use `setCut('closed')` and simple residents.

## Starting, saving, stopping
`index.html` draws the loading screen by itself. `app/boot.ts` loads `app/main.ts`, and if that fails at any point `app/rescue.ts` lets the player keep their save and get back in. A system with a slow `init` can emit `boot.progress` and `await breathe()` from `app/loading.ts`.

`save/slots.ts` keeps two copies of each slot, written in turn, and a restore point. Autosave follows every command. `save.before` fires when the app is closing: copy anything live into the state then. `app.hidden` fires when it goes out of sight and comes back: stop sound and timers. Android's back button calls `window.floatStreetBack()`.

## Testing
- `npm test`: rules, sim, quests and content, with no screen. Systems must run in Node when the view is absent.
- `lab.html`: one thing at a time. Areas add views in `src/<area>/lab.ts`.
- `ui.html`: every interface screen alone with pretend services, for example `/ui.html?screen=decorate`. Options are listed in `src/ui/dev/main.ts`.
- `tools/shot.mjs`: pictures at tablet and phone size. `/?freeze` stops the clock so a script can step it with `game.tick(dt)`. `window.game` is the running game.
- `tests/play/`: scripts that play the game through the real interface.
