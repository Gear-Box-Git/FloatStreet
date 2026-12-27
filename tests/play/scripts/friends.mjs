/** Two players moor with pasted codes, visit, ask to help, swap a recipe and cast off. Then again by knocking, as on one Wi-Fi. */
import { player } from '../player.mjs';

/** Stands in for the Android part that finds devices on the same Wi-Fi: each page can call the other. */
async function sameWifi(a, b) {
  const rooms = { a: { page: a.page, name: null }, b: { page: b.page, name: null } }, replies = new Map(); let n = 0;
  for (const [me, other] of [['a', 'b'], ['b', 'a']]) {
    const them = rooms[other];
    await rooms[me].page.exposeFunction('radioOpen', (name) => { rooms[me].name = name; return them.page.evaluate((x) => window.heard?.found?.({ id: x, name: x }), name); });
    await rooms[me].page.exposeFunction('radioClose', () => { const was = rooms[me].name; rooms[me].name = null; return was && them.page.evaluate((x) => window.heard?.gone?.({ id: x, name: x }), was); });
    await rooms[me].page.exposeFunction('radioLook', () => { if (them.name) return rooms[me].page.evaluate((x) => window.heard.found({ id: x, name: x }), them.name); });
    await rooms[me].page.exposeFunction('radioCall', (code) => new Promise((done) => { const call = `c${++n}`; replies.set(call, done); void them.page.evaluate((c) => window.heard.call(c), { call, code, from: '' }); }));
    await rooms[me].page.exposeFunction('radioAnswer', (call, reply) => { replies.get(call)?.({ reply, from: '' }); });
  }
  for (const p of [a, b]) await p.page.evaluate(() => {
    const f = window.game.services.get('friends'), heard = window.heard = {};
    const radio = { allow: async () => true, here: async () => null, open: window.radioOpen, close: window.radioClose, look: window.radioLook, stopLooking: async () => {}, call: (_id, code) => window.radioCall(code), answer: window.radioAnswer, on: (e, fn) => { heard[e] = fn; return () => {}; } };
    f.nearby = new f.nearby.constructor(window.game, f, radio, () => f.changed());
  });
}

export const path = '/?fresh&freeze';
/** Two games at once are too much to draw on a machine without a graphics card, so the world is only drawn for a picture. */
const quietly = async (p) => {
  await p.page.evaluate(() => { window.game.services.get('world').draw = () => {}; setInterval(() => window.game.tick(0.1), 100); });
  const shot = p.shot;
  p.shot = async (label) => { await p.page.evaluate(() => { const w = window.game.services.get('world'), none = w.draw; delete w.draw; w.renderOnce(); w.draw = none; }); await shot(label); };
};

/** Anything on the card that sticks out of its side. */
const wide = (p) => p.page.evaluate(() => { const card = document.querySelector('.modal.friends .modal-body'), edge = card.getBoundingClientRect().right + 1; return [...card.querySelectorAll('button, b, small, p, input')].filter((e) => e.getBoundingClientRect().right > edge).map((e) => e.textContent || e.tagName); });

