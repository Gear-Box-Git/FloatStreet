import type { Game } from '@/core/game';
import type { Id, Look } from '@/core/types';
import { clamp } from '@/core/util';
import { cloneLook, prints } from '@/data/defs';
import type { Lantern, Night } from '@/net/contracts';
import { isForeign } from '@/net/doc';
import { surprise as shuffle } from '@/ui/lib/customise';
import { isLocked } from '@/ui/lib/words';
import './commands';
import { junoAshore } from '@/sim/street';
import { lanternShapes, type Act, type Draft, type EveningService, type Gift, type Invite, type Label, type Phase, type S } from './contracts';
import { DUSK, freshLook, HANDS, isOurEvening, LATE, launchFor, neighbourLantern, NEIGHBOURS, readGlow, readWishes, SATURDAY, stageFor, type Stage } from './rules';

/** How long the harbour's moment lasts, and when each part of it begins. */
export const MOMENT = { hush: 0, brighten: 2.6, rise: 5.2, bell: 13, lamps: 17, end: 23 };
const PACE = 1.25, KNEEL = 1.35, FOLLOW = 5.2;
/** Give someone holding a lantern a while to float it before the moment begins without them. */
const WAIT = 20, HELD = 'lantern';
interface Home { house: Id | null; x: number; y: number; z: number; heading: number }

/** Lantern Night from the first invitation to the walk home. Needs no screen; the drawing follows along. */
export class Evening implements EveningService {
  phase: Phase = 'away'; act: Act | null = null; moment = 0; paused = false;
  draft: Draft | null = null; gift: Gift | null = null; asked: Label | null = null;
  /** The night whose goal has been celebrated here. */
  private litFor = ''; private night: Night | null = null; private waited = 0; private wanting = 0; private left0 = '';
  private homes = new Map<Id, Home>(); private listeners = new Set<() => void>(); private offs: (() => void)[] = [];
  private seen = '';
  stage: Stage;

  constructor(private game: Game) {
    this.stage = stageFor(game.store.state);
    this.offs.push(
      game.bus.on('lantern.opened', () => { if (this.wanting) { this.wanting = 0; this.enter(); } this.changed(); }),
      game.bus.on('mode.changed', ({ to }) => this.moded(to)),
      game.services.find('lantern')?.onChange(() => this.heard()) ?? (() => {}),
    );
  }
  dispose(): void { this.offs.forEach((f) => f()); }
  private get net() { return this.game.services.find('lantern'); }
  private get s(): S { return this.game.store.state; }
  onChange(fn: () => void): () => void { this.listeners.add(fn); return () => void this.listeners.delete(fn); }
  private changed(): void { for (const f of [...this.listeners]) f(); }
  private go_(phase: Phase): void { if (phase === this.phase) return; this.phase = phase; this.asked = null; this.game.bus.emit('evening.phase', { phase }); this.changed(); }
  get lit(): boolean { const n = this.net?.night(); return !!n && this.litFor === n.id; }

