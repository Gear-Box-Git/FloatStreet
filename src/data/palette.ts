/** The 40 colours. The first eight are the ones shown before "More colours". */
export interface Swatch { id: string; name: string; hex: string }
const list: [string, string, string][] = [
  ['coral', 'Coral', '#c96f5a'], ['marigold', 'Marigold', '#d9a441'], ['cream', 'Cream', '#ede6d2'], ['fern', 'Fern', '#7c9c6b'],
  ['tide', 'Tide', '#5d7f78'], ['mist', 'Mist', '#7f9aa1'], ['harbour', 'Harbour', '#50677f'], ['plum', 'Plum', '#9a5468'],
  ['white', 'Sailcloth', '#f6f4ee'], ['chalk', 'Chalk', '#dfe3e2'], ['pebble', 'Pebble', '#b4b8b6'], ['slate', 'Slate', '#6d7679'], ['ink', 'Ink', '#263238'], ['soot', 'Soot', '#17191b'],
  ['rose', 'Rose', '#d98a9a'], ['blush', 'Blush', '#eac3bd'], ['salmon', 'Salmon', '#dd8672'], ['brick', 'Brick', '#a8503c'], ['red', 'Buoy red', '#cf4238'], ['wine', 'Wine', '#6d2a34'],
  ['peach', 'Peach', '#f0b48e'], ['orange', 'Lifejacket', '#e2623c'], ['amber', 'Amber', '#c07a2c'], ['sun', 'Sun', '#e9b93c'], ['lemon', 'Lemon', '#f2dc7a'], ['sand', 'Sand', '#d3bd97'],
  ['oak', 'Oak', '#b5763f'], ['walnut', 'Walnut', '#7b4a2a'], ['bark', 'Bark', '#4b2f20'], ['olive', 'Olive', '#8b8a4a'],
  ['sage', 'Sage', '#a9c2a4'], ['mint', 'Mint', '#b9dccb'], ['bottle', 'Bottle', '#2f5d4a'], ['teal', 'Teal', '#17545c'], ['lagoon', 'Lagoon', '#2f8f9d'],
  ['sky', 'Sky', '#9cc9e3'], ['blue', 'Dungaree', '#3f74b5'], ['navy', 'Navy', '#1f3a5f'], ['lilac', 'Lilac', '#a58bc4'], ['violet', 'Violet', '#5b4a86'],
];
export const PALETTE: Swatch[] = list.map(([id, name, hex]) => ({ id, name, hex }));
export const QUICK_COLOURS = PALETTE.slice(0, 8);

const extra: [string, string, string][] = [
  // skin
  ['skin1', 'Porcelain', '#f3d3bf'], ['skin2', 'Shell', '#e9bfa2'], ['skin3', 'Honey', '#d6a07a'], ['skin4', 'Clay', '#b97f58'],
  ['skin5', 'Chestnut', '#8f5a3c'], ['skin6', 'Umber', '#6e422c'], ['skin7', 'Cocoa', '#523021'], ['skin8', 'Ebony', '#3a221a'],
  // hair
  ['hairblack', 'Black', '#1b1a1f'], ['hairdark', 'Dark brown', '#38221a'], ['hairbrown', 'Brown', '#5f3b25'], ['hairblond', 'Blond', '#c79a56'],
  ['hairred', 'Red', '#b8481f'], ['hairgrey', 'Grey', '#8f9496'], ['hairwhite', 'White', '#dcdedd'],
  // eyes
  ['eyebrown', 'Brown', '#4a2d1b'], ['eyehazel', 'Hazel', '#7a5a2e'], ['eyegreen', 'Green', '#4f7a55'], ['eyeblue', 'Blue', '#4b7ba6'], ['eyegrey', 'Grey', '#7a858c'],
];
export const SKINS: Swatch[] = extra.slice(0, 8).map(([id, name, hex]) => ({ id, name, hex }));
export const HAIR_COLOURS: Swatch[] = extra.slice(8, 15).map(([id, name, hex]) => ({ id, name, hex }));
export const EYES: Swatch[] = extra.slice(15).map(([id, name, hex]) => ({ id, name, hex }));

const byId = new Map([...list, ...extra].map(([id, , hex]) => [id, hex]));
/** Palette id or '#rrggbb' to '#rrggbb'. */
export const hexOf = (colour: string): string => (colour.startsWith('#') ? colour : (byId.get(colour) ?? '#ff00ff'));

export const look = (a: string, b = a, c = b, print: string | null = null, shape: Record<string, number> = {}) =>
  ({ c: [a, b, c] as [string, string, string], print, shape });
