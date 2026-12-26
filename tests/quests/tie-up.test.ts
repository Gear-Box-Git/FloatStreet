import { expect } from 'vitest';
import { playQuest } from '../support/quests';
import { dress, hands, hang, helped, order, stand, top, walls } from './hands-b';
import type { Play } from '../support/play';
import type { GameState } from '@/core/types';
import { look } from '@/data/palette';

/** How Juno’s earlier quest left her, and anything from the parts before. */
const lives = (where: 'home' | 'oda-house' | 'ferry', facts: Record<string, string> = {}) => (s: GameState): void => {
  s.quests['juno-bunk'] = { status: 'done', step: 'end', answer: 'home', vars: {}, startedDay: 3, doneDay: 3 };
  Object.assign(s.facts, { 'juno.home': where, ...facts });
  s.residents.juno.home = where === 'ferry' ? '' : where;
};
const bed = (p: Play, house: string) => Object.values(p.s.houses[house].items).find((i) => i.def === 'bed-double')!;
const ends = (fact: string, home?: string) => (p: Play) => { expect(p.s.facts['juno.end']).toBe(fact); expect(p.s.residents.juno).toBeTruthy(); if (home !== undefined) expect(p.s.residents.juno.home).toBe(home); };

playQuest('tie-up-1', {
  place: [
    { say: ['place'], make: hands((p) => { hang(p, 'coat-hooks', 'home.living', ['navy', 'ink', 'sun']); hang(p, 'wall-shelf', 'home.living'); }), also: ['gone over my bag', 'to the navy'], before: lives('home') },
    { say: ['place'], make: hands((p) => { hang(p, 'coat-hooks', 'oda.bed', ['white', 'ink', 'sun'], 'oda-house'); hang(p, 'wall-shelf', 'oda.bed', [], 'oda-house'); }), also: ['run over my bag twice', 'the white coat hooks'], before: lives('oda-house') },
  ],
  clothes: [
    { say: ['clothes'], make: hands((p) => { dress(p, 'juno', 'coat', 'coat-reefer', 'orange'); dress(p, 'juno', 'hat', 'hat-sunhat', 'sand'); }), also: ['only the hammock', 'orange coat', 'isn’t even trying'], before: lives('ferry') },
    { say: ['clothes'], make: hands((p) => { dress(p, 'juno', 'coat', 'coat-reefer', 'teal'); dress(p, 'juno', 'scarf', 'scarf-knit', 'sun'); }), also: 'remembered the scarf' },
  ],
  what: [{ say: ['what'], also: 'the fourth boat' }],
}, (s) => { lives('home')(s); helped(17)(s); });

playQuest('tie-up-2', {
  swot: [
    { say: ['swot'], make: hands((p) => { const d = stand(p, 'desk', 'home.bed', 2, 3.6); stand(p, 'stool', 'home.bed', 2, 2.9); top(p, 'table-lamp', d); }), also: ['next to my jumper'], before: lives('home', { 'tie-up.bag': 'place' }) },
    { say: ['swot'], make: hands((p) => { stand(p, 'desk', 'deck', 8, 11.5); stand(p, 'stool', 'deck', 8, 10.8); stand(p, 'floor-lamp', 'deck', 9.3, 11.4); }), also: 'just harbour', before: lives('ferry') },
    { say: ['swot'], make: hands((p) => { stand(p, 'side-table', 'home.bath', 1.4, 3.2); stand(p, 'stool', 'home.bath', 0.8, 3.2); stand(p, 'floor-lamp', 'home.bath', 2.4, 3.4); }), also: 'in the bathroom' },
  ],
  smart: [
    { say: ['smart'], make: hands((p) => dress(p, 'juno', 'coat', 'coat-blazer', 'plum')), also: ['gone soft', 'looked at the plum', 'Boots. Good.'], before: lives('home', { 'tie-up.bag': 'clothes' }) },
    { say: ['smart'], make: hands((p) => { dress(p, 'juno', 'top', 'top-shirt', 'sky'); dress(p, 'juno', 'shoes', 'shoes-loafers', 'soot'); }), also: 'at the sky-blue' },
  ],
  finn: [{ say: ['finn'], also: ['we ate them', 'Half a mark', 'Herring'], before: lives('oda-house', { 'tie-up.bag': 'what' }) }],
}, lives('home', { 'tie-up.bag': 'place' }));

const papers = (exam: string) => ({ 'tie-up.bag': 'place', 'tie-up.exam': exam });
playQuest('tie-up-3', {
  stays: [
    { say: ['stays'], make: hands((p) => { order(p, 'item.look', { house: 'home', item: bed(p, 'home').id, look: look('navy', 'white', 'sun') }); hang(p, 'picture-abstract', 'home.bed'); walls(p, 'home.bed', 'mint'); }), also: ['to the desk', 'It’s mint. I hung a picture', 'mug of mine'], before: lives('home', papers('swot')), then: ends('stays', 'home') },
    { say: ['stays'], make: hands((p) => { order(p, 'item.look', { house: 'oda-house', item: bed(p, 'oda-house').id, look: look('navy', 'white', 'sun') }); hang(p, 'coat-hooks', 'oda.bed', [], 'oda-house'); walls(p, 'oda.bed', 'sun', null, 'oda-house'); }), also: ['a row of hooks', 'the small owl in my bed'], before: lives('oda-house', papers('swot')), then: ends('stays', 'oda-house') },
    // A raft with space on it, and somebody new aboard.
    { say: ['stays'], make: hands((p) => { order(p, 'room.add', { house: 'home', def: 'bedroom', furnished: false, id: 'hers', x: 1, z: 1, rot: 0, level: 1, raised: false }); stand(p, 'bed-double', 'hers', 1.2, 1.4); hang(p, 'wall-shelf', 'hers'); walls(p, 'hers', 'coral'); }, 420), also: ['It’s coral', 'nothing swung'],
      before: (s) => { lives('ferry', papers('swot'))(s); s.houses.home.raft = { w: 14, d: 12, maxRooms: 6 }; }, then: (p) => { ends('stays', 'home')(p); expect(p.s.facts['juno.home']).toBe('home'); } },
  ],
  sails: [
    { say: ['sails'], make: hands((p) => { dress(p, 'juno', 'coat', 'coat-reefer', 'navy'); dress(p, 'juno', 'scarf', 'scarf-knit', 'sun'); }), also: ['in the glass', 'Mara’s yellow', 'from Monday', 'ironed it'], before: lives('ferry', papers('smart')), then: ends('sails', '') },
    { say: ['sails'], make: hands((p) => { dress(p, 'juno', 'coat', 'coat-reefer', 'teal'); dress(p, 'juno', 'hat', 'hat-beanie', 'plum'); dress(p, 'juno', 'top', 'top-jumper', 'white'); }), also: 'Oda’s plum', then: ends('sails', 'home') },
  ],
  toss: [{ say: ['toss'], also: ['for the question', 'crossed out', 'halfway to the door'], before: lives('home', papers('finn')), then: ends('toss', 'home') }],
}, lives('home', papers('swot')));
