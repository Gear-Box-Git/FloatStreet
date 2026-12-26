import { openings } from '@/data/defs';
import { look } from '@/data/palette';
import { openingDrawers } from '@/art/contracts';

const base = { price: 20, look: look('white', 'ink', 'white'), parts: ['Frame', 'Glass', 'Sill'] as [string, string, string] };
openings.add(
  { ...base, id: 'win-sash', name: 'Sash window', kind: 'window', w: 1.3, h: 1.25, sill: 0.9 },
  { ...base, id: 'win-small', name: 'Small window', kind: 'window', w: 0.8, h: 0.8, sill: 1.35 },
  { ...base, id: 'door-panel', name: 'Panel door', kind: 'door', w: 0.95, h: 2.1, sill: 0, look: look('orange', 'white', 'sun'), parts: ['Door', 'Frame', 'Knob'] },
  { ...base, id: 'arch', name: 'Doorway', kind: 'door', w: 1, h: 2.1, sill: 0, parts: ['Trim', 'Trim', 'Trim'] },
);
// First drafts. The house area replaces these.
const frame = (id: string, leaf: boolean) => openingDrawers.add({ id, draw(k, { w, h, wall }) {
  const t = 0.07, d = wall + 0.05;
  k.box([t, h, d], [-w / 2 + t / 2, h / 2, 0], { surface: 'paint', colour: leaf ? 1 : 0 }).box([t, h, d], [w / 2 - t / 2, h / 2, 0], { surface: 'paint', colour: leaf ? 1 : 0 }).box([w, t, d], [0, h - t / 2, 0], { surface: 'paint', colour: leaf ? 1 : 0 });
  if (leaf) k.box([w - 0.12, h - 0.08, 0.05], [0, h / 2 - 0.03, 0], { surface: 'paint', colour: 0 });
  else if (id !== 'arch') k.box([w, t, d], [0, t / 2, 0], { surface: 'paint', colour: 0 }).box([w - 0.1, h - 0.1, 0.02], [0, h / 2, 0], { surface: 'glass', colour: 'sky' });
} });
frame('win-sash', false); frame('win-small', false); frame('door-panel', true); frame('arch', false);