  /* ---------- Coming and going ---------- */
  invite(): Invite | null {
    const net = this.net, n = net?.night(), m = this.game.mode.id;
    if (!net || this.phase !== 'away' || m === 'talk' || m === 'title') return null;
    if (n) {
      const ours = net.mine().length > 0 || this.left0 === n.id;
      const host = this.game.services.find('friends')?.friends().find((f) => f.host && !f.me);
      if (!ours && host) return { kind: 'opened', key: `opened ${n.id}`, title: 'Lantern Night', text: `${host.name} is on the quay with a lantern. There is room for you.`, go: 'Go down' };
      return { kind: 'on', key: `on ${n.id}`, title: 'Lantern Night', text: 'The lanterns are still out on the water.', go: 'Go back' };
    }
    if (!net.due()) return null;
    return { kind: 'gathering', key: `week ${Math.floor(this.s.clock.day / 7)}`, title: 'Lantern Night', text: 'The street is gathering on the quay.', go: 'Go down' };
  }
  go(): void {
    const net = this.net;
    if (!net || this.phase !== 'away' || this.wanting) return;
    const r = net.open();
    if (!r.ok) { this.game.bus.emit('toast', { text: r.reason, icon: 'lantern' }); return; }
    // A guest asks the host, whose answer takes a moment to cross the water.
    if (net.night()) this.enter(); else this.wanting = 8;
  }
  private family(): Id[] { const { residents, player } = this.s; return Object.values(residents).filter((r) => r.home === player.house && !isForeign(r.id)).map((r) => r.id).sort((a, b) => (a === player.active ? -1 : b === player.active ? 1 : 0)); }
  makers(): Id[] { return this.family(); }
  /** Neighbours on the quay tonight, whether they live on the street or came along for it. */
  neighbours(): Id[] { const mine = new Set(this.family()); return [...NEIGHBOURS, ...(junoAshore(this.s) ? ['juno'] : [])].filter((id) => this.s.residents[id] && !mine.has(id)); }
  private enter(): void {
    const { game } = this;
    this.night = this.net!.night(); this.stage = stageFor(this.s); this.waited = 0; this.paused = false;
    if (NEIGHBOURS.some((id) => !this.s.residents[id])) game.store.dispatch('lantern.gather', {});
    this.homes.clear();
    for (const id of this.family()) { const a = game.actors.get(id); if (a) this.homes.set(id, { house: a.house, x: a.x, y: a.y, z: a.z, heading: a.heading }); }
    this.go_('quay');
    if (game.mode.id !== 'lantern') game.setMode('lantern');
  }
  endsForOthers(): boolean {
    const f = this.game.services.find('friends');
    if (!f || f.state !== 'moored' || !f.friends().some((q) => q.me && q.host)) return false;
    return [...this.game.actors.values()].some((a) => isForeign(a.id) && this.onQuay(a));
  }
  private onQuay(a: { house: Id | null; x: number; z: number }): boolean { return a.house === null && a.z < this.stage.landing.tip + 1 && a.z > this.stage.back - 1 && Math.abs(a.x - this.stage.x) < 16; }

  leave(): void {
    if (this.phase === 'away') return;
    const { game } = this, sim = game.services.find('sim'), n = this.net?.night() ?? this.night;
    // Whatever is still in our hands goes on the water with the others.
    this.act = null;
    for (const id of this.inHand()) this.net?.float(id);
    this.credit();
    this.act = null; this.moment = 0; this.paused = false; this.left0 = n?.id ?? '';
    const joined = !!n && this.s.facts['lantern.joined'] === n.id;
    for (const id of this.family()) {
      const at = this.homes.get(id), house = this.s.houses[at?.house ?? ''] ? at!.house : this.s.player.house, h = this.s.houses[house!];
      if (!h) continue;
      const to = at && at.house === house ? { x: at.x, y: at.y, z: at.z } : { x: h.raft.w / 2, y: 0, z: h.raft.d - 0.6 }, a = game.actors.get(id);
      if (sim) sim.place(id, house, to, at?.heading ?? 0); else if (a) Object.assign(a, { house, ...to, speed: 0, anim: 'idle' });
    }
    if (sim) for (const [id, a] of game.actors) if (a.held === HELD) sim.hold(id, null);
    // The evening took as long as it takes. Only our own Saturday moves on, never a friend's or a Tuesday.
    if (joined && isOurEvening(this.s)) game.store.dispatch('lantern.home', { minute: LATE });
    this.go_('away');
    if (game.mode.id === 'lantern') game.setMode('live');
  }
  private moded(to: string): void {
    if (this.phase === 'away') return;
    if (to === 'lantern') { this.paused = false; this.changed(); return; }
    // Somebody wants a word. Everything waits until they have had it.
    if (to === 'talk') { this.paused = true; this.changed(); return; }
    if (this.paused && to === 'live') return;
    this.leave();
  }
  /** The night changed under us: a new lantern, a friend's night, or the end of it. */
  private heard(): void {
    const n = this.net!.night();
    if (this.phase !== 'away') {
      if (!n) {
        const host = this.game.services.find('friends')?.friends().find((f) => f.host && !f.me);
        this.game.bus.emit('toast', { text: host ? `${host.name} has turned the lamps down. Home, everyone.` : 'The lamps are going out. Home, everyone.', icon: 'lantern' });
        this.leave(); return;
      }
      if (this.night && this.night.id !== n.id) { this.waited = 0; if (this.phase === 'goal') this.go_('quay'); this.moment = 0; }
    }
    this.night = n;
    this.changed();
  }

