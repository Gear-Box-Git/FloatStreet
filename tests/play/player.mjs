/** The hands and eyes a script plays with. Everything goes through real touches; `state` is only for checking. */
export function player({ page, context, size, base, pictures }) {
  const find = (what) => (typeof what !== 'string' ? what : /^[.#[]|^text=|>>/.test(what) ? page.locator(what) : page.getByRole('button', { name: what }).or(page.getByRole('tab', { name: what })));
  const t = {
    pictures,
    page, context, size,
    /** True for a narrow, upright screen, where the interface is laid out differently. */
    upright: page.viewportSize().height > page.viewportSize().width,
    async open(path = '/?fresh') {
      await page.goto(base + path);
      await page.waitForFunction(() => document.documentElement.dataset.ready === 'true' || document.documentElement.dataset.rescue === 'true');
      if (await page.evaluate(() => document.documentElement.dataset.rescue === 'true')) throw new Error(`The game did not start: ${await page.locator('#rescue pre').textContent()}`);
    },
    /** Touches a button or tab by its words, or anything by CSS selector or locator. */
    async tap(what) { const l = find(what).first(); await l.waitFor({ state: 'visible' }); await l.tap(); },
    async tapAt(x, y) { await page.touchscreen.tap(x, y); },
    /** One finger from one point to another. Points are pixels, or shares of the screen when both are 1 or less. */
    async drag(from, to, { steps = 12, hold = 0 } = {}) {
      const { width, height } = page.viewportSize(), px = ([x, y]) => (x <= 1 && y <= 1 ? [x * width, y * height] : [x, y]);
      const [a, b] = [px(from), px(to)], cdp = await context.newCDPSession(page);
      const send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
      await send('touchStart', a); if (hold) await page.waitForTimeout(hold);
      for (let i = 1; i <= steps; i++) await send('touchMove', [a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps]);
      await send('touchEnd'); await cdp.detach();
    },
    /** Moves the game on. For pages opened with ?freeze. */
    step: (seconds, slice = 1 / 15) => page.evaluate(([s, d]) => { for (let left = s; left > 0; left -= d) window.game.tick(Math.min(d, left)); }, [seconds, slice]),
    /** The same, but draws only the last moment, which is far quicker without a graphics card. Good for walks and waits. */
    skip: (seconds, slice = 1 / 12) => page.evaluate(([s, d]) => {
      const w = window.game.services.find('world');
      w.lost = true;
      try { for (let left = s; left > 0; left -= d) { const dt = Math.min(d, left); window.game.tick(dt); w.rig.update(dt); for (const { view } of w.houses.values()) view.update(dt, w.rig.camera, w.night); } } finally { w.lost = false; }
      window.game.tick(0.001);
    }, [seconds, slice]),
    wait: (ms) => page.waitForTimeout(ms),
    /** Reads the save document: `await t.state((s) => s.shells)`. The function runs in the page. */
    state: (pick) => page.evaluate(`(${pick})(window.game.store.state)`),
    until: (test, arg) => page.waitForFunction(test, arg),
    /** What Android's back button does. */
    back: () => page.evaluate(() => window.floatStreetBack?.() ?? false),
    async see(text) { await page.getByText(text).first().waitFor({ state: 'visible' }); },
    ok(value, what) { if (!value) throw new Error(`Expected: ${what}`); },
    same(got, want, what) { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: wanted ${JSON.stringify(want)}, got ${JSON.stringify(got)}`); },
    async shot(label) { await page.screenshot({ path: pictures(label) }); },
  };
  return t;
}
