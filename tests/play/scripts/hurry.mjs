/** Hurried along at once, before the camera has set off: the talk still opens on the two of them, with the house they are at. */
export const path = '/?fresh&freeze';
export default async (t) => {
  await t.skip(8); await t.step(0.1);
  await t.tap(t.page.locator('button.quest')); await t.skip(0.3); await t.step(0.1); await t.tap(t.page.locator('button.quest'));
  await t.wait(200); await t.skip(1.5); await t.step(0.1); await t.shot('talk');
  const seen = await t.page.evaluate(() => {
    const g = window.game, w = g.services.get('world'), { width, height } = document.getElementById('view').getBoundingClientRect();
    return ['oda', g.store.state.player.active].map((id) => { const a = g.actors.get(id), p = w.toScreen(w.toWorld(a.house, a.x, a.y + 0.9, a.z)); return [a.house, w.houses.get(a.house).view.group.visible, p.visible && p.x > 0 && p.x < width && p.y > 0 && p.y < height]; });
  });
  t.same(seen, [['oda-house', true, true], ['oda-house', true, true]], 'both of them, and the house, in the picture');
  await t.tap('.onward');
};
