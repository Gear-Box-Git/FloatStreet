import { piece, sized } from '@/art/piece';
import { cloneLook } from '@/data/defs';
import '@/content/lanterns/shapes';
import { lanternShapes } from '@/life/lantern/contracts';
import { bend, fold, measure } from '@/life/lantern/paperwork';
import { keepsakeOf } from '@/life/lantern/rules';

/** Every lantern has a twin to hang at home: the same drawing, with a cord instead of a tide. */
const CEILING = 2.6;
for (const d of lanternShapes.all()) piece({
  id: keepsakeOf(d.id), name: `${d.name} lantern`, category: 'lights', mount: 'ceiling', price: 26, locked: 'Float one on Lantern Night first.',
  parts: d.parts, look: cloneLook(d.look), printable: true, printSlot: d.printSlot, sliders: [...d.sliders!, { id: 'drop', name: 'Drop', def: 0.5, low: 'High', high: 'Low' }],
  ...sized((s) => { const w = 0.44 * measure({ ...d.look, shape: s }).w; return { w, d: w, h: CEILING }; }), tags: ['light', 'lantern'],
}, (k) => {
  const { h } = measure(k.look), tall = d.tall * h, y = 2.2 - 0.55 * k.s('drop') - tall / 2;
  for (const { role, geometry } of fold(d)) k.geometry(bend(geometry, k.look).translate(0, y, 0), role === 'frame' ? { surface: 'paint', colour: 2 } : { surface: 'glow', colour: role === 'paper' ? 0 : 1, print: role === 'paper' });
  k.cylinder(0.004, 0.004, CEILING - y - tall, [0, (CEILING + y + tall) / 2, 0], { surface: 'rubber', colour: 'ink', sides: 5 });
  k.cylinder(0.035, 0.04, 0.024, [0, CEILING - 0.012, 0], { surface: 'wood', colour: 2, sides: 12 });
  k.anchor('light', [0, y + tall / 2, 0], { colour: '#ffcf8e', power: 0.8, reach: 2.8 });
});
