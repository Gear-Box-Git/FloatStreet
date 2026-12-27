/** Somebody who sailed six weeks ago writes, comes in on the launch, is met on the jetty, and brings a parrot. Then a new pennant goes up. */
import { making } from '../making.mjs';
export const path = '/?fresh&freeze&quality=low';
export const sizes = ['tablet', 'phone'];
export default async (t) => {
  const edit = (fn) => t.page.evaluate((src) => { const f = new Function('s', src); window.game.store.dispatch('sim.write', { apply: (s) => { f(s); } }); }, fn);
  const at = (day, minute) => edit(`s.clock.day = ${day}; s.clock.minute = ${minute};`);
  // Ellis sailed 40 days ago. Everything after this is the game's own doing.
  await edit(`const r = s.residents.ellis; r.home = ''; r.spot = { house: '', x: 1, z: 15, y: 0, heading: 0 }; s.facts['voyage.ellis'] = 'gone:20'; s.facts['postcards.ellis'] = 5; s.clock.day = 60; s.clock.minute = 598;`);
  await t.page.evaluate(() => window.game.services.get('sim').sendAway('ellis', 9e9, 'On a long voyage, and enjoying it'));
  await t.skip(4); await t.see('A postcard from the way home'); await t.shot('card');
  await at(62, 480); await t.skip(75); await at(62, 569); await t.skip(14); t.ok(await t.page.evaluate(() => [...window.game.actors.values()].some((a) => /Ellis/.test(a.doing))), 'Mara on her way to the jetty');
  // The launch sets out once Mara is at the end of the jetty.
  for (let i = 0; i < 25 && !(await t.state((s) => s.residents.ellis.home)); i++) await t.skip(4);
  await t.skip(0.5); await t.see('Ellis is coming home'); await t.shot('news');
  t.same(await t.state((s) => s.residents.ellis.home), 'home', 'where Ellis lives again');
  const doing = () => t.page.evaluate(() => window.game.actors.get('ellis')?.doing);
  for (let i = 0; i < 40 && (await doing()) !== 'Home from a long voyage'; i++) await t.skip(1);
  t.same(await doing(), 'Home from a long voyage', 'Ellis on the jetty'); await t.skip(2); await t.shot('ashore');
  t.ok(await t.state((s) => Object.values(s.storage).some((i) => i.def === 'made-parrot')), 'a parrot in the chest');
  const house = () => t.page.evaluate(() => window.game.actors.get('ellis')?.house);
  for (let i = 0; i < 6 && (await house()) !== 'home'; i++) await t.skip(20);
  t.same(await house(), 'home', 'where Ellis is');

  const m = making(t), flag = async () => (await m.house()).exterior.flagLook;
  await t.tap('Build'); await m.settle(1.5); await t.tap('Deck and hull'); await m.settle(); await t.page.getByRole('radio', { name: 'Flag', exact: true }).tap(); await m.settle(); await m.pictures();
  const was = await flag(); await t.page.locator('.dock .tile', { hasText: 'Anchor' }).first().tap(); await m.settle();
  const now = await flag(); t.ok(now.shape.emblem !== was.shape.emblem, 'an anchor on the pennant'); t.same(now.c.join(), was.c.join(), 'the same colours');
  await t.page.locator('.dock [data-colour=harbour]').tap(); await m.settle(); t.same((await flag()).c[0], 'harbour', 'the cloth'); t.same((await flag()).shape.emblem, now.shape.emblem, 'still an anchor'); await t.shot('pennant');
  await m.finish();
};
