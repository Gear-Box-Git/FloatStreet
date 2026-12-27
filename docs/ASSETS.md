# Outside assets and libraries

No models, textures, sounds or pictures come from outside. Everything is made by the code in this repo.

| What | Used for | Licence | Commercial release |
|---|---|---|---|
| Outfit (via Fontsource) | Titles | SIL Open Font Licence 1.1 | Yes |
| Nunito Sans (via Fontsource) | Text | SIL Open Font Licence 1.1 | Yes |
| three | 3D drawing | MIT | Yes |
| preact, @preact/signals | Interface | MIT | Yes |
| immer | Save changes and undo | MIT | Yes |
| Capacitor | Wraps the game as an Android app | MIT | Yes |
| AndroidX (AppCompat, SplashScreen, WebKit and what they need) | Android app shell | Apache 2.0 | Yes |

The full licence texts ship inside the app as `licences.txt`, under Settings. `tools/licences.ts` gathers them at build time.

Add a row before you add anything, and its package to `tools/licences.ts`.