  /* ---------- Making ---------- */
  make(): void {
    if (this.phase !== 'quay' || this.act) return;
    if (!this.left()) { this.game.bus.emit('toast', { text: 'That was the last of your paper.', icon: 'lantern' }); return; }
    const maker = this.draft && this.family().includes(this.draft.maker) ? this.draft.maker : this.family()[0];
    if (!maker) return;
    this.draft ??= this.fresh(maker, this.net!.mine().length);
    this.go_('making');
  }
  private fresh(maker: Id, nth: number): Draft {
    const open = lanternShapes.all().filter((d) => !isLocked(this.s, 'lantern', d)), def = open[nth % open.length];
    return { maker, style: def.id, look: freshLook(this.s.residents[maker], def.id), wish: '' };
  }
  change(p: Partial<Draft>): void {
    const d = this.draft;
    if (!d) return;
    const next = { ...d, ...p };
    // A new maker brings their own colours; a new shape keeps what was chosen.
    if (p.maker && p.maker !== d.maker && !p.look) next.look = { ...cloneLook(d.look), ...pickColours(freshLook(this.s.residents[p.maker], d.style)) };
    this.draft = next; this.changed();
  }
  surprise(random: () => number = Math.random): void {
    const d = this.draft;
    if (!d) return;
    const open = lanternShapes.all().filter((q) => !isLocked(this.s, 'lantern', q)), others = open.filter((q) => q.id !== d.style), def = others[Math.floor(random() * others.length)] ?? open[0];
    const look = shuffle(def, d.look, prints.all().filter((q) => !isLocked(this.s, 'print', q)).map((q) => q.id), random);
    if (random() < 0.6) look.shape.twist = 0;
    this.draft = { ...d, style: def.id, look }; this.changed();
  }
  putDown(): void { if (this.phase === 'making') this.go_('quay'); }
  finish(): { ok: true; id: Id } | { ok: false; reason: string } {
    const d = this.draft, who = d && this.s.residents[d.maker];
    if (!d || !who || this.phase !== 'making') return { ok: false, reason: 'There is nothing on the table.' };
    const r = this.net!.make({ style: d.style, look: cloneLook(d.look), maker: who.name });
    if (!r.ok) return r;
    this.hands.set(r.id, d.maker);
    if (d.wish.trim()) this.game.store.dispatch('lantern.wish', { lantern: r.id, wish: d.wish });
    this.draft = null; this.go_('quay');
    return r;
  }
  /** Who is holding which. */
  readonly hands = new Map<Id, Id>();
  inHand(): Id[] { return this.net?.mine().filter((l) => l.floated === null).map((l) => l.id) ?? []; }
  left(): number { return Math.max(0, 6 - (this.net?.mine().length ?? 0)); }

