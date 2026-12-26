import '@/content';
import { artSystem } from '@/art';
import { audioSystem } from '@/audio';
import { buildSystem } from '@/build';
import { charactersSystem } from '@/characters';
import type { Game, System } from '@/core/game';
import { lifeSystem } from '@/life';
import { netSystem } from '@/net';
import { questsSystem } from '@/quests';
import { beginSlot, loadLatest, saveService, saveSystem } from '@/save';
import { simSystem } from '@/sim';
import * as ui from '@/ui';
import { worldSystem } from '@/world';
import { createGame } from './createGame';
import { breathe, finishLoading, progress } from './loading';
import { newGame } from './newGame';
import { soundCuesSystem } from './soundCues';
import { PlainError, showRescue } from './rescue';

declare global {
  interface Window {
    /** Android's back button and gesture call this. Return true if it closed something; false sends the app to the background. */
    floatStreetBack?: () => boolean;
  }
}
declare module '@/core/events' {
  interface EventMap {
    /** The app went out of sight or came back. Stop sound and anything on a timer while hidden. */
    'app.hidden': { hidden: boolean };
  }
}

const systems: System[] = [saveSystem, artSystem, worldSystem, charactersSystem, simSystem, lifeSystem, buildSystem, questsSystem, audioSystem, netSystem, soundCuesSystem, ui.uiSystem];
const SAYING: Record<string, string> = {
  save: 'Finding your house', art: 'Mixing the paint', world: 'Filling the harbour', characters: 'Waking everyone up', sim: 'Winding the clocks', life: 'Counting the cats',
  build: 'Oiling the crane', quests: 'Raising the flags', audio: 'Asking the gulls to keep it down', net: 'Checking the post', cues: 'Tuning the kettle', ui: 'Putting the kettle on',
};

/**
 * Address options, for tests and for restarts:
 *   ?fresh     a new game that is always the same, in a slot of its own
 *   ?freeze    nothing moves until a script calls game.tick(dt)
 *   ?slot=ID   open one slot   ?new  a new game   ?earlier  the last restore point
 */
export async function start(): Promise<void> {
  const params = new URLSearchParams(location.search), frozen = params.has('freeze');
  if (!document.createElement('canvas').getContext('webgl2')) throw new PlainError('This device can’t draw the harbour. The game needs WebGL 2. Updating Android System WebView often helps.');
  progress(0.08, SAYING.save); await breathe();

  const fresh = params.has('fresh'), slot = params.get('slot') ?? undefined;
  const loaded = fresh || params.has('new') ? null : (await loadLatest({ slot, earlier: params.has('earlier') }) ?? (slot ? await loadLatest() : null));
  // Tests get the same harbour every time. Players each get their own.
  const seed = fresh || frozen ? undefined : Math.floor(Math.random() * 2 ** 31);
  if (!loaded) beginSlot(fresh ? 'fresh' : undefined);
  // A restart is asked for once. The next plain reload should open the newest save.
  for (const k of ['slot', 'new', 'earlier']) params.delete(k);
  history.replaceState(null, '', `${location.pathname}${params.size ? `?${params}` : ''}`);

  let step = 0;
  const at = (part: number) => 0.12 + (0.84 * (step + part)) / systems.length;
  const game = await createGame(loaded?.state ?? newGame(seed), systems, async (s, i, g) => {
    if (i === 0) g.bus.on('boot.progress', (p) => progress(at(p.part), p.text));
    step = i; progress(at(0), SAYING[s.id]); await breathe();
  });
  (window as unknown as { game: typeof game }).game = game;
  window.floatStreetBack = (ui as { goBack?: () => boolean }).goBack ?? (() => {
    if (game.mode.id === 'live' || game.mode.id === 'title') return false;
    game.setMode('live'); return true;
  });
  game.bus.emit('game.loaded', { fresh: !loaded });

  if (frozen) await finishLoading(true);
  else {
    if (!fresh) game.setMode('title');
    game.tick(0); await breathe();
    run(game);
    await finishLoading();
  }
  if (loaded?.recovered) game.bus.emit('toast', { text: 'Your last save was damaged, so this is the one before it.' });
  document.documentElement.dataset.ready = 'true';
}

/** Steps the game each frame while it can be seen. */
function run(game: Game & { tick(dt: number): void }): void {
  let last = performance.now(), failures = 0, pending = 0;
  const frame = (now: number) => {
    pending = requestAnimationFrame(frame);
    const dt = (now - last) / 1000; last = now;
    try { game.tick(dt); failures = 0; }
    catch (e) {
      if (!failures++) console.error(e);
      // One bad frame can pass. A solid run of them means nothing is moving any more.
      if (failures > 90) { cancelAnimationFrame(pending); void saveService?.flush().then(() => showRescue(e)); }
    }
  };
  const go = () => { cancelAnimationFrame(pending); last = performance.now(); pending = requestAnimationFrame(frame); };
  document.addEventListener('visibilitychange', () => {
    game.bus.emit('app.hidden', { hidden: document.hidden });
    if (document.hidden) cancelAnimationFrame(pending); else go();
  });
  // Android may take the graphics back while the app is away. Starting again from the save is quick and leaves nothing half drawn.
  document.addEventListener('webglcontextlost', (e) => {
    if (!(e.target as Element).closest('#view')) return;
    cancelAnimationFrame(pending);
    void saveService?.flush().then(() => {
      const recent = Number(sessionStorage.getItem('floatstreet.lost') ?? 0);
      sessionStorage.setItem('floatstreet.lost', String(Date.now()));
      if (Date.now() - recent < 20_000) void showRescue(new PlainError('This device keeps running out of room to draw. Close some other apps, then try again.'));
      else location.reload();
    });
  }, true);
  go();
}
