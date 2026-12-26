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

## Testing
`npm test` plays up to four whole games in one process over slow, cut and hostile lines. `npm run build && npm run test:net` ties four real browsers together over WebRTC.
