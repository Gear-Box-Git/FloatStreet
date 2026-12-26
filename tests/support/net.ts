/** Several whole games in one process, joined by pretend lines that can be slow or cut. */
import '@/content';
import { createGame } from '@/app/createGame';
import { newGame } from '@/app/newGame';
import { defineCommand, reject } from '@/core/store';
import type { Game } from '@/core/game';
import type { GameState, Id } from '@/core/types';
import { items } from '@/data/defs';
import { createNetSystem } from '@/net';
import type { FriendsService } from '@/net/contracts';
import type { Friends } from '@/net/friends';
import type { Link } from '@/net/link';

/** Stand-ins until the building area's commands reach main. */
defineCommand('item.look', { undo: true }, (s, a) => { const it = s.houses[a.house]?.items[a.item]; if (!it) return reject('That is not here any more.'); it.look = a.look; });
defineCommand('item.add', { undo: true }, (s, a) => {
  const h = s.houses[a.house], price = s.facts[`lend.${a.house}`] ? 0 : items.get(a.item.def).price;
  if (s.shells < price) return reject('You need a few more shells.');
  s.shells -= price; h.items[a.item.id] = a.item;
});
defineCommand('exterior.set', { undo: true }, (s, a) => void Object.assign(s.houses[a.house].exterior, a.patch));

export class World {
  now = 0;
  /** Seconds each frame takes to arrive. */
  lag = 0.03;
  private post: { at: number; run: () => void }[] = [];
  readonly players: Player[] = [];
  clock = () => this.now * 1000;
  later(run: () => void): void { this.post.push({ at: this.now + this.lag, run }); }
  line(): [Pretend, Pretend] { const a = new Pretend(this), b = new Pretend(this); a.other = b; b.other = a; return [a, b]; }
  async player(name: string, state: GameState = newGame()): Promise<Player> {
    const s = structuredClone(state); s.player.name = name;
    const game = await createGame(s, [createNetSystem(this.clock)]), p = new Player(this, name, game);
    for (const r of Object.values(s.residents)) game.actors.set(r.id, { id: r.id, house: r.spot.house, x: r.spot.x, y: r.spot.y, z: r.spot.z, heading: r.spot.heading, anim: 'idle', using: null, doing: '', speed: 0, held: null });
    this.players.push(p);
    return p;
  }
  /** Let time pass for everyone who is awake. */
  async run(seconds: number, dt = 0.05): Promise<void> {
    for (let t = 0; t < seconds - 1e-9; t += dt) {
      this.now += dt;
      for (let due; (due = this.post.findIndex((q) => q.at <= this.now)) >= 0;) this.post.splice(due, 1)[0].run();
      for (const p of this.players) if (p.awake) p.game.tick(dt);
      await Promise.resolve();
    }
  }
  async party(...names: string[]): Promise<Player[]> {
    const all: Player[] = [];
    for (const n of names) all.push(await this.player(n));
    all[0].friends.host();
    for (const p of all.slice(1)) await p.joinTo(all[0]);
    await this.run(1);
    return all;
  }
}
export class Pretend implements Link {
  onFrame: ((f: string) => void) | null = null; onClose: (() => void) | null = null;
  other!: Pretend; open = true; backlog = 0; sent = 0;
  constructor(private w: World) {}
  send(f: string): void { if (!this.open) return; this.sent += f.length; this.w.later(() => { if (this.other.open) this.other.onFrame?.(f); }); }
  close(): void { if (!this.open) return; this.open = false; this.w.later(() => this.other.drop()); this.onClose?.(); }
  drop(): void { if (!this.open) return; this.open = false; this.onClose?.(); }
}
export class Player {
  awake = true; line: Pretend | null = null; toasts: string[] = []; events: { type: string; e: unknown }[] = [];
  constructor(private w: World, readonly name: string, readonly game: Game & { tick(dt: number): void; dispose(): void }) {
    game.bus.on('toast', (e) => this.toasts.push(e.text));
    for (const t of ['friends.knock', 'friends.ask', 'friends.arrived', 'friends.left', 'friends.recipe', 'lantern.goal', 'resident.says'] as const) game.bus.on(t, (e) => this.events.push({ type: t, e }));
  }
  get s() { return this.game.store.state; }
  get friends() { return this.game.services.get('friends') as FriendsService & Friends; }
  get lantern() { return this.game.services.get('lantern'); }
  get id(): Id { return this.friends.jetty!.me; }
  /** How somebody else's save names one of our houses or people. */
  full(id: Id): Id { return `${this.id}~${id}`; }
  async joinTo(host: Player, invited = true): Promise<void> {
    const [a, b] = this.w.line();
    this.line = a;
    host.friends.receive(b, invited);
    let done = false, failed: unknown;
    this.friends.dial(a).then(() => { done = true; }, (e) => { done = true; failed = e; });
    for (let i = 0; i < 60 && !done; i++) await this.w.run(0.05);
    if (failed) throw failed;
  }
}
