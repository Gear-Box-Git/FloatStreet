# Decisions

Newest last. Each says what, why, and what would change our mind.

1. **Three.js and TypeScript, wrapped with Capacitor.** Every piece in the concept can be recoloured in three places, printed and reshaped with sliders, so geometry has to be made at run time anyway. Doing that in code keeps the download tiny, lets many people add content as text, and lets automated tests play the real game. *Revisit if* a mid-range tablet cannot hold 30 fps.
2. **Tablet first.** The owner asked for an APK tuned for tablets. Sideways tablet is the design size (1280×800 and 1200×900). Upright phone must work too.
3. **All art made by code, none downloaded.** It settles licensing, and the concept page says the finished game needs its own characters. Fonts are the one exception (Open Font Licence).
4. **One JSON save, changed only by commands.** Undo, autosave, export and multiplayer all come from the same patches.
5. **Rooms on a 1 m grid, walls derived.** Stored walls drift out of step with rooms. Derived ones cannot.
6. **Joining doorways are chosen by the game:** as few as will connect every room, starting from the living room or kitchen. Players can add more.
7. **Friends connect directly, device to device, with a join code.** No server holds anyone's house. A host keeps the shared jetty, and each house stays under its owner's control.
8. **No licence file yet.** The repo is public but all rights are reserved until the owner picks a licence, so a paid release stays possible.
9. **Ellis, Wren and Pip are our names** for the three people the concept shows but does not name.
10. **Android 8 and WebView 111 are the floor.** Capacitor 9 needs Android 8. WebView updates through the Play Store on its own, and 111 brings ES2022, WebGL 2 and `color-mix`. An older one gets a page that says how to update. *Revisit if* real tablets turn up stuck below it.
11. **No cloud backup of saves.** The save lives on the device. Players move it with a file, or with Android's device-to-device transfer.
