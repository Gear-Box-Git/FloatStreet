/** Adds a fifth room by crane, moves one, turns it, undoes, then changes roof, walls and windows. */
import { making } from '../making.mjs';
export const path = '/?fresh&freeze&quality=low';
export default async (t) => {
  const m = making(t), count = async () => Object.keys((await m.house()).rooms).length;
  await t.tap('Build'); await m.settle(1.5); await m.pictures(); await t.shot('tray');
  await m.pull('Study', await m.spot(9.6, 0, 3), 'crane');
  t.same(await count(), 5, 'rooms after the crane'); await t.shot('dropped');
  const study = async () => Object.values((await m.house()).rooms).find((r) => r.def === 'study');
  t.ok(await study(), 'a study aboard'); t.ok((await t.state((s) => s.shells)) < 1240, 'the study to be paid for');
  const at = await study(); await t.tap('Turn'); await m.settle();
  t.ok((await study()).rot !== at.rot || (await t.page.locator('.toast').count()), 'the room to turn, or to say why not'); await t.shot('turned');
  await m.tapTile('Bedroom'); t.same(await count(), 5, 'no sixth room on this raft'); await t.shot('full');
  while ((await count()) > 4) { await t.tap('Undo'); await m.settle(0.5); }
  t.same(await t.state((s) => s.shells), 1240, 'shells after undoing it all'); await t.tap('Redo'); await m.settle(); t.same(await count(), 5, 'redo');

  await t.tap('Roofs'); await m.settle(1.5); await m.pictures(); await t.shot('roofs');
  const roof = (await m.house()).exterior.roof; await t.page.locator('.dock .tile[aria-pressed=false]:not([aria-label*=Locked])').first().tap(); await m.settle(); t.ok((await m.house()).exterior.roof !== roof, 'a new roof'); await t.shot('roof');
  await t.tap('Walls'); await m.settle(1.2); await t.page.locator('.dock [data-colour=fern]').tap(); await m.settle(); t.same((await m.house()).exterior.sidingLook.c[0], 'fern', 'siding colour'); await m.pictures(); await t.shot('walls');
  await t.tap('Windows and doors'); await m.settle(1.2); await m.pictures(); await t.shot('openings');
  const holes = async () => Object.values((await m.house()).rooms).reduce((n, r) => n + Object.keys(r.openings).length, 0), before = await holes();
  await t.page.locator('.dock .tile:not([aria-label*=Locked])').first().tap(); await m.settle(); t.same(await holes(), before + 1, 'one more window'); await t.shot('window');
  await t.tap('Deck and hull'); await m.settle(); await t.page.getByRole('radio', { name: 'Hull', exact: true }).tap(); await m.settle(0.5); await t.page.locator('.dock [data-colour=plum]').tap(); await m.settle(); t.same((await m.house()).exterior.hullLook.c[0], 'plum', 'hull colour'); await t.shot('hull');
  await t.tap('Garden'); await m.settle(); await m.pictures(); await t.shot('garden');
  await m.finish(); await m.settle(1.5); await t.shot('after');
};
