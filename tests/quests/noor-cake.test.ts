import { playQuest } from '../support/quests';
import { act, add, dress, paint, plain, within } from './_hands';
import type { Play } from '../support/play';

const lay = (base: string, at: string, colour: string) => within(250, (p: Play) => { for (const [i, def] of ['book-mug', 'cooking-pot', 'flower-pot'].entries()) add(p, def, at, -0.38 + i * 0.36, 0.14, { on: base, look: plain(colour) }); for (const it of Object.values(p.s.houses.home.items)) if (it.on === base && !it.look.c.includes(colour)) paint(p, it.id, plain(colour)); });
playQuest('noor-cake', {
  table: [
    { say: ['table'], make: (p) => { act(p, 'item.store', { house: 'home', item: 'home.living.i4' }); lay('home.living.i3', 'home.living', 'lilac')(p); }, also: 'What a lot of lilac' },
    { say: ['table'], make: (p) => { const t = Object.values(p.s.houses.home.items).find((i) => i.def === 'coffee-table' && i.at.kind === 'deck')!; lay(t.id, 'deck', 'coral')(p); }, also: 'all that coral' },
  ],
  escort: [
    { say: ['escort'], make: within(250, (p) => { dress(p, 'noor', 'dress', 'dress-slip', plain('violet'), 'party'); dress(p, 'noor', 'scarf', 'scarf-knit', plain('sun'), 'party'); }), also: 'violet dress' },
    { say: ['escort'], make: within(250, (p) => { dress(p, 'noor', 'coat', 'coat-blazer', plain('orange'), 'party'); dress(p, 'noor', 'shoes', 'shoes-loafers', plain('orange'), 'party'); }), also: 'all orange' },
  ],
  small: [{ say: ['small'], also: 'late' }],
});
