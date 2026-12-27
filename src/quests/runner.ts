import type { Game, ModeId } from '@/core/game';
import type { GameState, Id, QuestState } from '@/core/types';
import { navOf } from '@/sim/nav';
import { quests, scenes, type Choice, type Effect, type Line, type QuestDef, type QuestService, type QuestStep, type SceneTools, type TalkNode } from './contracts';
import { owed } from './commands';
import { hasBerth } from './locks';

type Talk = { quest: string; with: Id; /** Step it was begun in. */ step: string; node: TalkNode; line: number; /** Things to do once the talk is over. */ later: Effect[] };
const HOLD = 'talk';
const TOOLS: Record<string, { text: string; icon: string }> = { build: { text: 'Carry on building', icon: 'hammer' }, decorate: { text: 'Carry on decorating', icon: 'armchair' }, dress: { text: 'Open the wardrobe', icon: 'tee' } };
const DONE_HINT = 'That works. Finish whenever you like the look of it.';
/** Game minutes of peace between one favour and the next. */
const PEACE = 240;
const FIRST = 'oda-front-step';
/** Parts of a story are days apart, so when one is ready it goes ahead of the favours. */
const RANK = { story: 0, project: 1, favour: 2 } as const;

/** Runs every quest from its data. The save holds where each one has got to, so nothing here needs saving. */
export class Runner implements QuestService {
  private now: Talk | null = null;
  private walking: { quest: string; with: Id; me: Id; for: number; part: 'near' | 'leaving' | 'arriving' | 'aboard' } | null = null;
  private listeners = new Set<() => void>();
  private off: (() => void)[] = [];
  private stale = true; private since = 0; private life = 0; private cheered = new Set<string>();
  private scene: { quest: string; id: string; over: boolean; age: number } | null = null;
  private behind = true; /** Seconds left to admire something before anybody speaks. */ private admiring = 0;
  private waits: { left: number; done: () => void }[] = [];
  private status = new Map<string, { done: boolean; progress?: number; hint?: string }>();

  constructor(private game: Game) {
    this.off.push(
      game.store.subscribe((_, ch) => {
        if (ch.type === 'replace') { this.dropTalk(); if (this.scene) this.scene.over = true; this.scene = null; this.waits = []; this.status.clear(); this.life = 0; this.behind = true; this.admiring = 0; this.changed(); }
        if (ch.type !== 'sim.write') this.stale = true;
      }),
      game.bus.on('mode.changed', () => { this.stale = true; }),
      game.bus.on('quest.show', () => { if (!this.now) this.admiring = 3; }),
      game.bus.on('hour.passed', () => { this.stale = true; }),
    );
  }
  dispose(): void { this.off.forEach((f) => f()); this.listeners.clear(); }
  private get s(): Readonly<GameState> { return this.game.store.state; }
  onChange(fn: () => void): () => void { this.listeners.add(fn); return () => void this.listeners.delete(fn); }
  private changed(): void { for (const f of [...this.listeners]) f(); }