  /* ---------- Floating ---------- */
  float(): boolean {
    const id = this.inHand()[0], n = this.net?.night(), l = n?.lanterns[id];
    if (!id || !l || this.phase !== 'quay' || this.act) return false;
    const maker = this.hands.get(id) ?? this.family()[0], a = this.game.actors.get(maker), st = this.stage, to = launchFor(st, l.lane);
    to.x = this.roomFor(to.x, maker);
    const from = a && this.onQuay(a) ? { x: a.x, z: a.z } : { x: st.x - 2, z: st.front - 1.6 };
    const path = [from, ...(from.z < st.front - 0.4 ? [{ x: to.x * 0.8 + st.x * 0.2, z: st.front - 0.5 }] : []), { x: to.x, z: st.landing.tip - 0.34 }];
    const edge = clamp(lengthOf(path) / PACE, 1.2, 9);
    this.act = { maker, lantern: id, t: 0, path, edge, touch: edge + KNEEL, end: edge + KNEEL + FOLLOW };
    this.go_('floating');
    return true;
  }
  /** A neighbour may be down there with theirs. Kneel beside them, not in them. */
  private roomFor(x: number, maker: Id): number {
    const n = this.net!.night()!, st = this.stage, t = this.net!.elapsed(), side = st.landing.w / 2 - 0.5;
    for (const [k, h] of HANDS.entries()) for (const [j, at] of h.at.entries()) {
      if (h.who === maker || at < t - 7 || at > t + 14) continue;
      const other = launchFor(st, neighbourLantern(n, j * HANDS.length + k).lane).x;
      if (Math.abs(other - x) < 1.15) x = other + (other > st.x ? -1.25 : 1.25);
    }
    return clamp(x, st.x - side, st.x + side);
  }
  skip(): void {
    const a = this.act;
    if (a) { a.t = a.t < a.edge ? a.edge : a.t < a.touch ? a.touch : a.end; }
    else if (this.phase === 'goal' && this.moment < MOMENT.lamps) this.moment = MOMENT.lamps;
    this.changed();
  }
  /** Everything the evening gives, written down the moment a lantern of ours is on the water, so closing the app loses nothing. */
  private credit(): void {
    const net = this.net, n = net?.night(), store = this.game.store;
    if (!net || !n) return;
    const ours = net.mine().filter((l) => l.floated !== null);
    if (!ours.length) return;
    store.dispatch('net.lanterns', { night: n.id, day: this.s.clock.day, made: ours.map((l) => l.id) });
    const first = ours[0], r = store.dispatch('lantern.joined', { night: n.id, mine: this.family(), street: this.neighbours(), style: first.style, look: first.look });
    if (r.ok && r.value) { this.gift = r.value as Gift; this.game.bus.emit('evening.gift', this.gift); }
    this.keepGlow(n);
  }
  private keepGlow(n: Night): void {
    this.game.store.dispatch('lantern.glow', { glow: { night: n.id, day: this.s.clock.day, neighbours: n.neighbours, lit: this.litFor === n.id, ours: Object.values(n.lanterns).filter((l) => l.floated !== null).slice(0, 24).map((l) => ({ id: l.id, maker: l.maker, style: l.style, look: cloneLook(l.look), lane: l.lane })) } });
  }

  /* ---------- Looking ---------- */
  visiting(): Id[] {
    const friends = [...this.game.actors.values()].filter((a) => isForeign(a.id) && this.onQuay(a) && this.s.residents[a.id]).map((a) => a.id);
    if (friends.length) return friends.sort();
    const moored = Object.keys(this.s.residents).filter(isForeign);
    // Neighbours with no house on this stretch have come furthest, so they go first.
    return moored.length ? moored.sort() : this.neighbours().sort((a, b) => Number(!!this.s.houses[this.s.residents[a].home]) - Number(!!this.s.houses[this.s.residents[b].home]));
  }
  /** One of tonight's lanterns, whoever made it. */
  find(id: Id): Lantern | null {
    const n = this.net?.night(), g = readGlow(this.s), night = n ?? (g && { id: g.night, neighbours: g.neighbours });
    if (n?.lanterns[id]) return n.lanterns[id];
    const k = night && id.startsWith(`${night.id}.n`) ? Number(id.slice(night.id.length + 2)) : NaN;
    if (night && Number.isInteger(k)) return neighbourLantern(night, k);
    const o = g?.ours.find((l) => l.id === id);
    return o ? { ...o, by: 'me', floated: 0 } : null;
  }
  label(id: Id): Label | null {
    const l = this.find(id);
    if (!l) return null;
    const def = lanternShapes.find(l.style), wish = readWishes(this.s)[id];
    return { id, title: def?.name ?? 'Lantern', text: `Made by ${l.maker}.`, ...(wish ? { wish } : {}) };
  }
  ask(id: Id | null): void { this.asked = id ? this.label(id) : null; this.changed(); }
  tookGift(): void { this.gift = null; this.changed(); }