export default async (t) => {
  t.page.setDefaultTimeout(30_000);
  const other = await t.page.context().browser().newContext({ viewport: t.page.viewportSize(), hasTouch: true, isMobile: true }), page = await other.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.setDefaultTimeout(30_000);
  const bo = player({ page, context: other, size: t.size, base: new URL(t.page.url()).origin, pictures: t.pictures });
  await bo.open(path); await quietly(t); await quietly(bo);
  const open = (p) => p.tap('Moor with friends');
  await open(t); await t.shot('1-start');
  await t.page.getByLabel('Friends will see you as').fill('Ann');
  await t.tap('Invite a friend They tie up beside you');
  const box = t.page.getByLabel('Code', { exact: true }); await box.waitFor(); await t.shot('2-invite');
  await open(bo); await bo.page.getByLabel('Friends will see you as').fill('Bo');
  await bo.tap('Join a friend Your house goes to their jetty');
  await bo.page.getByLabel('Their invitation').fill('hello'); await bo.tap('Make my reply'); await bo.see('does not look like a mooring code'); await bo.shot('3-wrong-code');
  await bo.page.getByLabel('Their invitation').fill(`Come and moor!\n${await box.inputValue()}`); await bo.tap('Make my reply');
  const reply = bo.page.getByLabel('Code', { exact: true }); await reply.waitFor(); await bo.shot('4-reply');
  await t.page.getByLabel('Their reply').fill(await reply.inputValue()); await t.tap('Tie up');
  for (const p of [t, bo]) await p.see('My door is open');
  t.same(await t.state((s) => s.houses.home.berth), 'f1', 'the host’s berth'); t.same(await bo.state((s) => s.houses.home.berth), 'f2', 'the guest’s berth');
  await t.wait(700); await t.shot('5-moored');

  await bo.tap('Ask to help'); await t.see('would like to help with your house'); await t.shot('6-asked'); await t.tap('Let them help');
  await bo.tap('.moored .chip:has-text("Decorate")'); await bo.wait(1500); await bo.shot('7-helping');
  t.ok(await bo.page.evaluate(() => window.game.mode.args.house?.includes('~')), 'decorating the friend’s house');
  // Permission taken back in the middle of it.
  await t.tap('.moored [role=switch]'); await bo.until(() => window.game.mode.id === 'live'); await bo.see('would rather carry on alone');

  await t.tap('Close'); await t.wait(400);
  await t.tap('[aria-label$="Friends"]'); await t.tap('Have a look'); await t.wait(1600); await t.shot('8-visit');
  await t.until(() => { const a = window.game.actors.get(window.game.store.state.player.active); return a.house?.includes('~'); }); await t.shot('9-there');

  // A recipe goes across.
  await bo.page.evaluate(() => window.game.store.dispatch('recipe.save', { recipe: { id: 'r1', name: 'Harbour dusk', look: { c: ['plum', 'coral', 'sun'], print: null, shape: {} }, maker: 'Bo', createdDay: 0 } }));
  await bo.tap('[aria-label$="Friends"]'); await bo.tap('.tabs button:has-text("Recipes")'); await bo.tap('.offer button');
  await t.tap('[aria-label$="Friends"]'); await t.tap('.tabs button:has-text("Recipes")'); await t.see('Harbour dusk'); await t.shot('10-recipes'); await t.tap('Keep');
  t.ok(await t.state((s) => Object.values(s.recipes).some((r) => r.name === 'Harbour dusk')), 'kept the recipe');
  await t.tap('.tabs button:has-text("Moored here")'); await t.tap('Cast off'); await t.tap('Really close the jetty');
  for (const p of [t, bo]) await p.until(() => window.game.store.state.houses.home.berth === 'b1' && !Object.keys(window.game.store.state.houses).some((k) => k.includes('~')));

  // The same again without codes.
  await bo.tap('Close'); await sameWifi(t, bo);
  // The guest is there first, and has to see the host appear.
  await open(bo); await bo.tap('Join a friend Your house goes to their jetty'); await bo.see('Looking for jetties');
  await t.tap('Invite a friend They tie up beside you'); await t.see('Friends on this Wi-Fi can see you'); await t.shot('11-beacon');
  await bo.see('Tap to knock'); await bo.shot('12-nearby'); await bo.tap('Ann Tap to knock');
  await t.see('would like to moor beside you'); await bo.see('wave you in'); await t.shot('13-knock'); await t.tap('Let them in');
  for (const p of [t, bo]) await p.until(() => window.game.services.get('friends').friends().length === 2);
  await bo.see('My door is open'); await bo.tap('Cast off'); await bo.tap('Really cast off'); await t.until(() => window.game.services.get('friends').friends().length === 1);

  // Again with the longest name there is and the largest text, knocking while the host has the settings open.
  for (const p of [t, bo]) await p.page.evaluate(() => { const s = window.game.store; s.dispatch('settings.set', { patch: { bigText: true } }); });
  await bo.page.evaluate(() => window.game.store.dispatch('player.name', { name: 'Wwwwwwwwwwwwwwwwww' }));
  await t.tap('Close'); await t.tap('Settings');
  await bo.tap('Join a friend Your house goes to their jetty'); await bo.tap('Ann Tap to knock');
  await t.see('would like to moor beside you'); await t.shot('14-knock-in-settings'); await t.tap('Let them in'); await bo.see('My door is open');
  await t.tap('Close'); await t.tap('[aria-label$="Friends"]'); await t.see('My door is open'); await t.wait(300); await t.shot('15-long-name');
  t.same(await wide(t), [], 'things wider than the card for the host'); t.same(await wide(bo), [], 'things wider than the card for the guest');
  await t.tap('Untie'); await t.tap('Really untie'); await bo.see('Join a friend');

  // This time the answer is no, and knocking again straight away does not bother the host.
  await bo.tap('Join a friend Your house goes to their jetty'); await bo.tap('Ann Tap to knock'); await t.tap('Not now'); await bo.see('not taking visitors');
  await bo.tap('Ann Tap to knock'); await bo.see('cannot take visitors just now'); await bo.shot('16-no');
  await other.close();
  t.same(errors, [], 'errors on the other device');
};
