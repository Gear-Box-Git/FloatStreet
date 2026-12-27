import type { Body, Outfit, Resident } from '@/core/types';
import { look } from '@/data/palette';

/** The eight people in the concept picture, as fresh residents. Homes and spots are filled in by newGame. */
const body = (b: Partial<Body>): Body => ({ height: 0.5, weight: 0.5, muscle: 0.5, shoulders: 0.5, hips: 0.5, chest: 0.5, age: 'adult', skin: 'skin4', eyes: 'eyebrown', face: {}, freckles: 0, ...b });
export const make = (id: string, name: string, pronouns: Resident['pronouns'], b: Partial<Body>, r: Partial<Resident> & { everyday: Outfit }): Resident => {
  const { everyday, ...rest } = r;
  return {
    id, name, pronouns, body: body(b), hair: { def: 'hair-crop', look: look('hairdark') }, aids: [], voice: 'voice-warm', voicePitch: 0.5, walk: 'walk-easy',
    quirks: [], outfits: { everyday }, wearing: 'everyday', needs: { rest: 74, company: 66, purpose: 70 }, bonds: {}, home: '', ageDays: 0, tint: 'salmon',
    spot: { house: '', x: 0, z: 0, y: 0, heading: 0 }, ...rest,
  };
};
export const piece = (def: string, ...c: [string, string?, string?, (string | null)?, Record<string, number>?]) => ({ def, look: look(c[0], c[1], c[2], c[3] ?? null, c[4] ?? {}) });

