import type { Game } from '@/core/game';
import type { House } from '@/core/types';
import type { HouseView } from '../contracts';
import { BuiltHouse } from './view';

export function createHouseView(house: House, game: Game): HouseView { return new BuiltHouse(house, game); }
export { hoistHeight, setHoist } from './view';
export { styleSample, type StyleKind } from './sample';
export type { Pick } from './mesher';
