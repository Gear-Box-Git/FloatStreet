import { playQuest } from '../support/quests';
import { look } from '@/data/palette';

playQuest('noor-crumbs', {
  floor: [
    { say: ['floor'], make: (p) => p.house('home', (h) => { h.rooms['home.kitchen'].floor = look('salmon', 'cream', 'cream', 'dots'); }), also: 'characterful' },
    { say: ['floor'], make: (p) => p.house('home', (h) => { h.rooms['home.kitchen'].floor = look('marigold'); }), also: 'so yellow' },
  ],
  table: [{ say: ['table'], make: (p) => { const t = Object.values(p.s.houses.home.items).find((i) => i.def === 'dining-table')!; for (const [i, d] of ['book-mug', 'cooking-pot', 'flower-pot'].entries()) p.put(`t${i}`, 'home', d, t.at, t.x - 0.4 + i * 0.3, t.z, { on: t.id, y: 0.74 }); }, also: 'their mother' }],
  gulls: [{ say: ['gulls'], also: 'yours' }],
});
