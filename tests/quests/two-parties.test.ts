import { expect } from 'vitest';
import { deck, inRoom, playQuest } from '../support/quests';
import type { Play } from '../support/play';
import type { GameState } from '@/core/types';
import { look } from '@/data/palette';
import { act, add, dress, find, paint } from './hands';

/** Juno has to have lost her luggage first. That quest is somebody else's. */
const luggage = (s: GameState) => { s.quests['lost-luggage'] = { status: 'done', step: 'end', answer: 'kit', vars: {}, startedDay: 3, doneDay: 3 }; };
const was = (facts: GameState['facts']) => (s: GameState) => { Object.assign(s.facts, facts); };
const feud = (p: Play) => !!p.s.residents.wren.bonds.juno?.feud, living = 'home.living';
const three = (p: Play, l: ReturnType<typeof look>) => { for (const d of ['planter-box', 'rug-check', 'coffee-table']) paint(p, 'home', find(p, 'home', d, 'deck'), l); };
const clear = (p: Play) => { for (const d of ['coffee-table', 'tv-stand']) act(p, 'item.store', { house: 'home', item: find(p, 'home', d, living) }); };

playQuest('two-parties-1', {
  wren: [
    { say: ['wren'], make: (p) => three(p, look('lilac')), also: ['Everything lilac', 'Nobody was moving'], then: (p) => { expect(p.s.facts['parties.side']).toBe('wren'); expect(feud(p)).toBe(true); expect(p.s.facts['flag.home']).toBe(false); } },
    { say: ['wren'], make: (p) => { for (const [d, c] of [['planter-box', 'sky'], ['rug-check', 'rose'], ['coffee-table', 'fern']]) paint(p, 'home', find(p, 'home', d, 'deck'), look(c, 'white', 'white', 'dots')); }, also: '“Dots”, everywhere' },
  ],
  juno: [
    { say: ['juno'], make: (p) => { clear(p); act(p, 'room.style', { house: 'home', room: living, part: 'floor', look: look('teal') }); }, also: ['That teal floor', 'the chorus'] },
    { say: ['juno'], make: (p) => { clear(p); add(p, 'home', 'pendant-lamp', inRoom(living), 2.4, 2.2); }, also: 'The rest is napkins' },
  ],
  hats: [{ say: ['hats'], also: ['raise my hat', 'with their sandwich in it'] }],
}, luggage);

const ground = (p: Play) => act(p, 'exterior.set', { house: 'home', patch: { flagLook: look('lagoon', 'white', 'white'), hullLook: look('lagoon', 'white', 'soot') } });
playQuest('two-parties-2', {
  envoy: [
    { say: ['envoy'], before: was({ 'parties.side': 'wren' }), make: (p) => dress(p, 'pip', 'party', 'coat', 'coat-reefer', 'navy'), also: ['because you helped Wren', 'I only needed navy', 'same barrel'], then: (p) => expect(p.s.residents.pip.wearing).toBe('everyday') },
    { say: ['envoy'], before: was({ 'parties.side': 'juno' }), make: (p) => { dress(p, 'pip', 'party', 'scarf', 'scarf-knit', 'red'); dress(p, 'pip', 'party', 'hat', 'hat-beanie', 'white'); }, also: ['because you helped Juno', 'some red on and some white on'] },
  ],
  deck: [{ say: ['deck'], before: was({ 'parties.side': 'hats' }), make: ground, also: ['because of the hats', 'a lot of turquoise', 'Not winning'] }],
  tell: [{ say: ['tell'], before: was({ 'parties.side': 'wren' }), also: ['In a very good hat', 'Everybody came out shinier'], then: (p) => expect(feud(p)).toBe(true) }],
}, luggage);

const over = (p: Play) => { expect(feud(p)).toBe(false); expect(p.s.facts['flag.home']).toBe(false); expect(p.s.recipes['gift.two-parties']).toBeTruthy(); };
playQuest('two-parties-3', {
  one: [{ say: ['one'], before: was({ 'parties.side': 'wren', 'parties.bunting': 'envoy' }), make: (p) => { three(p, look('violet')); add(p, 'home', 'floor-lamp', deck, 11.5, 10.6); }, also: ['about sandwiches', 'All that violet', 'me letting it go'], then: over }],
  contest: [
    { say: ['contest'], before: was({ 'parties.side': 'juno', 'parties.bunting': 'deck' }), make: (p) => { dress(p, 'ellis', 'party', 'hat', 'hat-sunhat', 'plum'); dress(p, 'ellis', 'party', 'coat', 'coat-blazer', 'plum'); }, also: ['stopped missing the jetty', 'Ellis gave us nine', 'plum hat', 'From above'], then: (p) => { over(p); expect(p.s.residents.ellis.wearing).toBe('everyday'); } },
    { say: ['contest'], before: was({ 'parties.side': 'hats', 'parties.bunting': 'tell' }), make: (p) => { dress(p, 'mara', 'party', 'hat', 'hat-beanie', 'sage'); dress(p, 'mara', 'party', 'top', 'top-shirt', 'olive'); }, also: ['Nice hat', 'You gave us nine', 'Bring both'], then: over },
  ],
  queue: [{ say: ['queue'], before: was({ 'parties.side': 'hats', 'parties.bunting': 'tell' }), also: ['So we went out and joined it'], then: over }],
}, luggage);
