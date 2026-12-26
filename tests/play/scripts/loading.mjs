/** Looks at the loading screen part way, then lets the game carry on. */
export const path = null;
export const sizes = ['tablet', 'phone', 'phone-wide'];
export default async (t) => {
  let open; const gate = new Promise((r) => { open = r; });
  await t.page.route(/main(-[\w-]+)?\.(ts|js)/, async (r) => { await gate; await r.continue(); });
  const going = t.open('/?fresh');
  await t.see('Float Street'); await t.wait(900); await t.shot('waiting');
  open(); await going;
  t.same(await t.page.locator('#boot').count(), 0, 'loading screens left');
};
