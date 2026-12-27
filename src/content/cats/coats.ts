import { coats, type CoatDef } from '@/data/defs';
import { look } from '@/data/palette';

/** A coat with the two things fur does not cover. */
export interface FurDef extends CoatDef { eyes: string; nose: string }
const parts: [string, string, string] = ['Fur', 'Markings', 'Pale fur'];
const PINK = '#e8949c';
const fur = (id: string, name: string, pattern: CoatDef['pattern'], c: [string, string, string], eyes: string, nose = PINK): FurDef => ({ id, name, parts, look: look(...c), price: 0, pattern, eyes, nose });

coats.add(
  fur('coat-grey', 'Harbour grey', 'plain', ['#95918f', '#c9c4c0', '#7d7978'], '#9a9a4a'),
  fur('coat-ginger', 'Ginger tabby', 'tabby', ['#e2a05e', '#b9672c', '#f8ead6'], '#c0902f'),
  fur('coat-black', 'Black', 'plain', ['#2b292e', '#38353b', '#1f1d22'], '#d3a92f', '#4a3a3e'),
  fur('coat-tuxedo', 'Tuxedo', 'bicolour', ['#2c2b31', '#f6f3ed', '#f6f3ed'], '#93b24a'),
  fur('coat-tortie', 'Tortoiseshell', 'tortie', ['#3a2f2e', '#c4702f', '#ecc894'], '#c9a33a', '#a4646a'),
  fur('coat-points', 'Dark points', 'points', ['#efe4d0', '#5a4438', '#d9c4a4'], '#5fa4d6', '#6d4f4c'),
  fur('coat-white-socks', 'White with socks', 'socks', ['#f3f0ea', '#8d8a8b', '#f3f0ea'], '#6fb0a0'),
  fur('coat-grey-socks', 'Grey in white socks', 'socks', ['#7f858c', '#f6f4ef', '#f6f4ef'], '#c4a640'),
  fur('coat-brown', 'Brown tabby', 'tabby', ['#a98c6c', '#4d3a2c', '#e9dcc6'], '#8fa64a', '#c77f7c'),
  fur('coat-cream', 'Cream tabby', 'tabby', ['#ecd3ad', '#d3a873', '#fbf4e6'], '#c98f3a'),
);
/** A coat by name. A save may name one that is gone, and then the cat is grey. */
export const furOf = (id: string): FurDef => (coats.find(id) ?? coats.get('coat-grey')) as FurDef;