  /* ---------- Offering and starting ---------- */
  offer(id: string): void {
    if (!this.game.store.dispatch('quest.offer', { quest: id }).ok) return;
    for (const who of quests.find(id)?.visitors ?? []) this.stepAboard(who);
    this.announce(id);
  }
  /** The card says they are on the deck, so they had better be, not half way down the jetty. */
  private stepAboard(who: Id): void {
    const home = this.s.player.house, sim = this.game.services.find('sim'), a = this.game.actors.get(who);
    if (!sim || a?.house === home) return;
    const nav = navOf(this.s.houses[home]);
    sim.place(who, home, nav.nearest(nav.gangway, false, 2.5) ?? nav.gangway);
  }
  begin(id: string): void { if (this.game.store.dispatch('quest.begin', { quest: id }).ok) this.announce(id); }
  private announce(id: string): void {
    const q = this.s.quests[id];
    this.stale = true;
    this.game.bus.emit('quest.changed', { quest: id, step: q.step, status: q.status });
    this.changed();
  }
  /**
   * One of each kind at a time, so there is a favour to do between the parts of a story, with a rest
   * between offers. Nothing left alone ever goes away, but after a few days another of its kind may join it.
   */
  private offerNext(): void {
    const s = this.s, now = s.clock.day * 1440 + s.clock.minute, open = Object.entries(s.quests).flatMap(([id, q]) => (q.status !== 'done' && quests.has(id) ? [{ q, def: quests.get(id) }] : []));
    // Oda first. Everybody else can see she needs it.
    if (open.length >= 3 || open.some(({ q, def }) => def.id === FIRST && q.status === 'active')) return;
    if (now - Math.max(Number(s.facts['quests.last'] ?? -9999), Number(s.facts['quests.offered'] ?? -9999)) < PEACE || s.clock.minute < 480 || s.clock.minute > 1140) return;
    const busy = new Set(open.filter(({ q }) => s.clock.day - q.startedDay < (q.status === 'active' ? 5 : 2)).map(({ def }) => def.kind));
    // Nobody can wait on two decks at once.
    const engaged = new Set(open.flatMap(({ def }) => def.visitors ?? []));
    const next = quests.all().filter((d) => !s.quests[d.id] && !busy.has(d.kind) && !d.visitors?.some((v) => engaged.has(v)) && (!d.when || d.when(s)) && (d.kind !== 'project' || hasBerth(d)))
      .sort((a, b) => RANK[a.kind] - RANK[b.kind] || (a.order ?? 99) - (b.order ?? 99))[0];
    if (next) this.offer(next.id);
  }

  /* ---------- Every frame ---------- */
  update(dt: number): void {
    this.life += dt; this.since += dt; this.admiring -= dt;
    if (this.behind) { this.behind = false; if (owed(this.s).length) this.game.store.dispatch('quest.catch-up', {}); }
    // They have picked up a tool instead. The talk will keep.
    if (this.walking && ['build', 'decorate', 'dress'].includes(this.game.mode.id)) { this.walking = null; this.changed(); }
    for (const w of [...this.waits]) if ((w.left -= dt) <= 0) { this.waits.splice(this.waits.indexOf(w), 1); w.done(); }
    if (this.scene) { this.scene.age += dt; if (this.scene.age > 90) this.endScene(this.scene); }
    if (this.walking) this.trip(this.walking, dt);
    if (this.since < 0.4) return;
    this.since = 0;
    if (this.stale) { this.stale = false; this.checkGoals(); }
    if (this.game.mode.id !== 'live' || this.now || this.walking) return;
    this.resume();
    if (this.life > 6) this.offerNext();
  }
  /** Pick up scenes and talks that should start by themselves, including after a reload. */
  private resume(): void {
    if (this.scene || this.admiring > 0) return;
    for (const [id, q] of this.active()) {
      if (typeof q.vars.scene === 'string') return this.playScene(id, q.vars.scene);
      const t = this.step(id)?.talk;
      if (t?.auto) { this.together(this.s.player.active, t.with); return void this.open(id, t.with, t.start); }
    }
  }
  private active(): [string, QuestState][] { return Object.entries(this.s.quests).filter(([id, q]) => q.status === 'active' && quests.has(id)); }
  private step(id: string): QuestStep | undefined {
    const def = quests.find(id), at = this.s.quests[id]?.step;
    // A save from an older version may name a step that has gone. Start that quest's steps again.
    return def?.steps.find((s) => s.id === at) ?? def?.steps[0];
  }
  private checkGoals(): void {
    let news = false;
    for (const [id] of this.active()) {
      const def = quests.get(id), step = this.step(id);
      if (!step?.goal) { news = this.status.delete(id) || news; continue; }
      const is = step.goal(this.game), was = this.status.get(id);
      if (!was || was.done !== is.done || was.progress !== is.progress || was.hint !== is.hint) { this.status.set(id, is); news = true; }
      if (!is.done || this.now) continue;
      const mode = this.game.mode.id;
      if (mode !== 'live' && mode !== 'harbour') {
        // Never whisk the player away from something they are still making. The other tools keep a note in view that says as much.
        if (mode === 'build' && !this.cheered.has(`${id}.${step.id}`)) { this.cheered.add(`${id}.${step.id}`); this.game.bus.emit('toast', { text: DONE_HINT, icon: 'tick' }); }
        continue;
      }
      this.status.delete(id);
      const at = def.steps.indexOf(step), next = def.steps[at + 1];
      const then: Effect[] = [...(step.then ?? [])];
      if (!then.some((e) => e.do === 'step') && next) then.push({ do: 'step', step: next.id });
      this.run(id, `goal.${step.id}`, then);
      if (!next && this.s.quests[id].status === 'active' && this.s.quests[id].step === step.id) this.finish(id);
      news = true; this.stale = true;
    }
    if (news) this.changed();
  }

