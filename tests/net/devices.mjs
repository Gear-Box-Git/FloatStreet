/**
 * Four real browsers tie up to one jetty over real WebRTC, using the codes a player would paste.
 * Run with `npm run test:net`. Needs a built game (`npm run build`) and Playwright with Chromium.
 */
import { createRequire } from 'node:module';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const server = await preview({ preview: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
const url = `${server.resolvedUrls.local[0]}?fresh`, browser = await chromium.launch();
const errors = [];
let failed = 0;
const ok = (what, pass, more = '') => { console.log(`${pass ? '  ok  ' : ' FAIL '} ${what}${more ? ` (${more})` : ''}`); if (!pass) failed++; };

async function player(name) {
  const page = await (await browser.newContext({ viewport: { width: 640, height: 400 } })).newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await page.goto(url);
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true', null, { timeout: 60_000 });
  await page.evaluate((n) => window.game.store.dispatch('sim.write', { apply: (s) => { s.player.name = n; } }), name);
  return page;
}
const until = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 20_000 }).then(() => true, () => false);
const friends = (page) => page.evaluate(() => window.game.services.get('friends').friends());

try {
  const all = [];
  for (const n of ['Ann', 'Bo', 'Cy', 'Dee']) all.push(await player(n));
  const [ann, ...guests] = all;
  const sizes = [], waits = [];
  for (const g of guests) {
    const t = Date.now();
    const code = await ann.evaluate(async () => { window.inv = await window.game.services.get('friends').invite(); return window.inv.code; });
    const reply = await g.evaluate(async (c) => { const j = await window.game.services.get('friends').join(c); window.moored = j.moored; return j.reply; }, code);
    await ann.evaluate((r) => window.inv.accept(r), reply);
    await g.evaluate(() => window.moored);
    sizes.push(code.length); waits.push(Date.now() - t);
  }
  ok('three guests moor with pasted codes', true, `codes of ${sizes.join(', ')} letters, ${waits.join(', ')} ms each`);
  for (const p of all) ok(`${(await friends(p))[0].name} sees four houses`, await until(p, () => { const f = window.game.services.get('friends').friends(); return f.length === 4 && f.every((q) => q.house && window.game.store.state.houses[q.house]); }));

  const me = (await friends(guests[0]))[0].id;
  await guests[0].evaluate(() => window.game.store.dispatch('sim.write', { apply: (s) => { s.houses.home.name = 'The Test Tern'; } }));
  ok('a change reaches a friend through the host', await until(guests[2], (id) => window.game.store.state.houses[`${id}~home`]?.name === 'The Test Tern', me));

  for (const p of all) await p.evaluate(() => window.game.store.dispatch('sim.write', { apply: (s) => { s.clock.day = 5; s.clock.minute = 1140; } }));
  await guests[1].evaluate(() => window.game.services.get('lantern').open());
  for (const p of all) await until(p, () => window.game.services.get('lantern').night());
  for (const p of all) await p.evaluate(() => { const l = window.game.services.get('lantern'), m = l.make({ style: 'box', look: { c: ['sun', 'white', 'soot'], print: null, shape: {} } }); l.float(m.id); });
  for (const p of all) ok('all four lanterns are on the water', await until(p, () => { const l = Object.values(window.game.services.get('lantern').night().lanterns); return l.length === 4 && l.every((q) => q.floated !== null); }));

  await guests[2].context().close();
  ok('a closed game shows as away', await until(ann, () => window.game.services.get('friends').friends().some((f) => f.name === 'Dee' && f.state === 'away')));
  await guests[0].evaluate(() => window.game.services.get('friends').leave());
  ok('a friend who unties is gone', await until(ann, (id) => !window.game.store.state.houses[`${id}~home`], me));
  await ann.evaluate(() => window.game.services.get('friends').leave());
  ok('the rest go home when the host leaves', await until(guests[1], () => window.game.services.get('friends').state === 'alone' && window.game.store.state.houses.home.berth === 'b1'));
  ok('nothing broke on the way', !errors.length, errors.slice(0, 5).join(' | '));
} finally { await browser.close(); await new Promise((r) => server.httpServer.close(r)); }
process.exit(failed ? 1 : 0);
