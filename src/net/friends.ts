import type { Game } from '@/core/game';
import type { Change, CommandType } from '@/core/store';
import type { GameState, House, Id } from '@/core/types';
import { newId } from '@/core/util';
import * as check from './check';
import { ashore, HELP, moored } from './commands';
import type { Friend, FriendsService, JettyState, Offered } from './contracts';
import { applyOps, diff, type Op } from './diff';
import { fullId, inward, isForeign, outward, ownerOf, Publisher, usedPrints, type Doc } from './doc';
import { Jetty, type Member, type Msg } from './jetty';
import type { Link } from './link';
import { Poses } from './poses';
import { atAddress, Nearby, REFUSED } from './nearby';
import type { Radio } from './radio';
import { answerInvitation, canConnect, makeInvitation } from './rtc';
import { unpack } from './code';

const PUBLISH = 0.1;
/** Give up waiting for the owner's answer, and show their house as they last said it was. */
const PATIENCE = 8;

/** One thing a friend did here, under the number their own undo button knows it by. In parts, if we built in between. */
interface Step { id: number; parts: { before: House; after: House }[]; shells: number }
interface Pal {
  m: Member;
  /** Their house exactly as they last described it. */
  doc: Doc | null; rev: number; asked: number;
  met: boolean; doorOpen: boolean; weMayHelp: boolean; theyMayHelp: boolean;
  /** Things we did to their house that they have not answered yet, and when. */
  waiting: Map<number, number>;
  /** Our copy of their house was touched here and needs putting right. */
  dirty: boolean;
  /** When we last sent them our whole house. */
  told: number;
  /** Prints they have had from us while helping. */
  given: Set<Id>;
  done: Step[]; undone: Step[];
}

const letters = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join('');

/** Shares our house with friends and theirs with us. Each device alone changes its own house. */
export class Friends implements FriendsService {
  jetty: Jetty | null = null;
  private pals = new Map<Id, Pal>();
  private publisher = new Publisher();
  private poses: Poses;
  private sent: Doc | null = null; private rev = 0;
  private time = 0; private since = { publish: 0, look: 0 };
  private tally = 0;
  private door = true;
  private gifts: (Offered & { prints: Doc['prints'] })[] = [];
  private listeners = new Set<() => void>();
  private off: (() => void)[] = [];
  private leaving = new Set<Id>();
  private beat: ReturnType<typeof setInterval> | undefined;
  /** Lantern Night listens in here. */
  extra: { message(m: Msg & { from: Id }): void; greeting(): Record<string, unknown>; welcomed(x: Record<string, unknown>): void; state(s: JettyState): void; replaced(): void } | null = null;

  readonly nearby: Nearby;

  constructor(private game: Game, private clock: () => number = () => performance.now(), private radio: Radio | null = null) {
    this.nearby = new Nearby(game, this, radio, () => this.changed());
    this.poses = new Poses(game, () => this.door);
    this.tidy();
    game.store.guard = { before: (type, args) => this.mayNot(type, args), after: (next) => this.holds(next) };
    this.off.push(
      game.store.subscribe((_, ch) => this.noticed(ch)),
      game.bus.on('command', (c) => this.commanded(c.type, c.args, c.step)),
      game.bus.on('resident.says', (e) => { if (this.pals.size && !isForeign(e.resident) && this.mine(e.resident)) this.jetty?.post({ t: 'say', who: fullId(this.jetty.me, e.resident), text: e.text.slice(0, 200), ...(e.mood ? { mood: e.mood } : {}) }); }),
    );
  }
  dispose(): void { this.leave(); this.nearby.dispose(); this.game.store.guard = null; this.off.forEach((f) => f()); clearInterval(this.beat); }
  /** The app may have been closed while moored. Those houses are not here any more. */
  private tidy(): void { if (moored(this.game.store.state)) this.game.store.dispatch('net.unmoor', {}); }
  private mine(resident: Id): boolean { const s = this.game.store.state; return s.residents[resident]?.home === s.player.house; }
  private changed(): void { void this.nearby?.sync(); for (const f of [...this.listeners]) f(); }
  onChange(fn: () => void): () => void { this.listeners.add(fn); return () => void this.listeners.delete(fn); }

