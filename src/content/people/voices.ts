import { voices } from '@/data/defs';

/** How each one sounds is in audio/synth/speech.ts. Any voice goes with any body. */
voices.add(
  { id: 'voice-warm', name: 'Warm' }, { id: 'voice-bright', name: 'Bright' }, { id: 'voice-soft', name: 'Soft' },
  { id: 'voice-deep', name: 'Deep' }, { id: 'voice-gravel', name: 'Gravel' }, { id: 'voice-small', name: 'Small' },
);
export const WALKS = [{ id: 'walk-easy', name: 'Easy' }, { id: 'walk-bouncy', name: 'Bouncy' }, { id: 'walk-stroll', name: 'Unhurried' }];
