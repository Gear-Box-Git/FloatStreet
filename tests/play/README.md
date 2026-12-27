# Playing the game by script

Each file in `scripts/` plays through something using real touches, at tablet and phone size, and takes pictures. A run fails if the page reports any error, asks the network for anything, or a check fails.

```
npm run play                      everything
npm run play -- dress --size tablet
npm run build && npm run play -- --dist     the built game, as the app ships it
```
Pictures land in `shots/play/<script>-<size>-<label>.png`. Look at them: a script can pass and still look wrong. Playwright isn't in `package.json`. If you don't have it, run `npm install --no-save playwright && npx playwright install chromium`.

```js
/** Recolours the sofa. */
export const path = '/?fresh&freeze';        // default '/?fresh'; null to open it yourself
export const sizes = ['tablet', 'phone'];    // the default. Also tablet-up, phone-wide, or 1200x900
export default async (t) => {
  await t.tap('Decorate');                   // a button by its words, or a CSS selector
  await t.drag([0.5, 0.5], [0.6, 0.5]);      // shares of the screen, or pixels
  await t.step(2);                           // two seconds of game time, with ?freeze
  await t.shot('after');
  t.same(await t.state((s) => s.shells), 1240, 'shells');
};
```
`t.skip(30)` is `t.step` for long waits: it draws only the last moment, so half a minute of walking takes a second or two. `story.mjs` holds what the story scripts share, from the title screen to Oda's thank-you.

Play through the interface and use `t.state` only to check. `?fresh` is the same harbour every time. `t.back()` is Android's back button. `t.page` is the Playwright page for anything else. To allow an error you cause on purpose, export `expectErrors`, a list of patterns.