  /* ---------- Mooring ---------- */
  get state(): JettyState { return this.jetty?.state ?? 'alone'; }
  friends(): Friend[] {
    const j = this.jetty, s = this.game.store.state;
    if (!j) return [];
    return [...j.members.values()].sort((a, b) => Number(b.id === j.me) - Number(a.id === j.me) || a.seat - b.seat).map((m) => {
      const me = m.id === j.me, p = this.pals.get(m.id);
      return { id: m.id, name: m.name, seat: m.seat, me, host: m.id === j.hostId, state: m.away ? 'away' : 'here', house: me ? s.player.house : p?.met ? p.doc!.house.id : null, doorOpen: me ? this.door : p?.doorOpen ?? true, weMayHelp: !!p?.weMayHelp, theyMayHelp: !!p?.theyMayHelp };
    });
  }
  private begin(): Jetty {
    const { store } = this.game, had = store.state.facts['net.uid'], uid = typeof had === 'string' && /^[a-z0-9]{4,20}$/.test(had) ? had : letters(10);
    if (uid !== had) store.dispatch('net.note', { key: 'net.uid', value: uid });
    const pass = store.state.facts['net.pass'];
    const j = this.jetty = new Jetty({
      uid, name: store.state.player.name.trim().slice(0, 40) || 'A friend', catalogue: check.catalogueKey(), pass: typeof pass === 'string' ? pass : '', now: this.clock, random: () => letters(20),
      on: {
        state: (state, why) => this.moved(j, state, why),
        arrived: (m) => { this.pals.set(m.id, { m, doc: null, rev: 0, asked: -9, met: false, doorOpen: true, weMayHelp: false, theyMayHelp: false, waiting: new Map(), dirty: false, told: -9, given: new Set(), done: [], undone: [] }); this.introduce(m.id); },
        returned: (m) => { const p = this.pals.get(m.id); if (p) { p.m = m; p.given.clear(); if (p.waiting.size) { p.waiting.clear(); p.dirty = true; this.game.store.clearHistory(); } this.introduce(m.id); } },
        left: (m) => this.gone(m),
        changed: () => this.changed(),
        knock: (friend, name) => { this.game.bus.emit('friends.knock', { friend, name }); this.changed(); },
        message: (m) => this.heard(m),
        greeting: () => this.extra?.greeting() ?? {},
        welcomed: (x) => this.extra?.welcomed(x),
      },
    });
    this.beat ??= setInterval(() => { if (typeof document !== 'undefined' && document.hidden) this.jetty?.tick(); }, 1000);
    return j;
  }
  private moved(j: Jetty, state: JettyState, why?: string): void {
    if (this.jetty !== j) return;
    const { store, bus } = this.game;
    if (state === 'moored') {
      store.dispatch('net.moor', { seat: j.seat });
      if (!j.isHost && store.state.facts['net.pass'] !== j.returnPass) store.dispatch('net.note', { key: 'net.pass', value: j.returnPass });
      this.allAboard();
    }
    if (state === 'alone') {
      this.jetty = null; this.nearby.welcome(false);
      const helped = [...this.pals.values()].some((p) => p.weMayHelp || p.done.length || p.undone.length);
      this.bringBack(null);
      this.pals.clear(); this.gifts = []; this.leaving.clear(); this.sent = null; this.rev = 0; this.door = true;
      this.poses.forget(null); this.poses.repeat();
      store.dispatch('net.unmoor', {});
      if (store.state.facts['net.pass']) store.dispatch('net.note', { key: 'net.pass', value: '' });
      this.allAboard();
      if (helped) store.clearHistory();
      if (why) bus.emit('toast', { text: why });
    }
    this.extra?.state(state);
    bus.emit('friends.changed', { state });
    this.changed();
  }
  host(): void { if (this.jetty) throw new Error('You are already moored with friends.'); this.begin().host(); }
  async invite(opts: { far?: boolean } = {}) {
    if (!canConnect()) throw new Error('This device cannot moor with friends. Updating Android System WebView often helps.');
    // Somebody far away can be reached without it, so there is no need to ask.
    if (!(await this.nearby.allowed(!opts.far)) && !opts.far) throw new Error(REFUSED);
    if (!this.jetty) this.host();
    const j = this.jetty!;
    if (!j.isHost) throw new Error('Only the host can invite people to this jetty.');
    if (!j.open) throw new Error('This jetty is full. Four houses is the most it holds.');
    const inv = await makeInvitation(!!opts.far), code = atAddress(inv.code, await this.here());
    // However often they press the button, there is one line and it is taken once.
    let taken: Promise<void> | null = null;
    return { code, cancel: inv.cancel, accept: (reply: string) => (taken ??= inv.accept(reply).then((link) => { if (this.jetty === j) return this.receive(link, true)?.seated; link.close(); throw new Error('You have cast off since.'); }, (e) => { taken = null; throw e; })) };
  }
  async join(code: string, opts: { far?: boolean } = {}) {
    if (!canConnect()) throw new Error('This device cannot moor with friends. Updating Android System WebView often helps.');
    if (this.jetty && this.jetty.state !== 'lost') throw new Error('You are already moored with friends.');
    // An invitation from far away says so, by the internet address in it.
    const far = opts.far ?? unpack(code).at.some((q) => q.kind === 'srflx');
    if (!(await this.nearby.allowed(!far)) && !far) throw new Error(REFUSED);
    const a = await answerInvitation(code, far), reply = atAddress(a.reply, await this.here());
    let cancelled = false, dialled: Jetty | null = null;
    const moored = a.link.then((link) => { if (cancelled) { link.close(); throw new Error('Cancelled.'); } const done = this.dial(link); dialled = this.jetty; return done; });
    moored.catch(() => {});
    return { reply, moored, cancel: () => { cancelled = true; a.cancel(); if (dialled) dialled.abort(); } };
  }
  private here(): Promise<string | null> { return this.radio?.here().catch(() => null) ?? Promise.resolve(null); }
  /** A line to a host. Also the way back after one was cut. */
  dial(link: Link): Promise<void> {
    if (this.jetty && this.jetty.state !== 'lost') { link.close(); return Promise.reject(new Error('You are already moored with friends.')); }
    return (this.jetty ?? this.begin()).join(link);
  }
  /** A line from a guest. */
  receive(link: Link, invited: boolean): { key: string; seated: Promise<void> } | null { if (this.jetty?.isHost) return this.jetty.receive(link, invited); link.close(); return null; }
  letIn(friend: Id, yes: boolean): void { if (!yes) this.nearby.refused(friend); this.jetty?.answer(friend, yes); }
  knocks(): { id: Id; name: string }[] { return this.jetty?.knocks() ?? []; }
  leave(): void { this.jetty?.leave(); }
  untie(friend: Id): void { if (this.jetty?.isHost) { this.untying = friend; this.jetty.untie(friend); this.untying = null; } }
  private untying: Id | null = null;

