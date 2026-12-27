/** Recolours the sofa, moves it, copies it, packs it away and gets it back, prints, recipes, walls. */
import { making } from '../making.mjs';
export const path = '/?fresh&freeze&quality=low';
export default async (t) => {
  const m = making(t), { page } = t, find = async (def) => Object.values((await m.house()).items).filter((i) => i.def === def);
  await t.tap('Decorate'); await m.settle(1.5); await m.pictures(); await t.shot('shelves');
  await page.locator('.bar button').filter({ hasText: /room|Kitchen|Kittiwake/ }).first().tap(); await t.wait(150); await page.getByText('Living room', { exact: true }).last().tap(); await m.settle(1.5);
  const [sofa] = await find('sofa-three'); await t.tapAt(...(await m.spot(1 + sofa.x, 0.45, 5 + sofa.z))); await m.settle(1.2); await m.pictures(); await t.shot('sofa');
  await t.see('Three-seat sofa');
  await page.locator('.dock [data-colour=plum]').tap(); await m.settle(0.6); t.same((await find('sofa-three'))[0].look.c[0], 'plum', 'fabric');
  await page.getByRole('radio', { name: 'Cushions' }).tap(); await page.locator('.dock [data-colour=fern]').tap(); await m.settle(0.6); t.same((await find('sofa-three'))[0].look.c.slice(0, 2), ['plum', 'fern'], 'cushions too');
  await page.getByRole('button', { name: 'More colours' }).tap(); await t.wait(200); await t.shot('forty'); await page.locator('.palette [data-colour=lagoon]').tap(); await t.back(); await m.settle(0.5);
  t.same((await find('sofa-three'))[0].look.c[1], 'lagoon', 'a colour from the full forty');
  const print = page.locator('.prints-in [role=radio]').nth(2); await print.scrollIntoViewIfNeeded(); await print.tap(); await m.settle(0.6); t.ok((await find('sofa-three'))[0].look.print, 'a print'); await t.shot('print');
  await t.tap('Save these colours'); await t.wait(200); t.same(await t.state((s) => Object.keys(s.recipes).length), 1, 'recipes');
  await t.tap('Surprise me'); await m.settle(0.6); await t.shot('surprise');
  const was = (await find('sofa-three'))[0], from = await m.spot(1 + was.x, 0.45, 5 + was.z), to = await m.spot(1 + was.x + 0.5, 0.45, 5 + was.z + 1.2);
  await m.carry(from, to, 'moving'); const now = (await find('sofa-three'))[0]; t.ok(now.x !== was.x || now.z !== was.z, 'the sofa to move');
  await t.tap('Turn'); await m.settle(0.6); t.ok((await find('sofa-three'))[0].rot !== now.rot, 'the sofa to turn');
  await t.tap('Pack away'); await m.settle(0.8); t.same((await find('sofa-three')).length, 0, 'sofas left'); await t.shot('packed');
  await t.tap('Undo'); await m.settle(0.6); t.same((await find('sofa-three')).length, 1, 'sofas after undo');
  await t.tap('Plants'); await m.settle(0.5); await m.pictures(); const n = Object.keys((await m.house()).items).length;
  await page.locator('.shelves .tiles .tile:not([aria-label*=Locked])').first().tap(); await m.settle(); t.same(Object.keys((await m.house()).items).length, n + 1, 'one more piece'); await t.shot('placed');
  await m.finish(); await t.shot('after');
};
