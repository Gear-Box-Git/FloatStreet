import type { Game } from '@/core/game';
import type { GameState } from '@/core/types';
import { newId } from '@/core/util';
import type { SaveService } from './contracts';
import { decode, encode, fileName, MAX_FILE, SaveError } from './format';
import type { Slots } from './slots';

export interface Platform {
  /** Hands text to the player as a file. False if they backed out. */
  give(name: string, text: string, how: 'file' | 'share'): Promise<boolean>;
  pick(): Promise<Blob | null>;
  /** Starts the page again, in a slot or in a new game. */
  restart(go: { slot: string } | { fresh: true }): void;
}
export interface SaveOptions {
  slots: Slots; slot: string; platform: Platform;
  /** Raw document to playable state. */
  read(raw: unknown): GameState;
  /** Already on disk as it stands, so there is nothing to write yet. */
  clean: boolean;
  /** Only scenery behind the title screen. Kept once somebody plays it, or a newcomer would be offered a game they never began. */
  scenery?: boolean;
  now?: () => number;
}

/** After a command: soon, but once per burst. */
const SETTLE = 1200, LONGEST = 8000;
/** The sim writes all the time. That alone is worth a save now and then. */
const IDLE = 30_000;

export interface Autosave extends SaveService { flush(): Promise<void>; closing(): void; dispose(): void }

export function createSaveService(game: Game, opts: SaveOptions): Autosave {
  const { slots, platform } = opts, now = opts.now ?? Date.now;
  // A slow device can be ready to save before the title screen is even up, so loading counts too.
  const idle = () => scenery && (!loaded || game.mode.id === 'title');
  let loaded = false, scenery = !!opts.scenery, active = opts.slot, latest = game.store.state, dirty = false, since = 0, warned = false, stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined, writing: Promise<void> = Promise.resolve(), unfinished = 0;
  /** Which slot a state we handed out belongs to, so `store.replace(await load(id))` just works. */
  const origin = new WeakMap<object, string>();

  /** Something changed. Commands push the save back a little so a burst makes one; the sim's own writing just waits its turn. */
  const touch = (why: 'command' | 'sim') => {
    if (stopped) return;
    if (!dirty) { dirty = true; since = now(); } else if (why === 'sim' && timer) return;
    clearTimeout(timer);
    const at = why === 'sim' ? since + IDLE : Math.min(now() + SETTLE, since + LONGEST);
    timer = setTimeout(() => void flush(), Math.max(0, at - now()));
  };
  const settled = () => { clearTimeout(timer); timer = undefined; dirty = false; };

  async function put(slot: string, state: Readonly<GameState>): Promise<void> {
    const mine = slot === active;
    if (mine) unfinished++;
    try {
      const h = await slots.write(slot, state);
      warned = false; game.bus.emit('save.done', { slot, day: h.day });
    } catch (e) {
      const reason = e instanceof SaveError ? e.message : 'This device wouldn’t let the game save.';
      game.bus.emit('save.failed', { reason });
      // Say it once, not every few seconds.
      if (!warned) { warned = true; game.bus.emit('toast', { text: reason }); }
      throw e;
    } finally { if (mine) unfinished--; }
  }
  /** Writes the state if it changed. Never throws; it tries again later instead. */
  function flush(): Promise<void> {
    if (!dirty || stopped) return writing;
    if (idle()) { timer = undefined; return writing; }
    settled();
    const slot = active;
    return writing = put(slot, latest).catch(() => { if (slot === active) touch('sim'); });
  }

  const offLoaded = game.bus.on('game.loaded', () => { loaded = true; });
  const off = game.store.subscribe((s, change) => {
    if (s === latest) return;
    if (change.type === 'replace') {
      // The old game goes to its own slot first, then autosave follows the new one.
      void flush();
      scenery = false;
      const from = origin.get(s);
      active = from ?? newId('slot'); latest = s; settled();
      if (!from) touch('command');
      return;
    }
    latest = s;
    touch(change.type === 'sim.write' ? 'sim' : 'command');
  });
  if (!opts.clean) touch('command');

  const service: Autosave = {
    get active() { return active; },
    get lasting() { return slots.vault.lasting; },
    async list() { return (await slots.list()).map(({ slot, name, day, savedAt }) => ({ id: slot, name, day, savedAt })); },
    async load(id) {
      if (id === active) await flush();
      const got = await slots.read(opts.read, { slot: id });
      if (!got) return null;
      origin.set(got.value, id);
      return got.value;
    },
    async save(id) {
      game.bus.emit('save.before', {});
      if (id && id !== active) return put(id, latest);
      settled();
      try { await put(active, latest); } catch (e) { touch('sim'); throw e; }
    },
    async remove(id) {
      if (id === active) throw new SaveError('storage', 'You’re playing that one. Open another house first.');
      await slots.remove(id);
    },
    async exportFile() {
      game.bus.emit('save.before', {});
      return new Blob([encode(latest, { seq: 0, slot: active, savedAt: now() }).text], { type: 'application/octet-stream' });
    },
    async importFile(f) {
      if (f.size > MAX_FILE) throw new SaveError('not-a-save', 'That isn’t a Float Street save.');
      const value = opts.read(decode(await f.text()).raw), id = newId('slot');
      await slots.write(id, value);
      origin.set(value, id);
      return value;
    },
    async open(id) {
      if (!(await slots.read(opts.read, { slot: id }))) throw new SaveError('storage', 'That house isn’t on this device.');
      game.bus.emit('save.before', {}); await flush(); stopped = true;
      platform.restart({ slot: id });
    },
    async startNew() { game.bus.emit('save.before', {}); await flush(); stopped = true; platform.restart({ fresh: true }); },
    async keepCopy(how = 'file') {
      game.bus.emit('save.before', {});
      const { header, text } = encode(latest, { seq: 0, slot: active, savedAt: now() });
      return platform.give(fileName(header), text, how);
    },
    async pickFile() { const f = await platform.pick(); return f ? service.importFile(f) : null; },
    flush,
    closing() {
      if (stopped) return;
      game.bus.emit('save.before', {});
      // A write that has begun may never end once the page has gone, so it does not count as saved yet.
      if ((!dirty && !unfinished) || idle()) return;
      slots.jot(active, latest);
      void flush();
    },
    dispose() { off(); offLoaded(); clearTimeout(timer); stopped = true; },
  };
  return service;
}