  /** Say hello properly: the whole house, and how things stand between us. */
  private introduce(to: Id): void {
    const p = this.pals.get(to)!;
    this.publish();
    if (this.sent) this.jetty!.post({ t: 'doc', rev: this.rev, doc: this.sent }, to);
    this.jetty!.post({ t: 'door', open: this.door }, to);
    this.jetty!.post({ t: 'help.may', yes: p.theyMayHelp }, to);
    this.poses.repeat();
  }
  private gone(m: Member): void {
    const p = this.pals.get(m.id);
    if (!p) return;
    this.bringBack(m.id);
    this.pals.delete(m.id); this.gifts = this.gifts.filter((g) => g.from !== m.id);
    this.poses.forget(m.id);
    this.game.store.dispatch('net.guest.gone', { friend: m.id });
    if (p.weMayHelp || p.done.length || p.undone.length) this.game.store.clearHistory();
    if (p.met) this.game.bus.emit('friends.left', { friend: m.id, name: m.name, untied: this.untying === m.id });
  }

  /* ---------- People and where they stand ---------- */
  private put(id: Id, house: Id): void {
    const h = this.game.store.state.houses[house], a = this.game.actors.get(id), sim = this.game.services.find('sim');
    if (!h || !a) return;
    if (sim) sim.place(id, house, ashore(h)); else Object.assign(a, { house, ...ashore(h), using: null });
  }
  /** Fetch anyone of ours, or any neighbour, out of a house that is about to sail. */
  private bringBack(friend: Id | null): void {
    const s = this.game.store.state;
    for (const a of [...this.game.actors.values()]) {
      if (isForeign(a.id) || !isForeign(a.house) || (friend !== null && ownerOf(a.house!) !== friend)) continue;
      const home = s.residents[a.id]?.home;
      this.put(a.id, home && s.houses[home] && !isForeign(home) ? home : s.player.house);
    }
  }
  /** Nobody is left standing on the old jetty when the house moves. */
  private allAboard(): void { for (const a of [...this.game.actors.values()]) if (a.house === null && !isForeign(a.id) && this.mine(a.id)) this.put(a.id, this.game.store.state.player.house); }
  visitors(): Id[] { const home = this.game.store.state.player.house; return [...this.game.actors.values()].filter((a) => isForeign(a.id) && a.house === home).map((a) => a.id); }
  canVisit(house: Id): boolean { const o = ownerOf(house); return !o || (this.pals.get(o)?.doorOpen ?? false); }
  setDoor(open: boolean): void {
    if (this.door === open || !this.jetty) return;
    this.door = open;
    this.jetty.post({ t: 'door', open });
    this.changed();
  }
  sendHome(resident: Id): void { const o = ownerOf(resident); if (o && this.pals.has(o)) this.jetty!.post({ t: 'home', who: resident }, o); }
  private walkHome(id: Id): void {
    const sim = this.game.services.find('sim'), home = this.game.store.state.player.house;
    if (!sim) return this.put(id, home);
    if (this.leaving.has(id)) return;
    this.leaving.add(id);
    const at = this.game.actors.get(id)?.house, whose = at && this.pals.get(ownerOf(at) ?? '');
    if (whose && !whose.doorOpen) this.game.bus.emit('toast', { text: `${whose.m.name}’s door is closed just now.` });
    void sim.goTo(id, home, ashore(this.game.store.state.houses[home])).then((ok) => { if (!ok) this.put(id, home); }).finally(() => this.leaving.delete(id));
  }

