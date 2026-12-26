import { hearingAid, wheelchair } from '@/characters/geom/chair';
import { garments } from '@/characters/geom/tailor';
import { aids } from '@/data/defs';
import { look } from '@/data/palette';

aids.add(
  { id: 'aid-wheelchair', name: 'Wheelchair', kind: 'wheelchair', parts: ['Frame', 'Tyres', 'Cushions'], look: look('orange', 'violet', 'ink'), price: 0 },
  { id: 'aid-cane', name: 'Walking stick', kind: 'cane', parts: ['Stick', 'Handle', 'Foot'], look: look('oak', 'walnut', 'soot'), price: 0 },
  { id: 'aid-hearing', name: 'Hearing aid', kind: 'hearing', parts: ['Case', 'Tube', 'Earpiece'], look: look('coral', 'chalk', 'chalk'), price: 0 },
);
garments.add({ id: 'aid-wheelchair', cut: wheelchair }, { id: 'aid-hearing', cut: hearingAid }, { id: 'aid-cane', cut() { /* carried, so it is a prop: see characters/props */ } });
