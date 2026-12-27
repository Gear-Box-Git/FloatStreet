import { make, PEOPLE, piece } from './starters';

/** People who turn up later. Juno works the ferry's ropes, and arrives without her luggage. */
PEOPLE.juno = make('juno', 'Juno', 'she', { skin: 'skin4', height: 0.58, muscle: 0.62, shoulders: 0.52, chest: 0.5, hips: 0.46, eyes: 'eyehazel', freckles: 0.4, face: { jaw: 0.58, chin: 0.55, cheeks: 0.42, browWeight: 0.7, mouth: 0.62, eyeSize: 0.5, noseBridge: 0.58 } }, {
  hair: { def: 'hair-ponytail', look: { c: ['hairbrown', 'hairbrown', 'hairbrown'], print: null, shape: {} } }, tint: 'mint', voice: 'voice-bright', voicePitch: 0.38, job: 'Works the ropes on the ferry', quirks: ['old-salt', 'whistler', 'homebody'],
  everyday: { top: piece('top-tee', 'white', 'navy', 'navy', 'stripe-breton'), legs: piece('legs-trousers', 'navy', 'navy', 'navy'), shoes: piece('shoes-boots', 'sun', 'sun', 'ink') } });
