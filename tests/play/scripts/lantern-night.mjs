/** The harbour map and a tow to another berth, then Lantern Night from the invitation to the keepsake. */
export const path = '/?fresh&freeze';
export default async (t) => {
  const time = (minute) => t.page.evaluate((m) => window.game.store.dispatch('sim.write', { apply: (s) => { s.clock.minute = m; } }), minute);
  const phase = () => t.page.evaluate(() => window.game.services.get('evening').phase);

  await t.tap('Harbour'); await t.skip(2); await t.shot('map');
  await t.tap('.hb-pin[aria-label^="Oda"]'); await t.skip(1); await t.see('Swap places');
  await t.tap('.hb-pin[aria-label^="Sunrise side"]'); await t.skip(1); await t.shot('berth');
  const was = await t.state((s) => s.houses.home.berth);
  await t.tap('.hb-go.coral'); await t.skip(4); await t.shot('tow'); await t.tap('.hb-skip'); await t.skip(3);
  t.ok((await t.state((s) => s.houses.home.berth)) !== was, 'the house at another berth');
  if (await t.page.evaluate(() => window.game.mode.id === 'harbour')) await t.tap('Done');

  await time(19 * 60 + 10); await t.skip(2); await t.see('The street is gathering on the quay'); await t.shot('invitation');
  await t.tap('.ln-invite .coral'); await t.skip(4); t.same(await phase(), 'quay', 'where the evening is'); await t.shot('quay');
  await t.tap('Make a lantern'); await t.skip(2); await t.tap('Surprise me'); await t.skip(1); await t.shot('table');
  await t.tap('Light it'); await t.skip(3); await t.tap('Float your lantern'); await t.skip(2); await t.shot('launch');
  for (let i = 0; i < 30 && !(await t.page.locator('button:has-text("Lovely")').count()); i++) await t.skip(2);
  await t.shot('keepsake'); await t.tap('Lovely');
  t.ok(await t.state((s) => !!s.facts['lantern.keepsake']), 'a keepsake put by');
  await t.skip(1); await t.tap('Go home'); await t.wait(300);
  if (await t.page.getByRole('button', { name: 'Put the lamps out' }).count()) await t.tap('Put the lamps out');
  await t.skip(3); t.same(await t.page.evaluate(() => window.game.mode.id), 'live', 'back at home'); await t.shot('home');
};
