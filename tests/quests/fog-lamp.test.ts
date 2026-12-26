import { playQuest } from '../support/quests';
import { add, lostLuggage, outside, plain, within } from './_hands';
import { items } from '@/data/defs';
import type { Play } from '../support/play';

const lamps = (...colours: string[]) => within(250, (p: Play) => { for (const [i, c] of colours.entries()) add(p, 'floor-lamp', 'deck', 1 + i * 3.2, 11.4, { look: { ...items.get('floor-lamp').look, c: [c, 'walnut', 'walnut'] } }); });
playQuest('fog-lamp', {
  lights: [
    { say: ['lights'], make: lamps('sun', 'sun', 'sun'), also: 'Three lamps, all yellow' },
    { say: ['lights'], make: lamps('sun', 'coral', 'mint', 'white'), also: 'a party' },
  ],
  front: [
    { say: ['front'], make: (p) => outside(p, { sidingLook: plain('orange') }), also: 'turned orange' },
    { say: ['front'], make: (p) => outside(p, { sidingLook: plain('red', 'dots') }), also: 'navigation' },
  ],
  pots: [{ say: ['pots'], also: ['Iceland', 'called in for its tea'] }],
}, lostLuggage);
