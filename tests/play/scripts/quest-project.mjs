/** The old boathouse, part one: cut to the site, paint with the house shut, step back and look at it, and come back to change it again. */
export const path = '/?fresh&freeze', sizes = ['tablet'];
export default async (t) => {
  const ev = (f, a) => t.page.evaluate(f, a), talking = () => ev(() => !!window.game.services.get('quests').talk());
  const settle = async (s) => { await t.skip(s); await t.step(0.1); };
  const listen = async () => { for (let i = 0; i < 40 && !(await talking()); i++) await t.skip(1); t.ok(await talking(), 'a talk to begin'); await t.wait(200); await settle(1.5); };
  const hear = async () => { while (await talking() && !(await t.page.locator('.choice').count())) await t.tap('.onward'); };
  await ev(() => {
    window.game.store.dispatch('sim.write', { apply: (s) => { s.quests['oda-front-step'] = { status: 'done', step: 'home', answer: 'ramp', vars: {}, startedDay: 0, doneDay: 0 }; Object.assign(s.facts, { 'oda.home': true, 'oda.fix': 'ramp' }); s.clock.minute = 640; } });
    window.game.services.get('quests').offer('boathouse-1');
  });
  await t.skip(1); await t.tap('Talk to Mara'); await listen(); await hear();
  await t.tap('The way it used to look'); await hear();
  // Moved to a free berth, for as long as the harbour has none for it.
  await ev(() => window.game.store.dispatch('sim.write', { apply: (s) => { s.houses.boathouse.berth = 'b5'; } }));
  await settle(1.5);
  await t.tap('Walls'); await settle(1.5); await t.shot('paint');
  await t.tap('.dock [aria-label="More colours"]'); await t.tap('[aria-label="Buoy red"]'); await t.tap('Close');
  // The note is up for under five seconds, which a slow machine can spend on one frame, so listen for it instead of looking.
  await ev(() => { window.notes = []; window.game.bus.on('toast', (n) => window.notes.push(n.text)); });
  await t.tap('Roofs'); await t.tap('.dock .swatch'); await settle(1);
  t.ok((await ev(() => window.notes)).some((n) => n.startsWith('That works.')), 'a note that the painting is done');
  const quest = () => t.state((s) => s.quests['boathouse-1']);
  await t.tap('Done'); await settle(3.4); await t.shot('show'); t.same((await quest()).step, 'end', 'step once it is painted');
  await t.tap('Talk to Mara'); await listen(); await t.shot('goodbye'); await hear(); await t.wait(200); await settle(1.5); await t.shot('gift');
  t.same((await quest()).status, 'done', 'how it ended');
  await t.tap('Lovely'); await t.tap('Build'); await settle(1);
  t.same(await ev(() => window.game.mode.args.house), 'boathouse', 'the house that Build opens');
};
