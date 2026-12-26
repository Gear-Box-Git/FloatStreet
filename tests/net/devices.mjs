/**
 * Four real browsers tie up to one jetty over real WebRTC, using the codes a player would paste.
 * Run with `npm run test:net`. Needs a built game (`npm run build`) and Playwright with Chromium.
 */
import { createRequire } from 'node:module';
import { createSocket } from 'node:dgram';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createServer, preview } from 'vite';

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
  // Six games at once are too much to draw without a graphics card, and nobody looks at these.
  await page.evaluate(() => { window.game.services.get('world').draw = () => {}; });
  await page.evaluate((n) => window.game.store.dispatch('sim.write', { apply: (s) => { s.player.name = n; } }), name);
  return page;
}
const until = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 20_000 }).then(() => true, () => false);
const friends = (page) => page.evaluate(() => window.game.services.get('friends').friends());

/** The guest can only reach the host through a gate, which stays shut until long after a browser would have given up. */
async function slowReply() {
  const tools = await createServer({ root: fileURLToPath(new URL('../..', import.meta.url)), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  const { pack, unpack } = await tools.ssrLoadModule('/src/net/code.ts');
  const [host, guest] = [await player('Host'), await player('Guest')], gate = createSocket('udp4');
  try {
    const invite = unpack(await host.evaluate(async () => { window.inv = await window.game.services.get('friends').invite(); return window.inv.code; }));
    let open = false, from = null, held = 0;
    // Browsers hide their local address behind a made-up name, but here it is our own.
    const mine = Object.values(networkInterfaces()).flat().find((a) => a.family === 'IPv4' && !a.internal)?.address ?? '127.0.0.1';
    const real = invite.at.find((a) => /^[0-9.]+$/.test(a.ip)) ?? { ip: mine, port: invite.at[0].port };
    gate.on('message', (m, r) => { if (!open) { held++; return; } if (r.port === real.port) { if (from) gate.send(m, from.port, from.address); } else { from = r; gate.send(m, real.port, real.ip); } });
    await new Promise((r) => gate.bind(0, '0.0.0.0', r));
    const code = pack({ ...invite, at: [{ ip: real.ip, port: gate.address().port, kind: 'host' }] });
    const reply = await guest.evaluate(async (c) => { const j = await window.game.services.get('friends').join(c); window.result = null; j.moored.then(() => { window.result = 'moored'; }, (e) => { window.result = e.message; }); return j.reply; }, code);
    await new Promise((r) => setTimeout(r, 40_000));
    ok('a reply that takes 40 seconds to come back: the guest is still waiting', (await guest.evaluate(() => window.result)) === null && held > 0, `${held} knocks at a shut gate`);
    open = true;
    await host.evaluate((r) => { void window.inv.accept(r).catch(() => {}); }, pack({ ...unpack(reply), at: [{ ip: '192.0.2.1', port: 9999, kind: 'host' }] }));
    const done = await until(guest, () => window.result);
    ok('and gets in once the host has the reply', done && (await guest.evaluate(() => window.result)) === 'moored', String(await guest.evaluate(() => window.result)));
  } finally { gate.close(); await tools.close(); }
}

try {
  // Mostly waiting, so it runs beside the rest.
  const slow = slowReply();
  slow.catch(() => {});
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
  await slow;
  ok('nothing broke on the way', !errors.length, errors.slice(0, 5).join(' | '));
} finally { await browser.close(); await new Promise((r) => server.httpServer.close(r)); }
process.exit(failed ? 1 : 0);