  /* ---------- Effects ---------- */
  /** Save changes land together in one command; the rest happens after, or once the talk is over. */
  private run(id: string, key: string, effects: Effect[]): void {
    if (!effects.length) return;
    const before = this.s.quests[id]?.step;
    this.game.store.dispatch('quest.apply', { quest: id, key, effects: effects.filter((e) => e.do !== 'run' && e.do !== 'mode') });
    for (const e of effects) if (e.do === 'run') e.fn(this.game);
    const live = effects.filter((e) => e.do === 'mode');
    if (this.now) this.now.later.push(...live); else this.outside(id, live);
    if (this.s.quests[id]?.step !== before) this.announce(id);
  }
  private outside(id: string, effects: Effect[]): void {
    for (const e of effects) if (e.do === 'mode') {
      const to = e.mode === 'tool' ? this.step(id)?.tool?.(this.s) : { mode: e.mode as ModeId, args: e.args };
      if (to) this.game.setMode(to.mode, to.args);
    }
  }
  private finish(id: string): void {
    const def = quests.get(id);
    if (!this.game.store.dispatch('quest.finish', { quest: id }).ok) return;
    for (const e of def.rewards) if (e.do === 'run') e.fn(this.game);
    this.game.bus.emit('quest.gift', { from: def.giver, text: def.rewardText });
    this.announce(id);
  }

  /* ---------- Scenes ---------- */
  private playScene(quest: string, id: string): void {
    const def = scenes.find(id), mine = { quest, id, over: false, age: 0 };
    this.scene = mine;
    this.changed();
    if (!def || !this.game.services.find('sim')) return this.endScene(mine);
    const tools: SceneTools = {
      game: this.game,
      wait: (seconds) => new Promise((done) => { if (mine.over) done(); else this.waits.push({ left: seconds, done }); }),
      says: (who, text, mood) => { if (!mine.over) this.game.bus.emit('resident.says', { resident: who, text, ...(mood ? { mood } : {}) }); },
      get over() { return mine.over; },
    };
    def.play(tools).catch((err) => console.error(`scene ${id} stopped early`, err)).finally(() => this.endScene(mine));
  }
  private endScene(mine: NonNullable<Runner['scene']>): void {
    if (mine.over || this.scene !== mine) return;
    mine.over = true; this.scene = null;
    for (const w of this.waits.splice(0)) w.done();
    scenes.find(mine.id)?.settle(this.game);
    this.game.store.dispatch('quest.apply', { quest: mine.quest, key: `scene.${mine.id}`, effects: [{ do: 'set', key: `seen.${mine.id}`, value: true }, { do: 'set', key: 'scene', value: false }] });
    this.stale = true; this.since = 1;
  }

