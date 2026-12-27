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
    /** One finger from one point to another. Points are pixels, or shares of the screen when both are 1 or less. `during` runs just before letting go. */
    async drag(from, to, { steps = 12, hold = 0, during } = {}) {
      const { width, height } = page.viewportSize(), px = ([x, y]) => (x <= 1 && y <= 1 ? [x * width, y * height] : [x, y]);
      const [a, b] = [px(from), px(to)], cdp = await context.newCDPSession(page);
      const send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
      await send('touchStart', a); if (hold) await page.waitForTimeout(hold);
      for (let i = 1; i <= steps; i++) await send('touchMove', [a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps]);
      // The browser hands over the last move with its next frame.
      await page.waitForTimeout(80); if (during) await during();
      await send('touchEnd'); await cdp.detach();
    },
    /**
     * Looks over the picture for something and gives a pixel to touch it at, well inside it and clear of the panels:
     * `await t.look('home.living.i1')` for a thing by its id, or `{ kind: 'floor', room: 'home.living' }`. Null when it is out of sight.
     */
    look: (what) => page.evaluate((want) => {
      const world = window.game.services.get('world'), test = Object.entries(typeof want === 'string' ? { id: want } : want);
      const seen = (x, y) => { if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight || document.elementFromPoint(x, y)?.closest('#ui-root')) return false; const hit = world.pick(x, y); return test.every(([k, v]) => hit[k] === v); };
      const scan = (x0, y0, x1, y1, step) => { const out = []; for (let y = y0; y < y1; y += step) for (let x = x0; x < x1; x += step) if (seen(x, y)) out.push([x, y]); return out; };
      // Asking what is under a pixel is slow here, so look roughly first and closely only where it was found.
      for (const step of [64, 32, 16]) {
        const rough = scan(step / 2, step / 2, innerWidth, innerHeight, step);
        if (!rough.length) continue;
        const mean = (list) => [0, 1].map((i) => list.reduce((n, p) => n + p[i], 0) / list.length), near = (list, m) => [...list].sort((a, b) => Math.hypot(a[0] - m[0], a[1] - m[1]) - Math.hypot(b[0] - m[0], b[1] - m[1]))[0];
        const p = near(rough, mean(rough)), close = scan(p[0] - step / 2, p[1] - step / 2, p[0] + step / 2 + 1, p[1] + step / 2 + 1, step / 4);
        return near(close, mean(close));
      }
      return null;
    }, what),
    /** Touches something in the harbour itself. */
    async touch(what) { const p = await t.look(what); t.ok(p, `${JSON.stringify(what)} in sight`); await t.tapAt(...p); await t.step(0.3); return p; },
    /** Waits until no picture on screen is still a stand-in. Pictures are drawn one at a time, so a new shelf takes a moment. */
    tilesDrawn: () => page.waitForFunction(() => ![...document.querySelectorAll('.stand-in')].some((e) => { const r = e.getBoundingClientRect(); return r.width && r.left < innerWidth && r.top < innerHeight; })),
    /** Moves the game on. For pages opened with ?freeze. */
    async step(seconds, slice = 1 / 15) { await page.evaluate(([s, d]) => { for (let left = s; left > 0; left -= d) window.game.tick(Math.min(d, left)); }, [seconds, slice]); await t.painted(); },
    /** Waits for every frame asked for so far. Without a graphics card they queue up by the minute, and the next picture would time out behind them. */
    painted: () => page.evaluate(() => { const gl = window.game?.services.find('world')?.renderer.getContext(); gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }),
    /** The same, but draws only the last moment, which is far quicker without a graphics card. Good for walks and waits. */
    async skip(seconds, slice = 1 / 12) { await page.evaluate(([s, d]) => {
      const w = window.game.services.find('world');
      w.lost = true;
      try { for (let left = s; left > 0; left -= d) { const dt = Math.min(d, left); window.game.tick(dt); w.rig.update(dt); for (const { view } of w.houses.values()) view.update(dt, w.rig.camera, w.night); } } finally { w.lost = false; }
      window.game.tick(0.001);
    }, [seconds, slice]); await t.painted(); },
    wait: (ms) => page.waitForTimeout(ms),
    /** Reads the save document: `await t.state((s) => s.shells)`. The function runs in the page. */
    state: (pick) => page.evaluate(`(${pick})(window.game.store.state)`),
    until: (test, arg) => page.waitForFunction(test, arg),
    /** What Android's back button does. */
    back: () => page.evaluate(() => window.floatStreetBack?.() ?? false),
    async see(text) { await page.getByText(text).first().waitFor({ state: 'visible' }); },
    ok(value, what) { if (!value) throw new Error(`Expected: ${what}`); },
    same(got, want, what) { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: wanted ${JSON.stringify(want)}, got ${JSON.stringify(got)}`); },
    async shot(label) { await t.painted(); await page.screenshot({ path: pictures(label) }); },
  };
  return t;
}
