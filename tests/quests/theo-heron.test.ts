import { playQuest, owns } from '../support/quests';
import { look } from '@/data/palette';
import { outside, wears } from './hands-a';

playQuest('theo-heron', {
  boat: [
    { say: ['boat'], make: (p) => outside(p, { hullLook: look('orange', 'white', 'soot') }), also: ['looked at the orange', 'clashed'] },
    { say: ['boat'], before: owns('railing:rail-picket'), make: (p) => outside(p, { railing: 'rail-picket', railingLook: look('red') }), also: 'the red railing' },
    { say: ['boat'], make: (p) => outside(p, { flagLook: look('lagoon', 'white', 'white') }), also: 'that turquoise flag' },
  ],
  dress: [
    { say: ['dress'], make: (p) => { wears(p, 'theo', 'hat', 'hat-sunhat', 'red'); wears(p, 'theo', 'scarf', 'scarf-knit', 'orange', 'zigzag'); }, also: 'deckchair' },
    { say: ['dress'], make: (p) => { wears(p, 'theo', 'legs', 'legs-shorts', 'coral', 'floral'); wears(p, 'theo', 'shoes', 'shoes-trainers', 'orange'); }, also: 'a flower' },
  ],
  oda: [{ say: ['oda'], also: ['Clement', '“please”'] }],
});