  /* ---------- Talking ---------- */
  /** The conversation someone would have with the player right now. */
  private topicFor(who: Id): { quest: string; start: string } | null {
    const pinned = this.pinnedId(), order = Object.keys(this.s.quests).sort((a, b) => Number(b === pinned) - Number(a === pinned));
    for (const id of order) {
      const q = this.s.quests[id], t = q.status !== 'done' ? this.step(id)?.talk : undefined;
      if (quests.has(id) && t?.with === who) return { quest: id, start: t.start };
    }
    return null;
  }
  startTalk(who: Id): boolean {
    if (this.now || this.scene) return this.now?.with === who;
    const topic = this.topicFor(who), me = this.s.player.active;
    if (!topic || !this.s.residents[me] || who === me) return this.swapAndTalk(who, topic);
    // Asked twice: they would rather get on with it.
    if (this.walking) { if (this.walking.with === who) this.arrive(); return true; }
    const sim = this.game.services.find('sim');
    if (!sim) { this.open(topic.quest, who, topic.start); return true; }
    this.setOff({ quest: topic.quest, with: who, me, for: 0, part: 'near' });
    this.changed();
    return true;
  }
  private setOff(trip: NonNullable<Runner['walking']>): void {
    this.walking = trip;
    const from = this.game.actors.get(trip.me)?.house, to = this.game.actors.get(trip.with)?.house;
    if (trip.part === 'near' && to && from !== to) { trip.part = 'leaving'; this.game.bus.emit('quest.trip', { resident: trip.me, to: trip.with, house: to, part: 'leaving' }); }
    void this.game.services.get('sim').meet(trip.me, trip.with).then(() => { if (this.walking === trip) this.arrive(); });
  }
  /**
   * The walk along the jetty takes half a minute, which is lovely once. So the picture shows them
   * setting off, looks across to the other house, and there they are at the gangway.
   */
  private trip(w: NonNullable<Runner['walking']>, dt: number): void {
    if ((w.for += dt) > 40) return this.arrive();
    const to = this.game.actors.get(w.with)?.house;
    if (!to || this.game.actors.get(w.me)?.house === to) return;
    if (w.part === 'leaving' && w.for > 2.2) { w.part = 'arriving'; this.game.bus.emit('quest.trip', { resident: w.me, to: w.with, house: to, part: 'arriving' }); }
    else if (w.part === 'arriving' && w.for > 3.3) {
      const nav = navOf(this.s.houses[to]), sim = this.game.services.get('sim');
      // Let go of the old walk first, or giving it up would count as having arrived.
      this.walking = null;
      sim.place(w.me, to, nav.nearest(nav.gangway, false, 2.5) ?? nav.gangway);
      this.setOff({ ...w, part: 'aboard' });
    }
  }
  /** Someone cannot ask a favour of themselves, so a housemate steps in to listen. */
  private swapAndTalk(who: Id, topic: { quest: string; start: string } | null): boolean {
    const other = topic && Object.values(this.s.residents).find((r) => r.id !== who && r.home === this.s.player.house);
    if (!other || who !== this.s.player.active) return false;
    if (!this.game.store.dispatch('player.active', { resident: other.id }).ok) return false;
    return this.startTalk(who);
  }
  private arrive(): void {
    const w = this.walking;
    this.walking = null;
    if (!w) return;
    const topic = this.topicFor(w.with);
    if (!topic) return;
    // If the walk was cut short, put them side by side rather than let them shout across the harbour.
    this.together(w.me, w.with);
    this.open(topic.quest, w.with, topic.start);
  }
  private together(me: Id, who: Id): void {
    const a = this.game.actors.get(me), b = this.game.actors.get(who);
    if (this.game.services.find('sim') && b?.house && (!a || a.house !== b.house || Math.hypot(a.x - b.x, a.z - b.z) > 2.4)) this.beside(me, who);
  }
  private beside(me: Id, who: Id): void {
    const sim = this.game.services.get('sim'), b = this.game.actors.get(who)!, house = this.s.houses[b.house!];
    for (let k = 0; k < 8; k++) {
      const turn = b.heading + (k * Math.PI) / 4, p = { x: b.x + Math.sin(turn) * 1.2, z: b.z + Math.cos(turn) * 1.2, y: b.y }, way = sim.path(house, b, p, { wheels: false }), end = way?.at(-1);
      if (!end || Math.hypot(end.x - p.x, end.z - p.z) > 0.3) continue;
      sim.place(me, b.house, end, Math.atan2(b.x - end.x, b.z - end.z));
      return;
    }
  }
  private open(quest: string, who: Id, start: string): void {
    if (this.s.quests[quest]?.status === 'offered') this.begin(quest);
    const sim = this.game.services.find('sim');
    for (const id of [this.s.player.active, who]) sim?.hold(id, HOLD);
    this.now = { quest, with: who, step: this.step(quest)!.id, node: { id: '', lines: [] }, line: 0, later: [] };
    this.game.setMode('talk', { resident: who, quest });
    this.enter(start);
  }
  private enter(id: string): void {
    const t = this.now!, def = quests.get(t.quest);
    for (let i = 0; i < 20; i++) {
      const node = def.talk.find((n) => n.id === id);
      if (!node) { console.error(`${def.id}: no talk node "${id}"`); return this.end(); }
      t.node = node; t.line = 0;
      if (node.lines.length || node.choices?.length) { this.act(); return this.changed(); }
      this.run(t.quest, `talk.${node.id}`, node.effects ?? []);
      const next = node.go?.(this.s) ?? node.to;
      if (!next) return this.end();
      id = next;
    }
    this.end();
  }
  private fill(text: string): string {
    const q = this.s.quests[this.now!.quest];
    return text.replace(/\{(\w[\w.]*)\}/g, (_, k: string) => (k === 'me' ? this.s.residents[this.s.player.active]?.name ?? 'you' : String(q?.vars[k] ?? this.s.facts[k] ?? '')));
  }
  private choices(): Choice[] {
    const t = this.now;
    if (!t?.node.choices || t.line < t.node.lines.length - 1) return [];
    return t.node.choices.filter((c) => !c.when || c.when(this.s)).map((c) => ({ ...c, text: this.fill(c.text) }));
  }
  talk(): ReturnType<QuestService['talk']> {
    const t = this.now;
    if (!t) return null;
    const line = t.node.lines[t.line] ?? { who: t.with, text: '' }, choices = this.choices();
    return { quest: t.quest, with: t.with, line: { ...line, text: this.fill(line.text) }, choices, more: t.line < t.node.lines.length - 1 || (!choices.length && !!(t.node.to || t.node.go)) };
  }
  /** Put the speaker's gestures on, and have the other one listen. */
  private act(): void {
    const t = this.now!, line: Line | undefined = t.node.lines[t.line], me = this.s.player.active, who = !line || line.who === 'player' ? me : line.who;
    for (const id of new Set([me, t.with, who])) {
      const a = this.game.actors.get(id);
      if (a && a.held === HOLD) a.anim = line && id === who ? line.anim ?? 'talk' : 'listen';
    }
  }
  next(): void {
    const t = this.now;
    if (!t) return;
    if (t.line < t.node.lines.length - 1) { t.line++; this.act(); return this.changed(); }
    if (this.choices().length) return;
    this.run(t.quest, `talk.${t.node.id}`, t.node.effects ?? []);
    this.move(t.node.go?.(this.s) ?? t.node.to);
  }
  choose(id: string): void {
    const t = this.now, c = this.choices().find((q) => q.id === id);
    if (!t || !c) return;
    this.run(t.quest, `talk.${t.node.id}`, t.node.effects ?? []);
    if (c.answer) this.game.store.dispatch('quest.answer', { quest: t.quest, answer: c.answer });
    this.run(t.quest, `pick.${t.node.id}.${c.id}`, c.effects ?? []);
    this.move(c.to);
  }
  private move(to: string | undefined): void { if (to) this.enter(to); else this.end(); }
  private dropTalk(): void {
    const t = this.now;
    this.now = null; this.walking = null;
    if (!t) return;
    const sim = this.game.services.find('sim');
    for (const [id, a] of this.game.actors) if (a.held === HOLD) sim?.hold(id, null);
  }
  private end(): void {
    const t = this.now;
    this.dropTalk();
    if (!t) return;
    const def = quests.get(t.quest), q = this.s.quests[t.quest];
    if (this.game.mode.id === 'talk') this.game.setMode('live');
    // The last step of a quest is its goodbye: once that has been said, it is over.
    const last = def.steps.at(-1)!;
    if (q?.status === 'active' && q.step === last.id && t.step === last.id && !last.goal) this.finish(def.id);
    this.outside(t.quest, t.later);
    this.stale = true; this.since = 1;
    this.changed();
  }

