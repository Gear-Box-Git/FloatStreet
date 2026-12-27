import { playQuest, wear } from '../support/quests';

playQuest('finn-scarf', {
  hat: [{ say: ['hat'], make: (p) => wear(p, 'finn', 'hat', 'orange'), also: 'Like bookends' }, { say: ['hat'], make: (p) => wear(p, 'finn', 'hat', 'lilac', 'dots'), also: 'pattern' }],
  swap: [{ say: ['swap'], make: (p) => wear(p, 'mara', 'top', 'orange'), also: 'Mara' }], truth: [{ say: ['truth'], also: 'socks' }],
});
