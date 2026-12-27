/** Oda's front step, answered by bringing the rooms down, after starting on a hoist and thinking better of it. */
import { story } from '../story.mjs';
export const path = '/?freeze';
export default async (t) => {
  const s = story(t);
  await s.meetOda(); await s.pick('Fit a hoist by the door');
  await t.tap('Leave for now'); await t.wait(300); await t.skip(1.5);
  await s.touch('oda'); await t.tap('Chat'); await s.untilTalk(); await t.shot('another-word');
  await s.pick('I’ve had a different idea'); await s.pick('Bring the rooms down'); await t.shot('rooms-up');
  t.ok(/still up on the steps/.test((await s.card()).hint), 'a hint about the rooms, not the hoist');

  await t.tap('Bring down'); await t.skip(1.2); await t.wait(200); await t.shot('one-down');
  for (let i = 0; i < 6 && !(await t.page.getByRole('button', { name: 'Done' }).count()); i++) { await t.tap('Bring down'); await t.skip(1.2); await t.wait(200); }
  t.ok((await s.report()).ok, 'rooms Oda can roll into'); await t.shot('all-down');
  await s.watchOda('move');
  t.same(await t.state((q) => Object.values(q.houses['oda-house'].rooms).filter((r) => r.level === 0 && r.raised).length), 0, 'rooms left up in the air');
};