  /* ---------- Time ---------- */
  update(dt: number): void {
    const { game } = this, net = this.net;
    if (!net) return;
    if (this.wanting && (this.wanting -= dt) <= 0) { this.wanting = 0; game.bus.emit('toast', { text: 'No answer from the quay just now. Try again in a moment.', icon: 'lantern' }); }
    if (this.phase === 'away') { this.tidy(); this.notice(); return; }
    if (this.paused) { if (game.mode.id === 'live' && !game.services.find('quests')?.talk()) { this.paused = false; game.setMode('lantern'); } return; }
    const a = this.act;
    if (a) {
      a.t += dt;
      if (a.t >= a.touch && !a.down) { a.down = true; if (net.float(a.lantern)) { this.credit(); game.services.find('audio')?.play('lantern', { volume: 0.9 }); } this.changed(); }
      if (a.t >= a.end) { this.act = null; this.hands.delete(a.lantern); this.go_('quay'); }
    }
    const { made, goal } = net.tally(), n = net.night();
    if (this.phase === 'quay' && n && made >= goal && this.litFor !== n.id) {
      this.waited += dt;
      if (this.waited > 1.2 && (!this.inHand().length || this.waited > WAIT)) { this.moment = 0; this.go_('goal'); }
    }
    if (this.phase === 'goal') {
      this.moment += dt;
      if (this.moment >= MOMENT.end) { this.litFor = n?.id ?? ''; if (n && this.s.facts['lantern.joined'] === n.id) this.keepGlow(n); this.moment = 0; this.go_('quay'); }
    }
    this.notice();
  }
  /** The count moves by itself as neighbours finish theirs. */
  private notice(): void { const key = `${this.phase} ${this.net?.tally().made} ${this.invite()?.key ?? ''}`; if (key !== this.seen) { this.seen = key; this.changed(); } }
  /** Once it is late and everybody has gone, the night is over. */
  private tidy(): void {
    const net = this.net!, n = net.night(), { day, minute } = this.s.clock;
    if (!n || this.game.mode.id === 'talk') return;
    // A guest's night belongs to the host. They end it.
    if (this.game.services.find('friends')?.friends().some((f) => f.host && !f.me)) return;
    const late = !(day % 7 === SATURDAY && minute >= DUSK) || minute >= 23 * 60 + 50;
    if (late && ![...this.game.actors.values()].some((a) => isForeign(a.id) && this.onQuay(a))) net.close();
  }
}
const pickColours = (l: Look): Pick<Look, 'c' | 'print'> => ({ c: l.c, print: l.print });
export const lengthOf = (p: { x: number; z: number }[]): number => p.slice(1).reduce((n, q, i) => n + Math.hypot(q.x - p[i].x, q.z - p[i].z), 0);
/** A point some way along a path, and which way it faces there. */
export function along(p: { x: number; z: number }[], d: number, out: { x: number; z: number; heading: number }): void {
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], l = Math.hypot(b.x - a.x, b.z - a.z);
    if (d <= l || i === p.length - 1) { const k = l ? Math.min(1, d / l) : 1; out.x = a.x + (b.x - a.x) * k; out.z = a.z + (b.z - a.z) * k; if (l) out.heading = Math.atan2(b.x - a.x, b.z - a.z); return; }
    d -= l;
  }
}
export { HELD };
