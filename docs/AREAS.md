# Areas

Each area owns its folders. Edit someone else's folder only for a small fix, and say so in the pull request. Changes to `src/core` or `src/data` are additive.

| Area | Owns | Stage 1 |
|---|---|---|
| World | `src/world` except `house/` and `thumbs/` | Water, sky, light, camera, gestures, jetty, picking |
| Houses | `src/world/house`, `src/content/house` | Walls, cutaway, windows, doors, roofs, siding, rafts, ramps, steps, hoist |
| Building | `src/build`, `src/content/rooms` | Placement rules, crane, room and furniture tools, ramp designer |
| Decor | `src/art`, `src/content/decor`, `src/world/thumbs` | Kit, surfaces, prints, about 35 pieces, thumbnails |
| People | `src/characters`, `src/content/clothing`, `src/content/people` | Bodies, faces, hair, clothes, animation, dressing room |
| Life and quests | `src/sim`, `src/quests`, `src/content/quests` | Walking, needs, flags, conversations, Oda's front step |
| Harbour and street life | `src/life`, `src/ui/life`, `src/content/street`, `src/world/quay.ts`, `src/world/berths.ts` | Stage 2 |
| Interface | `src/ui` | HUD, trays, panels, conversations |
| Sound | `src/audio` | Effects, voices, music |
| Save and app | `src/save`, `src/app`, `android`, `.github` | Saves, APK, checks, releases |
| Friends | `src/net` | Stage 2 |

## Way of working
Branch `feat/<area>-<thing>` from `main`, open a pull request, get a review from someone who did not write it, and merge when checks pass. `main` always plays.