  /* ---------- Our house, told to friends ---------- */
  private publish(): void {
    const j = this.jetty;
    if (!j || j.state !== 'moored') return;
    const doc = this.publisher.read(this.game.store.state, j.me);
    if (!doc || doc === this.sent) return;
    const ops = this.sent ? diff(this.sent, doc) : [];
    const first = !this.sent;
    this.sent = doc;
    if (first || !ops.length) return;
    this.rev++;
    j.post({ t: 'ops', rev: this.rev, ops });
  }

  /* ---------- Their houses, shown here ---------- */
  private heard(m: Msg & { from: Id }): void {
    if (m.t.startsWith('lantern.')) return this.extra?.message(m);
    const p = this.pals.get(m.from), j = this.jetty!;
    if (!p) return;
    const { bus, store } = this.game;
    switch (m.t) {
      case 'doc':
        if (!check.doc(m.doc, m.from) || !Number.isInteger(m.rev)) return console.warn(`${p.m.name}’s house did not make sense, so it is not shown.`);
        p.doc = m.doc; p.rev = m.rev as number;
        return this.show(p);
      case 'ops': {
        if (!p.doc) return;
        let next: Doc | null = null;
        if (m.rev === p.rev + 1 && check.ops(m.ops)) try { next = applyOps(p.doc, m.ops as Op[]); } catch { /* asked for again below */ }
        if (!next || !check.doc(next, m.from)) return this.askAgain(p);
        p.doc = next; p.rev++;
        return this.show(p);
      }
      case 'need': if (this.time - p.told < 1) return; p.told = this.time; this.publish(); if (this.sent) j.post({ t: 'doc', rev: this.rev, doc: this.sent }, m.from); return;
      case 'pose': return this.poses.hear(m.from, m.a);
      case 'say': if (check.id(m.who) && ownerOf(m.who) === m.from && store.state.residents[m.who] && check.text(m.text, 200)) bus.emit('resident.says', { resident: m.who, text: m.text, ...(check.id(m.mood) ? { mood: m.mood } : {}) }); return;
      case 'door': p.doorOpen = m.open === true; return this.changed();
      case 'home': { const who = check.id(m.who) ? inward(j.me, m.who) : '', a = this.game.actors.get(who); if (a && this.mine(who) && a.house && ownerOf(a.house) === m.from) { bus.emit('toast', { text: `${p.m.name} has sent ${store.state.residents[who]?.name ?? 'your visitor'} home for now.` }); this.walkHome(who); } return; }
      case 'help.ask': return bus.emit('friends.ask', { friend: m.from, name: p.m.name });
      case 'help.no': return bus.emit('toast', { text: `${p.m.name} would rather do it alone for now.` });
      case 'help.may': {
        if (p.weMayHelp === (m.yes === true)) return;
        p.weMayHelp = m.yes === true;
        if (p.doc) store.dispatch('net.lend', { house: p.doc.house.id, on: p.weMayHelp });
        if (!p.weMayHelp) { store.clearHistory(); p.dirty = true; }
        return this.changed();
      }
      case 'help.do': case 'help.undo': case 'help.redo': return this.helped(p, m);
      case 'help.ack': {
        if (typeof m.n !== 'number' || !p.waiting.delete(m.n)) return;
        // What we showed never happened, so our undo steps no longer fit either.
        if (m.ok !== true) { store.clearHistory(); bus.emit('toast', { text: check.text(m.reason, 200) ? m.reason : 'That did not work.' }); }
        p.dirty = true;
        return;
      }
      case 'recipe': {
        if (!check.recipe(m.recipe) || !check.prints(m.prints) || this.gifts.length >= 24) return;
        const g = { id: newId('gift'), from: m.from, name: p.m.name, recipe: { id: m.recipe.id, name: m.recipe.name, look: m.recipe.look, maker: m.recipe.maker, createdDay: m.recipe.createdDay }, prints: usedPrints([m.recipe.look], { [m.recipe.look.print ?? '']: m.prints[m.recipe.look.print ?? ''] }) };
        this.gifts.push(g);
        bus.emit('friends.recipe', { offer: g.id, from: p.m.name, name: g.recipe.name });
        return this.changed();
      }
    }
  }
  private askAgain(p: Pal): void { if (this.time - p.asked > 2) { p.asked = this.time; this.jetty!.post({ t: 'need' }, p.m.id); } }
  /** While they are still answering something we did, showing an older house would make it flicker. */
  private show(p: Pal): void {
    if (!p.doc) return;
    if (p.waiting.size) { p.dirty = true; return; }
    p.dirty = false;
    this.game.store.dispatch('net.guest', { doc: p.doc, seat: p.m.seat });
    if (p.weMayHelp) this.game.store.dispatch('net.lend', { house: p.doc.house.id, on: true });
    if (!p.met) { p.met = true; this.game.bus.emit('friends.arrived', { friend: p.m.id, name: p.m.name, house: p.doc.house.id }); this.changed(); }
  }

