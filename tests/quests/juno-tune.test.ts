import { playQuest } from '../support/quests';
import { add, dress, lostLuggage, paint, plain, within } from './_hands';

playQuest('juno-tune', {
  room: [
    { say: ['room'], make: within(250, (p) => { add(p, 'rug-check', 'home.bed', 2, 3, { look: plain('plum') }); paint(p, 'home.bed.i6', plain('plum')); }), also: ['all that plum', 'It was sitting down'] },
    { say: ['room'], make: within(250, (p) => { paint(p, 'home.living.i0', plain('mint')); paint(p, 'home.living.i10', plain('red')); }), also: 'got on straight away' },
  ],
  scarf: [
    { say: ['scarf'], make: within(250, (p) => dress(p, 'juno', 'scarf', 'scarf-knit', plain('orange'))), also: 'orange bit' },
    { say: ['scarf'], make: within(250, (p) => dress(p, 'juno', 'scarf', 'scarf-knit', { ...plain('ink', 'dots'), c: ['ink', 'white', 'ink'] })), also: 'slightly faster' },
  ],
  ending: [{ say: ['ending', 'up'], also: 'nothing there' }, { say: ['ending', 'down'], also: 'sat down' }, { say: ['ending', 'stamp'], also: 'said thank you' }],
}, lostLuggage);
