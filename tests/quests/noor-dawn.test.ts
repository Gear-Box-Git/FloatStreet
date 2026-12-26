import { expect } from 'vitest';
import { playQuest, deck } from '../support/quests';
import { look } from '@/data/palette';
import { add, wears } from './hands-a';

playQuest('noor-dawn', {
  wear: [
    { say: ['wear'], make: (p) => { wears(p, 'noor', 'coat', 'coat-blazer', 'orange', null, 'work'); wears(p, 'noor', 'legs', 'legs-trousers', 'sun', null, 'work'); }, also: ['that orange', 'docked at her'], then: (p) => expect(p.s.residents.noor.wearing).toBe('work') },
    { say: ['wear'], make: (p) => { wears(p, 'noor', 'coat', null, '', null, 'work'); wears(p, 'noor', 'top', 'top-jumper', 'white', null, 'work'); wears(p, 'noor', 'shoes', 'shoes-trainers', 'white', null, 'work'); }, also: 'a history' },
  ],
  lights: [
    { say: ['lights'], make: (p) => { for (const x of [4.6, 7.5, 11.5]) add(p, 'home', 'floor-lamp', deck, x, 11.4); }, also: 'All cream', then: (p) => expect(p.s.residents.noor.wearing).toBe('everyday') },
    { say: ['lights'], make: (p) => { for (const [x, c] of [[4.6, 'red'], [7.5, 'sun'], [11.5, 'mint']] as const) add(p, 'home', 'floor-lamp', deck, x, 11.4, { look: look(c, 'walnut') }); }, also: 'the mint one' },
  ],
  ferry: [
    { say: ['ferry'], also: ['on the engine', 'nobody falling in'] },
    // Juno may have moved in by now, and may even be the one the player is steering.
    { say: ['ferry'], before: (s) => { const j = s.residents.juno; j.home = 'home'; j.spot = { ...s.residents.mara.spot, x: 8 }; s.player.active = 'juno'; }, also: 'She says good morning' },
  ],
});