export const PEOPLE: Record<string, Resident> = Object.fromEntries([
  make('mara', 'Mara', 'she', { skin: 'skin6', height: 0.5, hips: 0.55, chest: 0.72, shoulders: 0.42, face: { jaw: 0.4, lips: 0.72, noseWidth: 0.62, eyeSize: 0.62, cheeks: 0.6 } }, {
    hair: { def: 'hair-afro', look: look('hairdark') }, tint: 'salmon', voice: 'voice-warm', job: 'boat-builder', hobby: 'woodwork', quirks: ['early-tide', 'tinkerer', 'big-hugger'],
    everyday: { top: piece('top-tee', 'sun', 'white', 'sun'), legs: piece('legs-jeans', 'blue', 'navy', 'navy'), shoes: piece('shoes-trainers', 'white', 'chalk', 'ink') } }),
  make('ellis', 'Ellis', 'he', { skin: 'skin1', height: 0.68, shoulders: 0.55, eyes: 'eyegreen', freckles: 0.6, chest: 0.2, hips: 0.35, weight: 0.42, face: { noseLength: 0.6, chin: 0.56, jaw: 0.44, eyeSize: 0.52, ears: 0.6 } }, {
    hair: { def: 'hair-crop', look: look('hairred') }, tint: 'sky', voice: 'voice-bright', job: 'librarian', hobby: 'reading', quirks: ['bookish', 'night-owl', 'tea-first'],
    everyday: { top: piece('top-shirt', 'tide', 'mint', 'white', 'stripe-pin'), legs: piece('legs-trousers', 'slate', 'ink', 'ink'), shoes: piece('shoes-loafers', 'slate', 'ink', 'ink'), glasses: piece('glasses-round', 'ink', 'ink', 'ink') } }),
  make('oda', 'Oda', 'she', { skin: 'skin6', age: 'elder', height: 0.42, weight: 0.55, chest: 0.66, shoulders: 0.42, face: { lips: 0.66, noseWidth: 0.64, cheeks: 0.62, eyeSize: 0.56, brow: 0.56 } }, {
    hair: { def: 'hair-curls-short', look: look('hairgrey') }, aids: [{ def: 'aid-wheelchair', look: look('orange', 'violet', 'ink') }], tint: 'salmon', voice: 'voice-gravel', hobby: 'knitting', quirks: ['storyteller', 'stubborn', 'cake-maker'],
    everyday: { top: piece('top-tee', 'plum', 'rose', 'plum'), legs: piece('legs-leggings', 'violet', 'violet', 'violet'), shoes: piece('shoes-loafers', 'soot', 'ink', 'ink'), glasses: piece('glasses-round', 'sun', 'sun', 'sun') } }),
  make('finn', 'Finn', 'he', { skin: 'skin2', age: 'elder', height: 0.56, weight: 0.6, shoulders: 0.6, chest: 0.2, hips: 0.4, face: { noseWidth: 0.68, noseLength: 0.62, browWeight: 0.95, brow: 0.42, ears: 0.7, eyeSize: 0.42, cheeks: 0.6 } }, {
    hair: { def: 'hair-crop', look: look('hairwhite') }, beard: { def: 'beard-full', look: look('hairwhite') }, tint: 'sun', voice: 'voice-deep', job: 'net-mender', hobby: 'fishing', quirks: ['old-salt', 'fish-tales', 'tea-first'],
    everyday: { top: piece('top-shirt', 'navy', 'navy', 'white'), coat: piece('coat-reefer', 'navy', 'navy', 'sun'), legs: piece('legs-trousers', 'bark', 'bark', 'bark'), shoes: piece('shoes-boots', 'brick', 'bark', 'ink') } }),
  make('noor', 'Noor', 'she', { skin: 'skin3', height: 0.46, chest: 0.64, shoulders: 0.4, face: { eyeSize: 0.62, eyeTilt: 0.6, jaw: 0.4, lips: 0.6, noseBridge: 0.62 } }, {
    hair: { def: 'hair-tied', look: look('hairblack') }, tint: 'sun', voice: 'voice-soft', job: 'baker', hobby: 'baking', quirks: ['cake-maker', 'early-tide', 'worrier'],
    everyday: { hat: piece('hat-hijab', 'cream', 'cream', 'cream'), top: piece('top-jumper', 'brick', 'brick', 'brick'), coat: piece('coat-blazer', 'brick', 'brick', 'bark'), legs: piece('legs-trousers', 'violet', 'violet', 'violet'), shoes: piece('shoes-loafers', 'soot', 'ink', 'ink') } }),
  make('theo', 'Theo', 'he', { skin: 'skin7', height: 0.66, muscle: 0.62, shoulders: 0.6, chest: 0.2, hips: 0.38, face: { lips: 0.78, noseWidth: 0.74, jaw: 0.6, mouth: 0.62, browWeight: 0.7 } }, {
    hair: { def: 'hair-crop', look: look('hairblack') }, tint: 'peach', voice: 'voice-deep', job: 'gardener', hobby: 'gardening', quirks: ['green-thumb', 'optimist', 'whistler'],
    everyday: { top: piece('top-tee', 'sun', 'sun', 'sun'), legs: piece('legs-dungarees', 'blue', 'blue', 'sun'), shoes: piece('shoes-boots', 'soot', 'soot', 'ink') } }),
  make('wren', 'Wren', 'they', { skin: 'skin1', height: 0.44, chest: 0.6, shoulders: 0.38, weight: 0.4, face: { jaw: 0.32, eyeTilt: 0.7, eyeSize: 0.6, noseBridge: 0.3, noseLength: 0.4, mouth: 0.4, lips: 0.64 } }, {
    hair: { def: 'hair-bob', look: look('hairblack') }, tint: 'sky', voice: 'voice-bright', job: 'band', hobby: 'music', quirks: ['night-owl', 'show-off', 'magpie'],
    everyday: { dress: piece('dress-slip', 'red', 'red', 'red'), shoes: piece('shoes-loafers', 'navy', 'navy', 'navy') } }),
  make('pip', 'Pip', 'she', { skin: 'skin5', age: 'child', height: 0.5, face: { eyeSize: 0.6, cheeks: 0.65, ears: 0.62 } }, {
    hair: { def: 'hair-ponytail', look: look('hairdark', 'hairdark', 'red') }, tint: 'lilac', voice: 'voice-small', hobby: 'shells', quirks: ['splasher', 'magpie', 'cat-person'],
    everyday: { top: piece('top-tee', 'rose', 'rose', 'rose'), legs: piece('legs-shorts', 'blue', 'blue', 'blue'), shoes: piece('shoes-trainers', 'white', 'white', 'white') } }),
].map((r) => [r.id, r]));
