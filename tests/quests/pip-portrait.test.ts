import { playQuest } from '../support/quests';
import { dress, plain, wall, within } from './_hands';

playQuest('pip-portrait', {
  dress: [
    { say: ['dress', 'captain'], make: within(250, (p) => { dress(p, 'pip', 'coat', 'coat-reefer', plain('navy')); dress(p, 'pip', 'hat', 'hat-beanie', plain('white')); }), also: 'navy coat' },
    { say: ['dress', 'spy'], make: within(250, (p) => { dress(p, 'pip', 'top', 'top-tee', plain('slate')); dress(p, 'pip', 'glasses', 'glasses-round', plain('ink')); }), also: 'absent' },
    { say: ['dress', 'lighthouse'], make: within(250, (p) => { dress(p, 'pip', 'top', 'top-tee', { ...plain('white', 'stripe'), c: ['white', 'red', 'red'] }); dress(p, 'pip', 'hat', 'hat-sunhat', plain('sun')); }), also: 'Two boats' },
  ],
  wall: [
    { say: ['wall'], make: (p) => wall(p, 'home.living', { ...plain('white', 'floral'), c: ['white', 'fern', 'fern'] }), also: 'counted the pattern' },
    { say: ['wall'], make: (p) => wall(p, 'home.bed', plain('rose')), also: 'just a head' },
    { say: ['wall'], make: (p) => wall(p, 'home.kitchen', plain('orange')), also: 'so orange' },
  ],
  elbow: [{ say: ['elbow'], also: 'hamster' }],
});
