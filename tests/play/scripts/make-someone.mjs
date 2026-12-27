/** Makes a new resident by hand, pulls their face about, moves them in, then changes them again; and thinks better of another. */
export const path = '/?fresh&freeze';
export default async (t) => {
  const wait = (ms = 250) => t.page.waitForTimeout(ms), tab = async (name) => { await t.page.getByRole('tab', { name, exact: true }).tap(); await wait(); await t.step(0.6); };
  const me = () => t.page.evaluate(() => { const g = window.game; return g.store.state.residents[g.mode.args.resident ?? g.store.state.player.active]; });
  const pullable = (id) => t.page.evaluate((which) => { const f = window.game.services.get('dressing').face(), s = f.spots.filter((q) => q.id === which).at(-1); return { ...s, tall: f.tall }; }, id);
  const before = await t.state((s) => Object.keys(s.residents).length);
  await t.tap('Someone new'); await t.step(1); await t.shot('somebody');
  t.same(await t.state((s) => Object.keys(s.residents).length), before + 1, 'one more person');

  const name = t.page.locator('.create .name input'); await name.fill('Juniper'); await name.press('Enter'); t.same((await me()).name, 'Juniper', 'their name');
  await name.fill('  '); await name.press('Enter'); t.same((await me()).name, 'Juniper', 'a blank name is ignored'); t.same(await name.inputValue(), 'Juniper', 'and put back');
  await t.page.getByRole('radio', { name: 'Gravel' }).tap(); t.same((await me()).voice, 'voice-gravel', 'their voice');

  await tab('Face'); await t.step(1.5);
  const jaw = await pullable('jaw'), was = (await me()).body.face.jaw, way = was > 0.5 ? -1 : 1;
  await t.page.mouse.move(jaw.x, jaw.y); await t.page.mouse.down(); await t.page.mouse.move(jaw.x + jaw.pull[0] * way * jaw.tall * 0.1, jaw.y, { steps: 6 }); await t.step(0.5); await t.shot('pulling'); await t.page.mouse.up();
  const now = (await me()).body.face.jaw; if (Math.sign(now - was) !== way || Math.abs(now - was) < 0.15) throw new Error(`the jaw went from ${was} to ${now}`);
  await t.tap('Undo'); t.same((await me()).body.face.jaw, was, 'one undo for one pull');

  // The chin comes forward from the side, whichever way they face.
  for (const by of [-1.6, 2.9]) {
    await t.page.evaluate((n) => window.game.services.get('dressing').turn(n), by); await t.step(1.5);
    const c = await pullable('chinDepth'), from = (await me()).body.face.chinDepth, to = from > 0.5 ? -1 : 1; await t.page.mouse.move(c.x, c.y); await t.page.mouse.down(); await t.page.mouse.move(c.x + c.pull[0] * to * c.tall * 0.1, c.y, { steps: 6 }); await t.page.mouse.up(); await t.step(0.3);
    const then = (await me()).body.face.chinDepth; if (Math.sign(then - from) !== to) throw new Error(`the chin went from ${from} to ${then}`);
  }
  await t.page.evaluate(() => window.game.services.get('dressing').turn(-1.3));
  await tab('Hair'); await t.page.locator('.create .tile').nth(2).tap(); await t.step(1); await t.shot('hair');
  await tab('Clothes'); await t.step(1); await t.shot('clothes');
  // One newcomer in eight arrives with an aid already. They keep it, and tapping a chair they have would take it away.
  const aids = async () => (await me()).aids.map((a) => a.def), had = await aids(), chair = 'aid-wheelchair';
  await tab('Aids'); if (!had.includes(chair)) await t.page.getByRole('button', { name: 'Wheelchair' }).tap(); await t.step(1); await t.shot('wheels'); t.same(await aids(), had.includes(chair) ? had : [chair, ...had], 'their chair');
  await tab('Quirks'); const old = (await me()).quirks, fresh = await t.page.evaluate((has) => [...document.querySelectorAll('.quirk-list button')].findIndex((b) => b.ariaPressed === 'false' && !has.includes(b.textContent)), old);
  await t.page.locator('.quirk-list button').nth(fresh).tap(); const q = (await me()).quirks; t.same([q.length, q[0], q[1]], [3, old[1], old[2]], 'still three quirks');
  await t.page.locator('.create .choices').scrollIntoViewIfNeeded(); await t.shot('quirks');
  await t.page.locator('.bar-done').tap(); await t.step(2); await t.shot('home');
  t.same(await t.state((s) => { const r = s.residents[s.player.active]; return [r.name, r.home, r.bonds.mara.met]; }), ['Juniper', 'home', true], 'moved in');

  await t.tap('Someone new'); await t.step(1); await t.page.keyboard.press('Escape'); await wait(); await t.shot('goodbye'); await t.page.getByRole('button', { name: 'Say goodbye' }).tap(); await t.step(1);
  t.same(await t.state((s) => [Object.keys(s.residents).length, s.residents[s.player.active].home]), [before + 1, 'home'], 'nobody extra stays'); t.same(await t.state((s) => s.residents[s.player.active].name), 'Juniper', 'and we are back with who we were');
};
