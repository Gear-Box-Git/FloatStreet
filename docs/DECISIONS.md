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
10. **Friends share a picture of their house, not their commands.** Each device compares its house with what it last sent, ten times a second, and sends the difference. That covers undo, quests and anything else that changes a house, with no list of commands to keep up to date. *Revisit if* the comparison shows up in a profile.
11. **Helping runs the owner's own rules.** A helper sees their change at once, but the owner's device runs the real command, pays for it and may refuse. Helpers can never throw out or pack away. Permission ends when either side unties.
12. **A mooring code each way, and no relay.** An invitation and a reply are each about 150 letters, sent however the players like. Friends on the same Wi-Fi need nothing else. Friends elsewhere use free public address lookups, and a few networks will still refuse. A relay would fix that but costs money, so it is the owner's call.
13. **Everyone keeps their own clock.** Joining friends must not skip or repeat days in a save. Lantern Night is one shared evening whatever each clock says, and counts once a week in each save.
14. **Letting a friend help means trusting the host too.** Messages between guests pass through the host, whose game stamps who sent them, so a tampered host could pretend to be a guest who has permission. It still cannot remove anything, and the owner can take each change back. Closing the gap would need players to compare codes with every guest, which is too much fuss among friends.
15. **Android 8 and WebView 111 are the floor.** Capacitor 9 needs Android 8. WebView updates through the Play Store on its own, and 111 brings ES2022, WebGL 2 and `color-mix`. An older one gets a page that says how to update. *Revisit if* real tablets turn up stuck below it.
16. **No cloud backup of saves.** The save lives on the device. Players move it with a file, or with Android's device-to-device transfer.
<<<<<<< HEAD
17. **159 pieces rather than 120.** The concept's number was a target for planning, and more kinds of thing to place is what makes decorating last. Each still has three colours and two or three sliders. *Revisit if* the shelves feel too long on a phone.
18. **A drawn print is 128 dots square in three inks: bare, print colour and a pale wash.** Being two-ink like ours, it takes on the colours of whatever it goes on, which is what lets one drawing be a dress and a wallpaper. Edges are smoothed when it is shown. A busy one is a few kilobytes in the save and to a friend.
19. **Drawn prints stay out of the `prints` registry.** Friends compare registries to see that their games match, so a drawing in there would stop them mooring together. They live in `state.prints` under ids starting `drawn-`, and `ownPrints` lists them.
20. **A redraw is a new print that takes the old one's place.** A drawing never changes under its id, so a friend who already has the old one is sent the new one, and nobody has to compare pictures. One `print.save` moves everything of ours across, and one undo brings it back. A visitor wearing the old one keeps it, on their account, until they go home. Throwing a print away works the same way and turns ours plain.
21. **The print table covers the whole screen and has its own undo.** Drawing needs room, and thirty brush strokes should be one step in the game's history. After a stylus touches the board, fingers no longer draw on it, so a resting palm does no harm.
22. **Any print goes on a wall or a floor.** Three styles take one: any-print wallpaper, panelling and paper, and any-print floor. They use the art area's print material, trimmed as a wall sinks, so a drawing needs nothing extra to become wallpaper.
23. **Lamps glow with drawn light, not real lights.** Each `light` anchor gives a soft bloom and a pool on the floor or wall after dark, in one mesh per room. Real lights stay at a handful, which is what a mid-range tablet can afford. `bloom` anchors add a glow with no pool, for each bulb on a string.
=======
17. **Android's local network permission is asked for only when somebody moors.** Android 17 blocks same-Wi-Fi connections without it, even with a pasted code. The app asks for nothing else, and never at the start. *Revisit if* players refuse it often enough to need a gentler explanation first.
18. **Nearby jetties swap codes over a plain socket, then use the usual encrypted line.** It is one short message each way, limited in size, time and number. Somebody already on the same Wi-Fi could tamper with it and pose as the host, which is a fair risk among people sharing a Wi-Fi, and the host always chooses who comes in.
>>>>>>> origin/main
