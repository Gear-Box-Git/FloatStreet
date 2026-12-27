import { playQuest } from '../support/quests';
import { add, dress, move, plain, within } from './_hands';
import type { Play } from '../support/play';

/** A desk under the living room window, once the armchair has been asked to move. */
const desk = (p: Play, colour: string) => {
  move(p, 'home.living.i2', 4.3, 2.4);
  const id = add(p, 'desk', 'home.living', 0.45, 2, { rot: Math.PI / 2, look: plain(colour) });
  add(p, 'desk-chair', 'home.living', 1.1, 2);
  add(p, 'table-lamp', 'home.living', 0, 0.45, { on: id });
  return id;
};
playQuest('ellis-letter', {
  desk: [
    { say: ['desk', 'love'], make: within(250, (p) => { add(p, 'book-mug', 'home.living', 0, -0.4, { on: desk(p, 'coral') }); }), also: ['It is coral', 'to the left', 'obviously'] },
    { say: ['desk', 'still'], make: within(250, (p) => { desk(p, 'teal'); }), also: ['It is teal', 'fiddle', 'I checked'] },
  ],
  dress: [
    { say: ['dress', 'soon'], make: within(250, (p) => dress(p, 'ellis', 'scarf', 'scarf-knit', plain('mint'))), also: ['ink', 'More sooner'] },
    { say: ['dress', 'love'], make: within(250, (p) => dress(p, 'ellis', 'coat', 'coat-blazer', plain('slate'))), also: 'pockets' },
    { say: ['dress', 'love'], make: within(250, (p) => dress(p, 'ellis', 'hat', 'hat-beanie', plain('tide'))), also: 'respectful' },
  ],
  postcard: [{ say: ['postcard', 'soon'], also: 'comma' }],
});
