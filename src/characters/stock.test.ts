import { expect, it } from 'vitest';
import './stock';
import { hairStyles } from './geom/barber';
import { garments } from './geom/tailor';

it('gives the second thread every piece the game has', async () => {
  const list = () => [...hairStyles.all().map((h) => h.id), ...garments.all().map((g) => g.id)].sort(), stocked = list();
  await import('@/content'); expect(stocked).toEqual(list()); expect(stocked.length).toBeGreaterThan(120);
});
