import type { System } from '@/core/game';
import type { GameState } from '@/core/types';
import { newId } from '@/core/util';
import { newGame } from '@/app/newGame';
import { platform } from '@/app/platform';
import { migrate, settle } from './migrate';
import { createSaveService, type Autosave } from './service';
import { Slots } from './slots';
import { deviceNote, deviceVault } from './vault';

const readState = (raw: unknown): GameState => settle(migrate(raw), newGame());
let slots: Slots | null = null;
const deviceSlots = async (): Promise<Slots> => slots ??= new Slots(await deviceVault(), deviceNote);

export interface Loaded { state: GameState; slot: string; /** The newest copy was damaged, so this is the one before it. */ recovered: boolean }
/** What the save system should follow. `main` sets it before the systems start. */
let playing: { slot: string; clean: boolean; scenery?: boolean } | null = null;

/**
 * The game to open: the newest save that works, or null for a new player.
 * `earlier` goes back to a restore point and keeps the save it steps around, by carrying on in a new slot.
 */
export async function loadLatest(opts: { slot?: string; earlier?: boolean } = {}): Promise<Loaded | null> {
  const got = await (await deviceSlots()).read(readState, opts);
  if (!got) return null;
  const slot = opts.earlier ? newId('slot') : got.header.slot;
  // A slot opened by name is saved at once, which makes it the newest and so the one to open next time.
  playing = { slot, clean: !opts.slot && !opts.earlier && !got.recovered && got.copy !== 'note' };
  return { state: got.value, slot, recovered: got.recovered };
}
/** Say that a new game is about to start, and where to keep it. */
export const beginSlot = (slot: string = newId('slot')): void => { playing = { slot, clean: false, scenery: true }; };

export let saveService: Autosave | null = null;
export const saveSystem: System = {
  id: 'save',
  async init(game) {
    const own = await deviceSlots();
    // Learns the newest write number, so ours count on from it.
    await own.list().catch(() => []);
    const at = playing ?? { slot: newId('slot'), clean: false };
    const service = saveService = createSaveService(game, { slots: own, slot: at.slot, clean: at.clean, scenery: 'scenery' in at && at.scenery, platform, read: readState });
    game.services.provide('save', service);
    if (typeof document === 'undefined') return;
    // Ask once there is something worth keeping, so the browser does not clear it when space runs low.
    const off = game.bus.on('save.done', () => { off(); void navigator.storage?.persist?.().catch(() => false); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) service.closing(); });
    addEventListener('pagehide', () => service.closing());
  },
  dispose() { saveService?.dispose(); saveService = null; },
};