  /* ---------- Helping ---------- */
  askToHelp(friend: Id): void { if (this.pals.has(friend)) this.jetty!.post({ t: 'help.ask' }, friend); }
  declineHelp(friend: Id): void { if (this.pals.has(friend)) this.jetty!.post({ t: 'help.no' }, friend); }
  allowHelp(friend: Id, yes: boolean): void {
    const p = this.pals.get(friend);
    if (!p || p.theyMayHelp === yes) return;
    p.theyMayHelp = yes;
    this.jetty!.post({ t: 'help.may', yes }, friend);
    this.changed();
  }
  /** Whose house or person a command is about, if not ours. */
  private about(type: string, args: unknown): Pal | 'nobody' | null {
    const a = args as { house?: unknown; resident?: unknown } | null, at = typeof a?.house === 'string' ? a.house : typeof a?.resident === 'string' ? a.resident : null;
    return !at || !isForeign(at) || type.startsWith('net.') ? null : this.pals.get(ownerOf(at)!) ?? 'nobody';
  }
  /** Asked before anything changes, so nothing of ours is spent on something the owner will never see. */
  private mayNot(type: string, args: unknown): string | null {
    const p = this.about(type, args);
    if (!p) return null;
    if (p === 'nobody') return 'They have cast off.';
    if (!p.weMayHelp) return `Ask ${p.m.name} first. It is their house.`;
    if (!HELP.has(type)) return `Only ${p.m.name} can do that.`;
    if ((args as { stored?: unknown }).stored !== undefined) return 'Things from your storage stay with you. Pick a new one instead.';
    if (this.state !== 'moored' || p.m.away) return `Wait for ${p.m.name} to come back.`;
    return null;
  }
  /** An undo of ours must not pull the floor from under something a friend has added since. */
  private holds(next: GameState): boolean {
    if (![...this.pals.values()].some((p) => p.done.length)) return true;
    const h = next.houses[next.player.house];
    if (h === this.game.store.state.houses[h?.id] || (h && this.sound(h))) return true;
    this.game.bus.emit('toast', { text: 'A friend has built on that since, so it cannot be undone.' });
    return false;
  }
  /** We did something at a friend's. Ours shows it already; now tell them. */
  private commanded(type: string, args: unknown, step?: number): void {
    const p = this.about(type, args);
    // No step means nothing changed, such as picking the colour it already has.
    if (!p || p === 'nobody' || step === undefined) return;
    const prints = Object.fromEntries(Object.entries(usedPrints([args], this.game.store.state.prints)).filter(([id]) => !p.given.has(id)));
    for (const id of Object.keys(prints)) p.given.add(id);
    this.request(p, { t: 'help.do', cmd: type, args, step, prints });
  }
  private request(p: Pal, m: Msg): void { const n = ++this.tally; p.waiting.set(n, this.time); this.jetty!.post({ ...m, n }, p.m.id); }
  private noticed(ch: Change): void {
    if (ch.type === 'replace') { this.leave(); this.tidy(); this.extra?.replaced(); return; }
    if (ch.type !== 'undo' && ch.type !== 'redo') return;
    const at = ch.patches.map((q) => String(q.path[1])).find((id, i) => ch.patches[i].path[0] === 'houses' && isForeign(id)), p = at && this.pals.get(ownerOf(at)!);
    if (p) this.request(p, { t: `help.${ch.type}`, step: ch.step });
  }

