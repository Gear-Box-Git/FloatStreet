/** Waits for the first wet day and the first storm, reads the forecast, sees people come in, then turns the weather off. */
export const path = '/?fresh&freeze&quality=low';
export const sizes = ['tablet', 'phone'];
export default async (t) => {
  const now = () => t.page.evaluate(() => window.game.services.get('weather').now());
  /** Winds the clock on to the first minute with this weather, starting the next morning. */
  const until = (kind) => t.page.evaluate((want) => {
    const { store, services } = window.game, from = store.state.clock.day + 1;
    for (let day = from; day < from + 8; day++) for (let minute = 480; minute < 1260; minute += 10) {
      store.dispatch('sim.write', { apply: (s) => { s.clock.day = day; s.clock.minute = minute; } });
      const w = services.get('weather').now(); if (w.kind === want && w.rain > 0.5) return day;
    }
    return null;
  }, kind);
  t.same((await now()).kind, 'dry', 'the first morning');
  t.ok(await until('rain'), 'a wet day this week'); await t.skip(20); await t.shot('rain');
  await t.tap('.clock'); await t.page.locator('.forecast').waitFor(); await t.wait(500); await t.shot('forecast'); await t.page.keyboard.press('Escape');
  t.ok(await until('storm'), 'a storm within the week'); await t.skip(20); await t.shot('storm');
  t.ok((await now()).rain > 0.3, 'the storm to last');

  await t.tap('Settings'); await t.skip(0.5); await t.tap('[aria-label="Always dry"]'); await t.skip(1); await t.shot('settings');
  t.same((await now()).kind, 'dry', 'the weather once it is turned off');
};
