/** Starts a game, changes something, closes the page rudely, and finds it all still there. */
export const path = '/';
export default async (t) => {
  await t.shot('first-look');
  // A newcomer has nothing to carry on with, so there is only the one way in.
  t.same(await t.page.getByRole('button', { name: 'Carry on' }).count(), 0, 'offers to carry on');
  await t.tap('New harbour'); await t.tap('Move in');
  const bump = (n) => t.page.evaluate((v) => window.game.store.dispatch('sim.write', { apply: (s) => { s.shells = v; } }), n);
  const read = () => t.state((s) => s.shells);
  await bump(77);
  await t.page.reload(); await t.until(() => document.documentElement.dataset.ready === 'true');
  t.same(await read(), 77, 'shells after a reload straight after a change');

  // Damage the newest copy, as a flat battery might.
  await bump(88); await t.page.evaluate(() => window.game.services.get('save').save());
  await bump(99); await t.page.evaluate(() => window.game.services.get('save').save());
  // A plain file from the same place: same storage, no game running to save over us.
  await t.page.goto(new URL('/icon.svg', t.page.url()).href);
  await t.page.evaluate(() => new Promise((done) => {
    localStorage.clear();
    const ask = indexedDB.open('float-street', 1);
    ask.onsuccess = () => {
      const s = ask.result.transaction('saves', 'readwrite').objectStore('saves'), keys = s.getAllKeys();
      keys.onsuccess = () => {
        for (const k of keys.result) { const r = s.get(k); r.onsuccess = () => { if (r.result.includes('"shells":99')) s.put(r.result.slice(0, 900), k); }; }
        s.transaction.oncomplete = () => { ask.result.close(); done(); };
      };
    };
  }));
  await t.open('/');
  t.same(await read(), 88, 'shells from the copy before the damaged one');
};