  /** A friend did something to our house. Our rules, our shells, and our say. */
  private helped(p: Pal, m: Msg): void {
    const answer = (reason: string | null) => { this.publish(); this.jetty?.post({ t: 'help.ack', n: m.n, ok: reason === null, ...(reason ? { reason } : {}) }, p.m.id); };
    if (typeof m.n !== 'number' || !Number.isFinite(m.n)) return;
    if (!Number.isFinite(m.step)) return answer('That did not work.');
    const step = m.step as number;
    if (!p.theyMayHelp) return answer('They would rather do this themselves just now.');
    if (m.t !== 'help.do') return answer(this.travel(p, m.t === 'help.undo' ? 'undo' : 'redo', step));
    const { store } = this.game, home = store.state.player.house, before = store.state, args = m.args as Record<string, unknown> | null;
    if (typeof args !== 'object' || args === null || typeof m.cmd !== 'string' || typeof args.house !== 'string' || inward(this.jetty!.me, args.house) !== home) return answer('That is not here any more.');
    let reason: string | null = null;
    try { const r = store.dispatch('net.help', { type: m.cmd as CommandType, args: { ...args, house: home }, friend: p.m.id, prints: check.prints(m.prints) ? usedPrints([args], m.prints) : {} }); if (!r.ok) reason = r.reason; } catch (e) { console.warn('A friend asked for something that broke', e); reason = 'That did not work.'; }
    if (reason) return answer(reason);
    const was = before.houses[home], now = store.state.houses[home], shells = store.state.shells - before.shells;
    if (was === now) return answer(null);
    if (!this.sound(now)) { store.dispatch('net.help.travel', { house: was, shells: -shells }); return answer('That did not work.'); }
    const last = p.done.at(-1), part = last?.parts.at(-1);
    if (last?.id === step) { if (part!.after === was) part!.after = now; else last.parts.push({ before: was, after: now }); last.shells += shells; }
    else { p.done.push({ id: step, parts: [{ before: was, after: now }], shells }); if (p.done.length > 100) p.done.shift(); }
    p.undone = [];
    answer(null);
    if (p.done.length === 1) this.changed();
  }
  private sound(h: House): boolean { return check.house({ ...h, name: h.name.slice(0, 60), owner: 'guest' }); }
  /** A step we never took, or already took back ourselves, needs nothing doing. */
  private travel(p: Pal, way: 'undo' | 'redo', id?: number): string | null {
    const from = way === 'undo' ? p.done : p.undone, { store } = this.game, step = id === undefined ? from.at(-1) : from.find((q) => q.id === id);
    if (!step) return null;
    from.splice(from.indexOf(step), 1);
    const parts = way === 'undo' ? [...step.parts].reverse() : step.parts;
    let house = store.state.houses[store.state.player.house];
    // Only this step comes undone, whatever else has happened to the house since.
    try { for (const q of parts) house = applyOps(house, way === 'undo' ? diff(q.after, q.before) : diff(q.before, q.after)); } catch { return 'Things have changed too much for that.'; }
    if (!this.sound(house)) return 'Things have changed too much for that.';
    const r = store.dispatch('net.help.travel', { house, shells: way === 'undo' ? -step.shells : step.shells });
    if (!r.ok) return r.reason;
    (way === 'undo' ? p.undone : p.done).push(step);
    return null;
  }
  hasHelped(friend: Id): boolean { return !!this.pals.get(friend)?.done.length; }
  undoHelp(friend: Id): boolean { const p = this.pals.get(friend); return !!p?.done.length && this.travel(p, 'undo') === null; }

