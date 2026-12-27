# Friends

Everything is in `src/net`. The interface needs only two services, `friends` and `lantern`, and the events in `src/net/contracts.ts`.

## Shape
One device hosts. Each guest has one line, to the host, who passes messages on and stamps who sent them. If the host leaves, everyone goes home with their own house.

| File | Does |
|---|---|
| `jetty.ts` | Who is moored, seats, coming back after a cut line. Knows nothing of houses. |
| `friends.ts` | Shares our house, shows theirs, helping, recipes, doors. |
| `poses.ts` | Moves friends' people about, a fifth of a second behind. |
| `lantern.ts` | Lantern Night, alone or together. |
| `rtc.ts`, `code.ts` | The WebRTC line, and the codes that set it up. |
| `nearby.ts`, `radio.ts` | Jetties on the same Wi-Fi, through a small part of the Android app. |
| `check.ts` | Looks over everything that arrives before it touches the save. |

## In the save while moored
- Friends' houses and people are in `houses` and `residents` under full names, `<friend>~<id>`, with owner `guest`. Use `isForeign(id)` from `net/doc` to spot them.
- Our house's berth becomes `f1` to `f4`, on the friends' finger at the east end of the quay (`src/world/berths.ts`). Its real berth waits in `facts['net.berth']`.
- Permission to help is the fact `lend.<house>`, the same one quests use.
- All of it goes when we untie, or at the next load if the app was closed first.

Ids *inside* a house are not renamed, and every new game starts with the same ones. Always look an item up by house and id, and tell the sim's `use` which house you mean.

## Things to know
- Friends' people have `actor.held === 'friend'`. Their own device moves them, so leave them be.
- `store.guard` turns down changes to a friend's house before they happen, with a reason to show: no permission, not theirs to remove, or the line is down.
- In a shared house the undo button works as usual. The owner can also take back a friend's last change with `undoHelp`.

## On the same Wi-Fi
The installed app can find jetties without codes. A host shows up under their harbour name, a guest taps it, and the app carries one code each way over a plain socket (`Doorstep.java`, found through Android's network service discovery in `NearbyPlugin.java`). After that it is the same encrypted line as any other, and the host still has to let them in. In a browser `friends.nearby.supported` is false.

From Android 17 an app must ask before it reaches anything on the same Wi-Fi, pasted codes included. We ask the first time somebody invites or joins, never at the start. If the player says no, the friends card says why nothing can be found and offers to ask again. Coming back from Android's settings is noticed without asking.

Anyone on the same Wi-Fi can call, so the host answers one call per device and four at once, and a device that was told no is not heard again for a minute. A caller always gets some answer. A full jetty leaves the list, unless one of its own friends has dropped out and may want to come back.

Browsers hide a device's own address behind a made-up name. The app writes the real one into its codes instead, so they do not depend on the network looking names up.

## Screens
All in `src/ui/screens/friends.tsx`. `openFriends()` opens the card from anywhere. Codes on their way are kept outside the card, so closing it loses nothing. Someone knocking or asking to help is shown over the harbour, or at the top of whichever card is open. What happens while the friends card is open is said on the card.

## Testing
`npm test` plays up to four whole games in one process over slow, cut and hostile lines, and finds jetties through a pretend radio. `npm run build && npm run test:net` ties four real browsers together over WebRTC. `npm run play -- friends` moors two players through the screens, by code and then by knocking. The Android part has its own tests: `cd android && ./gradlew :app:testDebugUnitTest`.

Not yet tried on real tablets: finding each other over Wi-Fi, and Android's permission question.
