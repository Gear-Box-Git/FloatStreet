import { expect } from 'vitest';
import { playQuest } from '../support/quests';
import { wears } from './hands-a';

const met = (p: { s: { facts: Record<string, unknown> } }) => expect(p.s.facts['juno.met']).toBe(true);
playQuest('lost-luggage', {
  ropes: [
    { say: ['ropes'], make: (p) => { wears(p, 'juno', 'coat', 'coat-reefer', 'orange'); wears(p, 'juno', 'shoes', 'shoes-boots', 'brick'); }, also: ['the orange', 'pockets'], then: met },
    { say: ['ropes'], make: (p) => { wears(p, 'juno', 'top', 'top-jumper', 'navy'); wears(p, 'juno', 'hat', 'hat-beanie', 'red'); wears(p, 'juno', 'shoes', 'shoes-trainers'); }, also: ['the red', 'elbows'] },
  ],
  match: [
    { say: ['match'], make: (p) => { wears(p, 'juno', 'top', 'top-tee', 'sun'); wears(p, 'juno', 'legs', 'legs-jeans', 'blue'); wears(p, 'juno', 'shoes', 'shoes-trainers'); }, also: 'called me Mara' },
    { say: ['match'], make: (p) => { wears(p, 'juno', 'top', 'top-shirt', 'tide'); wears(p, 'juno', 'legs', 'legs-trousers', 'slate'); wears(p, 'juno', 'shoes', 'shoes-boots', 'red'); }, also: 'Ellis and I' },
  ],
  tea: [{ say: ['tea'], also: 'same shape as me', then: (p) => { met(p); expect(p.s.residents.juno.outfits.everyday!.shoes!.def).toBe('shoes-boots'); } }],
});