  /* ---------- Recipes ---------- */
  offerRecipe(id: Id, to?: Id): boolean {
    const s = this.game.store.state, recipe = s.recipes[id];
    if (!recipe || this.state !== 'moored' || !this.pals.size || (to && !this.pals.has(to))) return false;
    this.jetty!.post({ t: 'recipe', recipe: { ...recipe, maker: (recipe.maker || s.player.name).slice(0, 60) }, prints: usedPrints([recipe], s.prints) }, to);
    return true;
  }
  offered(): Offered[] { return this.gifts.map(({ prints: _, ...g }) => g); }
  takeRecipe(offer: Id, yes: boolean): void {
    const g = this.gifts.find((q) => q.id === offer);
    if (!g) return;
    this.gifts = this.gifts.filter((q) => q !== g);
    if (yes) this.game.store.dispatch('net.recipe', { recipe: { ...g.recipe, id: newId('recipe'), createdDay: this.game.store.state.clock.day }, prints: g.prints });
    this.changed();
  }

  /* ---------- Every frame ---------- */
  update(dt: number): void {
    const j = this.jetty;
    if (!j) return;
    this.time += dt; this.since.publish += dt; this.since.look += dt;
    j.tick();
    if (this.jetty !== j) return;
    if (this.since.publish >= PUBLISH) { this.since.publish = 0; this.publish(); }
    for (const p of this.pals.values()) {
      for (const [n, at] of p.waiting) if (this.time - at > PATIENCE) { p.waiting.delete(n); p.dirty = true; }
      if (p.dirty && !p.waiting.size) this.show(p);
    }
    const poses = this.pals.size ? this.poses.collect(dt, j.me) : null;
    if (poses) j.post({ t: 'pose', a: poses });
    this.poses.move(dt, j.me);
    if (this.since.look >= 1) {
      this.since.look = 0;
      for (const a of [...this.game.actors.values()]) if (!isForeign(a.id) && a.house && isForeign(a.house) && this.mine(a.id) && !this.canVisit(a.house)) this.walkHome(a.id);
    }
  }
  woke(): void { this.jetty?.woke(); this.nearby.woke(); }
  /** For Lantern Night. */
  outward(id: Id): Id { return this.jetty ? outward(this.jetty.me, id) : id; }
}
