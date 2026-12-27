/** Dresses Mara: a new top, colours, a hat, hair, a party outfit, then Ellis. */
import { making } from '../making.mjs';
export const path = '/?fresh&freeze&quality=low';
export default async (t) => {
  const m = making(t), { page } = t, mara = () => t.state((s) => s.residents.mara), pick = async () => { await page.locator('.wardrobe .tiles .tile[aria-pressed=false]:not([aria-label*=Locked]):not([aria-label=None])').first().tap(); await m.settle(); };
  await t.tap('Dress'); await m.settle(1.5); await m.pictures(); await t.shot('open');
  const top = (await mara()).outfits.everyday.top.def; await pick(); const w = (await mara()).outfits.everyday; t.ok(w.top?.def !== top || w.dress, 'something new on'); await t.shot('new');
  await page.getByRole('radio', { name: /^Dress(es)?$/ }).tap(); await m.settle(0.4); await pick(); await m.pictures(); t.ok((await mara()).outfits.everyday.dress, 'a dress on');
  await page.locator('.wardrobe [data-colour=marigold]').tap(); await m.settle(0.8); await t.shot('dress');
  for (const tab of ['Hat', 'Shoes', 'Hair']) { await t.tap(tab); await m.settle(1); await m.pictures(); await pick(); await t.shot(tab.toLowerCase()); }
  t.ok((await mara()).outfits.everyday.hat, 'a hat'); t.ok((await mara()).hair.def !== 'hair-afro', 'a new cut');
  await page.locator('.occasion button').first().tap(); await t.wait(150); await page.getByRole('button', { name: /^Party/ }).tap(); await m.settle(); t.same((await mara()).wearing, 'party', 'occasion');
  await m.carry([0.35 * page.viewportSize().width, 0.35 * page.viewportSize().height], [0.55 * page.viewportSize().width, 0.35 * page.viewportSize().height]); await t.shot('turned');
  await t.tap('Outfit'); await t.tap('Surprise me'); await m.pictures(); await t.shot('surprise');
  await m.finish(); await m.settle(1); await t.shot('after');
};
