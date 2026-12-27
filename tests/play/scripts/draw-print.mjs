/** Draws a print on the sofa with the real tools, keeps it, redraws it and throws it away. */
export const path = '/?fresh&freeze';
export default async (t) => {
  const label = (s) => t.page.locator(`.studio [aria-label="${s}"]`).first(), wait = (ms = 250) => t.page.waitForTimeout(ms);
  const board = async (from, to) => { const b = await t.page.locator('.board').boundingBox(), p = ([x, y]) => [b.x + b.width * x, b.y + b.height * y]; await t.page.mouse.move(...p(from)); await t.page.mouse.down(); if (to) await t.page.mouse.move(...p(to), { steps: 12 }); await t.page.mouse.up(); };
  await t.tap('Decorate'); await t.step(2);
  await t.page.evaluate(() => { const g = window.game, h = g.store.state.houses.home, sofa = Object.values(h.items).find((i) => i.def === 'sofa-three'); g.services.get('build').select({ kind: 'item', house: 'home', id: sofa.id }); });
  await t.step(1); await t.page.locator('.draw-print').scrollIntoViewIfNeeded(); await t.shot('panel');
  await t.page.locator('.draw-print').click(); await wait(); await t.shot('blank');
  await t.page.locator('.studio').getByRole('radio', { name: 'Four' }).click(); await board([0.3, 0.35], [0.42, 0.44]);
  await t.page.locator('.studio').getByRole('radio', { name: 'Off' }).click(); await t.page.getByRole('radio', { name: 'Stamp' }).click(); await label('Large').click(); await board([0.5, 0.5]);
  await t.page.getByRole('radio', { name: 'Pale' }).click(); await label('Medium').click(); await label('Gull').click(); await board([0.25, 0.75]); await board([0.75, 0.5]);
  await t.page.locator('.studio').getByRole('radio', { name: 'Staggered' }).click();
  await wait(1500); await t.shot('drawn');
  const before = await t.state((s) => Object.keys(s.prints).length); t.same(before, 0, 'nothing saved yet');
  await t.page.locator('.studio .bar-done').click(); await t.step(1); await wait(800); await t.shot('on-the-sofa');
  const id = await t.state((s) => Object.keys(s.prints)[0]);
  t.same(await t.state((s) => Object.values(s.houses.home.items).find((i) => i.def === 'sofa-three').look.print), id, 'the sofa wears it');
  await t.page.locator('.own-print').scrollIntoViewIfNeeded(); await t.page.getByRole('button', { name: 'Redraw' }).click(); await wait();
  await t.page.locator('.studio').getByRole('radio', { name: 'Fill' }).click(); await board([0.5, 0.27]); await wait(900); await t.shot('redrawn');
  await t.page.locator('.studio .bar-done').click(); await t.step(1); await wait(600); await t.shot('changed');
  t.same(await t.state((s) => Object.keys(s.prints).length), 1, 'a redraw keeps its place');
  await t.page.locator('.own-print').scrollIntoViewIfNeeded(); await t.page.getByRole('button', { name: 'Throw away' }).click(); await t.step(0.5);
  t.same(await t.state((s) => Object.keys(s.prints).length), 0, 'thrown away');
};
