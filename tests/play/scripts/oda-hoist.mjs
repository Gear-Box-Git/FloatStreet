/** Oda's front step, answered with a hoist, with the page closed half way through. */
import { story } from '../story.mjs';
export const path = '/?freeze';
export default async (t) => {
  const s = story(t);
  await s.meetOda(); await s.pick('Fit a hoist by the door'); await t.shot('beside-the-door');
  t.ok(/Slide it across/.test((await s.report()).text), 'to be told to slide the hoist across');
  await t.page.evaluate(() => window.game.services.get('save').save());

  await t.open('/?freeze'); await t.step(0.2); await t.tap('Carry on'); await t.wait(500); await t.skip(2); await t.shot('back-again');
  t.same((await s.card()).action?.text, 'Carry on building', 'what the card offers');
  await s.carryOn();
  const [from, to] = await t.page.evaluate(() => {
    const w = window.game.services.get('world'), a = Object.values(window.game.store.state.houses['oda-house'].access).find((q) => q.kind === 'hoist');
    return [a.x, 5.8].map((x) => { const p = w.toScreen(w.toWorld('oda-house', x, 0.95, a.z + 0.65)); return [p.x, p.y]; });
  });
  await t.drag(from, to); await t.skip(1); await t.wait(200); await t.shot('at-the-door');
  t.ok((await s.report()).ok, 'a hoist that meets the door');
  await s.watchOda('hoist');
  t.same(await t.state((q) => Object.values(q.houses['oda-house'].access).map((a) => a.kind)), ['hoist'], 'ways up');
};
