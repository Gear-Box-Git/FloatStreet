/** Life after Oda: time passes, Finn turns up about a scarf, and Ellis wants somewhere to read. */
import { story } from '../story.mjs';
export const path = '/?freeze';
export default async (t) => {
  const s = story(t), { page } = t;
  const offered = async (id) => { for (let i = 0; i < 90 && (await s.card())?.id !== id; i++) await t.skip(5); t.same((await s.card())?.id, id, 'the next favour'); await t.wait(200); };
  const finish = async (id, shells) => {
    t.ok((await s.card()).met, 'the favour to be ready'); await t.tap('Done'); await t.wait(300); await t.skip(1.5); await t.shot(`${id}-ready`);
    await s.carryOn(); if (!(await s.talking())) await s.untilTalk(); await t.shot(`${id}-closing`);
    await s.listen(); await t.shot(`${id}-thanks`); await t.tap('Lovely');
    t.same(await t.state((q) => [q.shells, Object.values(q.quests).filter((v) => v.status !== 'done').length]), [shells, 0], `shells and open favours after ${id}`);
  };
  await s.meetOda(); await s.pick('Move your rooms down to the deck');
  while (!(await page.getByRole('button', { name: 'Done' }).count())) { await t.tap('Bring down'); await t.skip(1.2); await t.wait(150); }
  await s.watchOda('move');
  await t.tap('Right you are'); await page.locator('button.clock').tap(); await page.locator('.pace [role=radio], .pace button').last().tap(); await page.locator('button.clock').tap();

  await offered('finn-scarf'); await t.shot('finn-calls');
  t.same(await page.evaluate(() => window.game.actors.get('finn')?.house), 'home', 'where Finn is when the card says he is on deck');
  await s.carryOn(); if (!(await s.talking())) await s.untilTalk(); await s.listen(); await s.pick('Make a hat to match, so it’s a look');
  await page.locator('.favour').waitFor(); await t.tap('Beanie'); await t.wait(200); await t.skip(0.5);
  t.ok(/lilac, orange or lemon/.test(await page.locator('.favour').textContent()), 'the wardrobe to say which colours');
  await page.locator('.wardrobe [data-colour=lilac]').tap(); await t.wait(200); await t.skip(1); await t.wait(400); await t.shot('finn-hat');
  await finish('finn-scarf', 1490);

  await offered('ellis-nook'); await s.carryOn(); if (!(await s.talking())) await s.untilTalk(); await s.listen(); await s.pick('Let’s make you a corner of your own');
  // Do as the note says until it is happy.
  const spent = await t.state((q) => q.shells), wants = [[/seat/, 'Seating', /^Armchair/], [/lamp/, 'Lights', /lamp/i], [/plant/, 'Plants', /./]];
  for (let i = 0; i < 4 && !(await s.card()).met; i++) {
    const { hint } = await s.card();
    const [, shelf, piece] = wants.find(([w]) => w.test(hint)) ?? wants[0];
    if (!(await page.getByRole('tab', { name: shelf }).count())) await t.back();
    await t.tap(shelf); await page.locator('.shelves .tiles').getByRole('button', { name: piece }).first().tap(); await t.wait(200); await t.skip(1);
  }
  await t.wait(300); await t.shot('ellis-corner');
  const now = await t.state((q) => q.shells); t.ok(now < spent, 'the furniture to be paid for');
  await finish('ellis-nook', now + 60);
};
