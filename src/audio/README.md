# Sound and music

Every sound is made by code when the game starts: instruments, voices, water, all of it. There are no recordings, so there is nothing to license and almost nothing to download.

## What already happens by itself
Do not call `audio.play` for these, or they will be heard twice.

| When | Sound |
|---|---|
| `ui.tap` on the bus | tap, select, back, confirm, error |
| Look and style commands, storing, clothes, hair, recipes | paint, hammer, pack, cloth, snip, chime (`soundOf` in `index.ts`) |
| Undo and redo | rotate |
| Shells go up | shells |
| `quest.changed` | knock when offered, then quest-start, quest-step, quest-done |
| `flag.changed` | flag-sun, flag-heart, flag-waves, flag-lightning |
| `resident.says` | the resident speaks |
| Actors moving or busy | footsteps or wheels, cooking, washing, typing, pages, cups, digging, fishing, purring, hammering, murmured talk |
| Time and mode | the music track, water, wind, crickets, gulls, rigging, buoy, ferry horn |
| Weather | rain on the water, rain on the roof when the camera is near the house, more wind and creaking |
| `weather.lightning` | thunder, as many seconds later as sound takes to arrive |

## What to call
- The build tools play `pickup`, `place`, `rotate`, `crane` and `crane-drop`, because only they know when something lands.
- Doors, splashes, cats, the camera, `cast-off`, `tow`, `lantern`, `bell` and `cheer` belong to whoever makes the thing happen.
- For conversations, call `speak(...)` as each line appears. It returns seconds, which is how long to move the mouth. Saying the same line on the bus too is harmless.
- `music('lantern')` holds a track for a scene. `music(null)` goes back to following the game.

## How it is put together
| File | Job |
|---|---|
| `synth/` | Pure arithmetic that returns samples. Runs in a worker, and in Node for tests. |
| `score/pieces.ts` | The written music: 17 pieces, as tunes and chords in plain text. |
| `score/parts.ts`, `perform.ts` | Accompaniment patterns, and the player that turns a piece into notes. |
| `deck.ts`, `director.ts` | Plays a performance; chooses what comes next. |
| `harbour.ts` | Ambience and the sounds of people. |
| `mixer.ts` | Levels, shared room echo, limiter, ducking. |

## Decisions
1. **Made by code, not recorded.** Same reasons as the art: licence, size, and each neighbour can have their own voice.
2. **Music is played, not looped.** Each performance picks its own players and optional parts, so a piece is seldom heard the same way twice. After each one there is a rest with only the harbour. It costs one short wait (about a second) while the first notes are made.
3. **Going to build and coming back picks the tune up** from the start of the section it was in. Day turns to evening only when a piece ends.
4. **Chimes are tuned to the music** that is playing, so a reward never clashes.
5. **Voices speak a made-up language.** The same word always sounds the same, so names become familiar, and there is nothing to translate.
6. **"The street's own tune"** opens the game, returns for Lantern Night, and is the fanfare when a quest is done.

## Checking it
`npm test` checks tuning, clean loops, bars that add up, and tunes that agree with their chords. To listen:

    node src/audio/listen.mjs sound all              # every piece, as WAV
    node src/audio/listen.mjs sound --script x.json  # a scene, see offline.ts

Aim for music near -23 LUFS at the default setting, voices about 2 above it, and the harbour at least 10 below.