  /* ---------- The card ---------- */
  pin(id: string): void { if (this.game.store.dispatch('quest.pin', { quest: id }).ok) this.changed(); }
  log(): ReturnType<QuestService['log']> {
    const pinned = this.pinnedId(), all = Object.entries(this.s.quests).filter(([id]) => quests.has(id)), entry = ([id, q]: [string, QuestState]) => {
      const def = quests.get(id), step = this.step(id)!, answer = def.answers.find((a) => a.id === q.answer);
      return {
        id, title: def.title, kind: def.kind, giver: def.giver, pinned: id === pinned, started: q.status === 'active', ...(def.series ? { series: def.series } : {}),
        text: q.status === 'offered' ? def.summary : q.status === 'active' ? (typeof step.task === 'function' ? step.task(this.s) : step.task) : answer?.legacy ?? '', ...(q.status === 'done' && answer ? { answer: answer.label } : {}),
      };
    };
    return { open: all.filter(([, q]) => q.status !== 'done').map(entry), done: all.filter(([, q]) => q.status === 'done').sort((a, b) => (b[1].doneDay ?? 0) - (a[1].doneDay ?? 0)).map(entry) };
  }
  private pinnedId(): string | null {
    // While something is being acted out, that is what is going on, whatever they were following.
    if (this.scene) return this.scene.quest;
    const open = Object.entries(this.s.quests).filter(([id, q]) => q.status !== 'done' && quests.has(id)), chosen = this.s.facts['quests.pin'];
    if (open.some(([id]) => id === chosen)) return String(chosen);
    return (open.filter(([, q]) => q.status === 'active').at(-1) ?? open.at(-1))?.[0] ?? null;
  }
  pinned(): ReturnType<QuestService['pinned']> {
    const id = this.pinnedId();
    if (!id) return this.afterwards();
    const def: QuestDef = quests.get(id), q = this.s.quests[id], step = this.step(id)!, total = Math.max(...def.steps.map((x) => x.phase)) + 1;
    const done = q.status === 'offered' ? 0 : step.phase, is = this.status.get(id);
    const task = q.status === 'offered' ? def.summary : typeof step.task === 'function' ? step.task(this.s) : step.task;
    const hint = this.walking?.quest === id ? 'On the way over' : is?.done ? DONE_HINT : is?.hint;
    const tool = q.status === 'active' ? step.tool?.(this.s) : undefined, who = step.talk && this.s.residents[step.talk.with]?.name;
    const acting = this.scene?.quest === id, action = acting ? { text: 'Skip ahead', icon: 'fast' } : step.talk?.auto ? null : this.walking?.quest === id ? { text: 'Hurry along', icon: 'fast' } : tool ? TOOLS[tool.mode] ?? null : who ? { text: `Talk to ${who}`, icon: 'chat' } : null;
    return { id, title: def.title, task, ...(action ? { action } : {}), ...(acting ? { acting } : {}), ...(tool ? { tool: tool.mode, met: !!is?.done } : {}), progress: Math.min(1, (done + (is?.done ? 1 : is?.progress ?? 0)) / total), ...(hint ? { hint } : {}), dots: { done, total } };
  }
  private afterwards(): ReturnType<QuestService['pinned']> {
    const now = this.s.clock.day * 1440 + this.s.clock.minute, last = this.s.facts['quests.last'];
    if (typeof last !== 'number' || now - last > PEACE * 3) return null;
    const id = String(this.s.facts['quests.lastId'] ?? ''), after = this.s.quests[id]?.status === 'done' ? quests.find(id)?.after : undefined;
    return after ? { id, ...after, progress: 1, dots: { done: 1, total: 1 } } : null;
  }
  follow(): boolean {
    const id = this.pinnedId(), step = id ? this.step(id) : undefined;
    if (!id || !step || this.now) return false;
    if (this.scene) { this.endScene(this.scene); return true; }
    const tool = this.s.quests[id].status === 'active' ? step.tool?.(this.s) : undefined;
    if (tool) { this.game.setMode(tool.mode, tool.args); return true; }
    return step.talk ? this.startTalk(step.talk.with) : false;
  }
}
