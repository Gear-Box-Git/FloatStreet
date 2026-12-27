/** Hands for the building, decorating and dressing scripts. All by touch; the game's insides are only read. */
export const making = (t) => {
  const { page } = t;
  const me = {
    /** Lets pictures, panels and the camera settle. Thumbnails are drawn one a frame. */
    async settle(seconds = 1.2) { await t.wait(150); await t.skip(seconds); await t.wait(150); },
    async pictures() { for (let i = 0; i < 30; i++) { await t.step(0.07); await t.wait(15); } },
    /** Where a point in the house is on the screen. */
    spot: (x, y, z, house = 'home') => page.evaluate(([h, a, b, c]) => { const w = window.game.services.get('world'), q = w.toScreen(w.toWorld(h, a, b, c)); return [q.x, q.y]; }, [house, x, y, z]),
    tile: (name) => page.locator('.dock .tile').filter({ hasText: name }).first(),
    async tapTile(name) { const l = me.tile(name); await l.scrollIntoViewIfNeeded(); await l.tap(); await me.settle(); },
    /** Pulls a tile out of a tray and lets go over a point of the house, moving the game on as a real frame would. */
    async pull(name, to, label) {
      const l = me.tile(name); await l.scrollIntoViewIfNeeded(); await t.wait(100);
      const b = await l.boundingBox(); await me.carry([b.x + b.width / 2, b.y + b.height / 3], to, label);
    },
    async carry(a, b, label, hold = 0) {
      const cdp = await t.context.newCDPSession(page), send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
      await send('touchStart', a); if (hold) { await t.wait(hold); await t.skip(0.1); }
      for (let i = 1; i <= 10; i++) { await send('touchMove', [a[0] + ((b[0] - a[0]) * i) / 10, a[1] + ((b[1] - a[1]) * i) / 10]); await t.skip(0.12); }
      await t.skip(0.6); if (label) await t.shot(label);
      await send('touchEnd'); await cdp.detach(); await me.settle(1.6);
    },
    house: () => t.state((s) => s.houses.home),
    async finish() { await t.tap('Done'); await me.settle(0.5); t.same(await page.evaluate(() => window.game.mode.id), 'live', 'back in the harbour'); },
  };
  return me;
};
