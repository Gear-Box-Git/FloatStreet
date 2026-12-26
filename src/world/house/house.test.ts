import { Box3, PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { newGame } from '@/app/newGame';
import { createArt } from '@/art';
import { Bus } from '@/core/events';
import type { Game } from '@/core/game';
import { Services } from '@/core/services';
import { createHouseView } from './index';

const services = new Services();
services.provide('art', createArt());
const game = { services, bus: new Bus() } as unknown as Game;
const house = () => newGame().houses.home;

describe('house view', () => {
  it('opens and closes without a screen', () => {
    const v = createHouseView(house(), game);
    let t = performance.now(); v.setCut('open'); console.log('open', performance.now() - t);
    t = performance.now(); v.setCut('closed'); console.log('closed', performance.now() - t);
    expect(new Box3().setFromObject(v.group).isEmpty()).toBe(false);
    v.dispose();
  });
});
void PerspectiveCamera; void Raycaster; void Vector3;
