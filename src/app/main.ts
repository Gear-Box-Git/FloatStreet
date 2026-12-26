import '@fontsource-variable/outfit';
import '@fontsource-variable/nunito-sans';
import '@/content';
import { artSystem } from '@/art';
import { audioSystem } from '@/audio';
import { buildSystem } from '@/build';
import { charactersSystem } from '@/characters';
import { netSystem } from '@/net';
import { questsSystem } from '@/quests';
import { saveSystem } from '@/save';
import { simSystem } from '@/sim';
import { uiSystem } from '@/ui';
import { worldSystem } from '@/world';
import { createGame } from './createGame';
import { newGame } from './newGame';

const game = await createGame(newGame(), [saveSystem, artSystem, worldSystem, charactersSystem, simSystem, buildSystem, questsSystem, audioSystem, netSystem, uiSystem]);
(window as unknown as { game: typeof game }).game = game;

let last = performance.now();
const params = new URLSearchParams(location.search);
// ?freeze lets tests and screenshots step time themselves with game.tick().
if (!params.has('freeze')) {
  const frame = (now: number) => { game.tick((now - last) / 1000); last = now; requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
}
document.documentElement.dataset.ready = 'true';
