import type { Game } from '@/core/game';
import type { Id } from '@/core/types';
import { BERTHS } from '@/world/berths';
import { TowShow } from '@/world/tug';
import type { LifePart } from '..';
import type { Mooring } from '../contracts';
import './commands';
import type { Moorings, Towing } from './contracts';
import { closenessAt, describe, fillEdges, isFriendly, moorings, moorProblem, walkBetween } from './plan';
import './place';
import { Tow } from './tow';

export class MooringOffice implements Moorings {
  private listeners = new Set<() => void>(); private now: Tow | null = null; private show: TowShow | null = null; private off: (() => void)[] = [];
  private kept: { houses: unknown; unlocks: unknown; list: Mooring[] } | null = null;

  constructor(private game: Game) {
    const { store, bus } = game, world = game.services.find('world'), art = game.services.find('art');
    if (world && art) this.show = new TowShow(world, art);
    let was = { houses: store.state.houses, unlocks: store.state.unlocks };
    this.off.push(
      store.subscribe((s, ch) => {
        if (ch.type === 'replace') this.now?.drop();
        if (s.houses !== was.houses || s.unlocks !== was.unlocks) { was = { houses: s.houses, unlocks: s.unlocks }; this.tell(); }
      }),
      // Undo steps from before a tow were made for the old gangway, so they end with it.
      bus.on('command', ({ type }) => { if (type === 'house.moor') store.clearHistory(); }),
      // The app may never come back from this, so finish the trip now.
      bus.on('save.before', () => this.now?.finish()),
      bus.on('mode.changed', ({ to }) => { if (to !== 'harbour' && to !== 'live') this.now?.finish(); }),
    );
  }
  dispose(): void { this.now?.drop(); this.off.forEach((f) => f()); this.show?.dispose(); }
  update(dt: number): void {
    const tow = this.now;
    if (tow) { try { tow.update(dt); } catch (e) { console.error('the tow went wrong', e); tow.finish(); } } else this.show?.rest(this.game.store.state.houses);
  }
  private tell(): void { for (const fn of [...this.listeners]) fn(); }

  all(): Mooring[] {
    const { houses, unlocks } = this.game.store.state;
    if (this.kept?.houses !== houses || this.kept.unlocks !== unlocks) this.kept = { houses, unlocks, list: moorings(this.game.store.state) };
    return this.kept.list;
  }
  at(berth: Id): Mooring | undefined { return this.all().find((m) => m.id === berth) ?? (BERTHS[berth] && !isFriendly(berth) ? describe(this.game.store.state, BERTHS[berth]) : undefined); }
  closeness(a: Id, b: Id): number {
    const { houses } = this.game.store.state, p = houses[a], q = houses[b];
    return !p || !q ? 0 : a === b ? 1 : closenessAt(walkBetween(p.berth, q.berth));
  }
  problem(berth: Id): string | null { return this.now ? 'One tow at a time.' : moorProblem(this.game.store.state, this.game.store.state.player.house, berth); }

  tow(berth: Id): Promise<boolean> {
    const { store, bus } = this.game, house = store.state.player.house;
    if (this.problem(berth)) return Promise.resolve(false);
    // Nobody to watch, or somebody who would rather not: it is simply done.
    if (!this.game.services.find('world') || store.state.settings.reduceMotion) {
      const from = store.state.houses[house].berth;
      bus.emit('tow.start', { house, from, to: berth });
      const ok = store.dispatch('house.moor', { house, berth }).ok;
      if (ok) bus.emit('tow.end', { house, to: berth });
      return Promise.resolve(ok);
    }
    if (this.game.mode.id !== 'harbour') this.game.setMode('harbour');
    this.now = new Tow(this.game, this.show, house, berth, () => { this.now = null; this.tell(); });
    this.tell();
    return this.now.promise;
  }
  towing(): Towing | null { return this.now?.state ?? null; }
  loose(house: Id): boolean {
    const t = this.towing(), at = this.game.store.state.houses[house]?.berth;
    return !!t && (house === t.house || at === t.to || at === t.from);
  }
  skip(): void { this.now?.finish(); }
  onChange(fn: () => void): () => void { this.listeners.add(fn); return () => void this.listeners.delete(fn); }
}

let office: MooringOffice | null = null;
export const part: LifePart = {
  id: 'moorings', order: 10,
  init(game) { fillEdges(); office = new MooringOffice(game); game.services.provide('moorings', office); },
  update(dt) { office?.update(dt); },
  dispose() { office?.dispose(); office = null; },
};
