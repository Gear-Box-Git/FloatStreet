/** The game breaks on starting. The player keeps their save, then gets back in. */
export const path = null;
export const expectErrors = [/pretend/i, /Failed to load resource/];
export default async (t) => {
  await t.open('/'); await t.page.evaluate(() => window.game.services.get('save').save());
  await t.page.route(/main(-[\w-]+)?\.(ts|js)/, (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const start = () => { throw new Error("Pretend the game is broken"); };' }));
  await t.page.reload(); await t.see('We’ve run aground'); await t.shot('aground');
  const got = t.page.waitForEvent('download'); await t.tap('Keep a copy of my save');
  t.same((await got).suggestedFilename(), 'Float Street - The Kittiwake - day 6.floatstreet', 'file name');
  await t.see('Copy kept.');
  const { readFileSync } = await import('node:fs'), text = readFileSync(await (await got).path(), 'utf8');
  t.ok(text.startsWith('{"game":"Float Street"') && text.includes('"The Kittiwake"'), 'a whole save in the file');
  await t.page.unroute(/main(-[\w-]+)?\.(ts|js)/);
  await t.tap('Go back to an earlier save'); await t.until(() => document.documentElement.dataset.ready === 'true');
  await t.page.evaluate(() => window.game.services.get('save').save());
  t.same(await t.page.evaluate(async () => (await window.game.services.get('save').list()).length), 2, 'houses kept, the troubled one included');

  // And the file comes back in.
  const id = await t.page.evaluate(async (txt) => { const s = window.game.services.get('save'); const st = await s.importFile(new Blob([txt])); return [st.version, (await s.list()).length]; }, text);
  t.same(id, [1, 3], 'imported save');
};
