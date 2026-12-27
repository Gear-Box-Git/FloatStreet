import type { House, Id } from '@/core/types';
import { finnHouse } from './finn';
import { noorHouse } from './noor';
import { theoHouse } from './theo';
import { wrenHouse } from './wren';

/** Who lives where when nobody has been moved, and where they are found first. Houses are built fresh each time they are asked for. */
export interface Household { house: Id; build: () => House; people: { id: Id; x: number; z: number; heading: number }[] }
export const HOUSEHOLDS: Household[] = [
  { house: 'finn-house', build: finnHouse, people: [{ id: 'finn', x: 3.6, z: 10.3, heading: 0.3 }] },
  { house: 'noor-house', build: noorHouse, people: [{ id: 'noor', x: 6.3, z: 6.2, heading: 0 }] },
  { house: 'wren-house', build: wrenHouse, people: [{ id: 'wren', x: 3.6, z: 8.7, heading: 0.5 }] },
  { house: 'theo-house', build: theoHouse, people: [{ id: 'theo', x: 11.4, z: 8.8, heading: 2.6 }, { id: 'pip', x: 9.2, z: 10.9, heading: 0.2 }] },
];
