import { playQuest, deck, wear } from '../support/quests';

playQuest('wren-party', {
  colour: [{ say: ['colour'], make: (p) => { wear(p, 'mara', 'top', 'coral'); wear(p, 'ellis', 'top', 'coral'); }, also: 'coral' }],
  deck: [
    { say: ['deck'], make: (p) => { p.put('s', 'home', 'sofa-three', deck, 7, 11); p.put('l', 'home', 'floor-lamp', deck, 9, 11); }, also: 'rug' },
    { say: ['deck'], make: (p) => { p.house('home', (h) => { for (const i of Object.values(h.items)) if (i.at.kind === 'deck' && i.def.startsWith('rug')) delete h.items[i.id]; }); p.put('s', 'home', 'sofa-three', deck, 7, 11); p.put('l', 'home', 'floor-lamp', deck, 9, 11); }, also: 'plant led' },
  ],
  shrug: [{ say: ['shrug'], also: 'slippers' }],
});
