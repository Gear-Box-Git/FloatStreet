/** Steps the story scripts share. All of it is done by touch; the game's insides are only read. */
export const story = (t) => {
  const { page } = t, button = (name) => page.getByRole('button', { name });
  const talking = () => page.evaluate(() => !!window.game.services.get('quests').talk());
  const card = () => page.evaluate(() => window.game.services.get('quests').pinned());
  const report = () => page.evaluate(() => window.game.services.get('build').accessReport('oda-house'));
  const me = {
    talking, card, report,
    quest: (id) => page.evaluate((q) => window.game.store.state.quests[q], id),
    /** Lets time pass until somebody starts talking. */
    async untilTalk(most = 60) {
      for (let s = 0; s < most && !(await talking()); s += 0.5) await t.skip(0.5);
      t.ok(await talking(), `somebody to talk within ${most} seconds`);
      await t.skip(1); await t.wait(250);
    },
    /** Reads to the end of what is being said, or to the next choice. */
    async listen() {
      const on = button(/^(Go on|Finish)$/).first();
      for (let i = 0; i < 20 && (await talking()) && (await on.count()); i++) { await on.tap(); await t.wait(200); await t.skip(0.2); }
      await t.skip(1); await t.wait(250);
    },
    /** From the title screen to Oda's question, following whatever the game suggests. */
    async meetOda() {
      await t.step(0.2); await t.shot('title');
      t.same(await button('Carry on').count(), 0, 'offers a newcomer something to carry on with');
      await t.tap('New harbour'); await t.tap('Move in'); await t.wait(400); await t.skip(8); await t.shot('welcome');
      for (let i = 0; i < 6 && !(await button('Go and see Oda').count()); i++) { await t.tap('Go on'); await t.wait(200); }
      await t.tap('Go and see Oda'); await me.untilTalk(); await me.listen(); await t.shot('question');
    },
    async pick(answer) { await t.tap(answer); await t.wait(250); await me.listen(); },
    /** Finds a person on the screen and touches them. */
    async touch(id) {
      const p = await page.evaluate((who) => { const a = window.game.actors.get(who), w = window.game.services.get('world'), q = a.house && w.toScreen(w.toWorld(a.house, a.x, a.y + 0.8, a.z)); return q && { x: q.x, y: q.y }; }, id);
      t.ok(p, `${id} to be aboard`); await t.tapAt(p.x, p.y); await t.wait(300);
    },
    async carryOn() { await page.locator('button.quest').tap(); await t.wait(300); await t.skip(1.5); await t.wait(200); },
    /** Finishes the build, watches Oda try it, hears them out, takes the thank-you and checks what is left behind. */
    async watchOda(answer) {
      await t.tap('Done'); await t.wait(200);
      for (let i = 0; i < 4 && !(await talking()); i++) { await t.skip(3); await t.step(0.1); await t.shot(`scene-${i}`); }
      await me.untilTalk(); await t.shot('closing');
      const inside = await page.evaluate(() => { const o = window.game.actors.get('oda'), h = window.game.store.state.houses['oda-house']; return { house: o.house, indoors: Object.values(h.rooms).some((r) => o.x > r.x && o.x < r.x + r.w && o.z > r.z && o.z < r.z + r.d) }; });
      t.same(inside, { house: 'oda-house', indoors: true }, 'where Oda ends up');
      await me.listen(); await t.shot('thanks'); await t.tap('Lovely'); await t.wait(400); await t.shot('after');
      const s = await t.state((q) => ({ quest: q.quests['oda-front-step'], shells: q.shells, home: q.facts['oda.home'] }));
      t.same([s.quest.status, s.quest.answer, s.shells, s.home], ['done', answer, 1420, true], 'how it ends');
      t.same(await page.evaluate(() => { const h = window.game.store.state.houses['oda-house'], sim = window.game.services.get('sim'); return Object.values(h.rooms).filter((r) => !sim.canReach(h, r.id, { wheels: true }).ok).map((r) => r.id); }), [], 'rooms Oda cannot roll into');
      t.same(await page.evaluate(() => [window.game.mode, !!document.querySelector('.scrim')]), ['live', false], 'back in the harbour with nothing in the way');
    },
  };
  return me;
};
