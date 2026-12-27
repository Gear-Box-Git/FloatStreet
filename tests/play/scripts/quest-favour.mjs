/** Finn's hideous scarf, by touch, from the offer to the thank you: a talk, a hat in a colour that matches, and his present. */
export const path = '/?fresh&freeze';
export default async (t) => {
  const quest = (id = 'finn-scarf') => t.page.evaluate((q) => { const s = window.game.store.state.quests[q], c = window.game.services.get('quests').pinned(); return { status: s?.status, step: s?.step, answer: s?.answer, hint: c?.hint, title: c?.title }; }, id);
  const talking = () => t.page.evaluate(() => !!window.game.services.get('quests').talk());
  const listen = async () => { for (let i = 0; i < 40 && !(await talking()); i++) await t.skip(1); t.ok(await talking(), 'a talk to begin'); await t.skip(1.5); };
  const hearOut = async () => { while (await talking() && !(await t.page.locator('.choice').count())) await t.tap('.onward'); };
  /** Both of them close enough to be talking, and in the picture. */
  const together = async () => {
    const p = await t.page.evaluate(() => { const g = window.game, w = g.services.get('world'); return ['mara', 'finn'].map((id) => { const a = g.actors.get(id), at = w.toScreen(w.toWorld(a.house, a.x, a.y + 1, a.z)); return { house: a.house, x: a.x, z: a.z, seen: at.visible && at.x > 0 && at.x < innerWidth && at.y > 0 && at.y < innerHeight }; }); });
    t.ok(p[0].house === p[1].house && Math.hypot(p[0].x - p[1].x, p[0].z - p[1].z) < 2.6, `Mara and Finn side by side: ${JSON.stringify(p)}`); t.ok(p.every((q) => q.seen), 'both of them in the picture');
  };

  // Oda is home, so Finn is next. He is stood on the deck already, which saves watching him walk the jetty.
  await t.page.evaluate(() => window.game.store.dispatch('sim.write', { apply: (s) => {
    s.quests['oda-front-step'] = { status: 'done', step: 'home', answer: 'ramp', vars: {}, startedDay: 5, doneDay: 5 }; Object.assign(s.facts, { 'oda.home': true, 'oda.fix': 'ramp' }); s.clock.minute = 600;
  } }));
  await t.skip(7.5);
  t.same((await quest()).status, 'offered', 'Finn’s favour');
  await t.page.evaluate(() => window.game.services.get('sim').place('finn', 'home', { x: 8, y: 0, z: 10.5 }));
  const shells = await t.state((s) => s.shells);
  await t.see('The hideous scarf'); await t.tap('Talk to Finn'); await listen(); await together(); await t.shot('talk');
  await hearOut(); t.same(await t.page.locator('.choice').count(), 3, 'answers to choose from');
  await t.tap('Make a hat to match'); await hearOut(); await t.skip(0.5);
  t.same(await t.page.evaluate(() => window.game.mode.id), 'dress', 'the screen that opens');
  t.same((await quest()).hint, 'Pick Finn a hat.', 'first hint');

  await t.tap('Hat'); await t.tap('Beanie'); await t.skip(0.6);
  t.ok(/scarf’s colours/.test((await quest()).hint), 'a hint about the colour');
  await t.tap('.dock [aria-label="More colours"]'); await t.tap('[aria-label="Lilac"]'); await t.skip(0.6);
  t.ok(/That works/.test((await quest()).hint), 'a lilac hat to do'); await t.see('That works.');
  await t.tap('Close'); await t.step(0.1); await t.shot('hat');
  await t.tap('Done'); await t.skip(1);
  t.same((await quest()).step, 'end', 'step after dressing him');

  if (!(await talking())) await t.tap('Talk to Finn');
  await listen(); await together(); await t.shot('goodbye'); await hearOut(); await t.skip(0.5);
  await t.see('A thank you from Finn'); await t.step(0.1); await t.shot('gift');
  const end = await quest(); t.same([end.status, end.answer], ['done', 'hat'], 'how it ended');
  t.same(await t.state((s) => s.shells), shells + 70, 'shells');
  t.same(await t.state((s) => s.residents.finn.outfits.everyday.hat.look.c[0]), 'lilac', 'the hat he keeps');
  await t.tap('Lovely'); t.same(await t.page.locator('.gift').count(), 0, 'thank yous left on screen');
};
