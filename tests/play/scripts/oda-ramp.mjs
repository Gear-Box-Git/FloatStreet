/** Oda's front step, answered with a ramp: a bad one first, then left half way, then finished. */
import { story } from '../story.mjs';
export const path = '/?freeze';
export default async (t) => {
  const s = story(t), done = t.page.getByRole('button', { name: 'Done' });
  await s.meetOda(); await s.pick('Build a ramp from the jetty'); await t.shot('first-ramp');
  t.ok(!(await s.report()).ok, 'the first ramp to need some work'); t.same(await done.count(), 0, 'ways to finish a ramp Oda cannot use');

  // Pull the foot of it straight out to sea.
  const [from, to] = await t.page.evaluate(() => {
    const w = window.game.services.get('world'), a = Object.values(window.game.store.state.houses['oda-house'].access)[0];
    return [a.z + a.legs[0].length, 13].map((z) => { const p = w.toScreen(w.toWorld('oda-house', a.x, 0.12, z)); return [p.x, p.y]; });
  });
  await t.drag(from, to); await t.skip(0.5); await t.wait(200); await t.shot('into-the-sea');
  t.ok(/runs off the raft/.test((await s.report()).text), 'to be told that the ramp runs off the raft');

  await t.tap('Leave for now'); await t.wait(300); await t.skip(1.5);
  t.same((await s.card()).action?.text, 'Carry on building', 'what the card offers'); await t.shot('left');
  await s.carryOn();
  for (let i = 0; i < 12 && !(await done.count()); i++) { await t.tap('Longer'); await t.wait(80); }
  t.ok((await s.report()).ok, 'a ramp Oda can use'); await t.tap('Handrail'); await t.skip(1); await t.wait(200); await t.shot('good-ramp');
  await s.watchOda('ramp');
  t.same(await t.state((q) => Object.values(q.houses['oda-house'].access).map((a) => a.kind)), ['ramp'], 'ways up');
};
