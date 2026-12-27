/** Three things going on at once: the card, the button under it, the book of favours, and changing from one to another. */
export const path = '/?fresh&freeze';
export default async (t) => {
  const pinned = () => t.page.evaluate(() => window.game.services.get('quests').pinned()?.id);
  await t.page.evaluate(() => {
    window.game.store.dispatch('sim.write', { apply: (s) => { s.quests['oda-front-step'] = { status: 'done', step: 'home', answer: 'ramp', vars: {}, startedDay: 5, doneDay: 5 }; Object.assign(s.facts, { 'oda.home': true, 'oda.fix': 'ramp' }); } });
    const q = window.game.services.get('quests');
    for (const id of ['finn-scarf', 'wren-party', 'other-oven-1']) q.offer(id);
  });
  await t.skip(1); await t.step(0.1);
  const open = '.journal-open', rows = t.page.locator('button.journal-row'), titles = await t.page.evaluate(() => window.game.services.get('quests').log().open.map((e) => e.title));
  t.same(titles.length, 3, 'things going on'); await t.see('2 more waiting'); await t.shot('card');

  // Nothing on the card may run out of it, or under the button below it.
  const fits = await t.page.evaluate(() => { const c = document.querySelector('.quest.card'), b = document.querySelector('.journal-open'); return c.scrollWidth <= c.clientWidth + 1 && c.scrollHeight <= c.clientHeight + 1 && c.getBoundingClientRect().bottom <= b.getBoundingClientRect().top; });
  t.ok(fits, 'the card’s words to fit, clear of the button');

  await t.tap(open); await t.see('Going on now'); await t.see('Finished'); await t.wait(300); await t.shot('book');
  t.same(await rows.count(), 3, 'rows to choose from'); t.same(await t.page.locator('button.journal-row[aria-pressed=true]').count(), 1, 'rows ticked');
  t.same(await t.page.locator('div.journal-row').count(), 1, 'finished ones'); await t.see('You chose: Build a ramp');
  const wide = await t.page.evaluate(() => [...document.querySelectorAll('.journal-row')].every((r) => r.scrollWidth <= r.clientWidth + 1 && r.getBoundingClientRect().right <= innerWidth));
  t.ok(wide, 'every row to fit across');

  // Each in turn goes on the card, and the book closes behind it.
  for (const title of titles) {
    if (!(await rows.count())) await t.tap(open);
    await rows.filter({ hasText: title }).tap(); await t.page.locator('.journal').waitFor({ state: 'detached' });
    t.same(await t.page.locator('.quest.card h2').textContent(), title, 'title on the card');
  }
  t.same(await pinned(), await t.state((s) => s.facts['quests.pin']), 'the one being followed');
  const last = await pinned();
  await t.tap(open); await t.back(); await t.page.locator('.journal').waitFor({ state: 'detached' }); t.same(await pinned(), last, 'after going back without choosing');

  // The card does what it says for whoever is on it now, and the others stay offered.
  await t.tap('.quest.card'); await t.step(0.1); await t.see('On the way over'); await t.shot('chosen');
  t.same(await t.page.evaluate(() => window.game.services.get('quests').log().open.length), 3, 'things still going on');
};
