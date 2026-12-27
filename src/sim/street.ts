/** Neighbours who come and go, and the habits that quests leave behind. */
import type { GameState, Id } from '@/core/types';
import { PEOPLE } from '@/content/people/starters';
import { chat, greetingFor, placeFor, wave } from './acts';
import { goHome } from './brain';
import { jettyEnd, quayEnd, toWorld } from './gangway';
import { angleTo, houseOf, navFor, resident, type Ctx, type Mind, type Script } from './mind';
import { face, freeSpot, travel, wait, walkTo } from './moves';

type Act = 'stroll' | 'tea' | 'cakes' | 'hoist' | 'story' | 'tale' | 'lemon' | 'museum' | 'party' | 'stay';
export interface Routine {
  id: string; who: Id[]; act: Act; from: number; to: number;
  house(s: Readonly<GameState>): Id;
  when?(s: Readonly<GameState>): boolean;
  /** How long they stay. */
  minutes: number;
  days?(day: number): boolean;
}
const home = (s: Readonly<GameState>) => s.player.house, odas = () => 'oda-house';
/** The city has Noor on weekdays: all week once she takes the job there, and in the daytime while she is trying it out. */
export const noorAbout = (s: Readonly<GameState>, evening = false): boolean => s.clock.day % 7 >= 5 || !(s.facts['noor.job'] === 'city' || (!evening && typeof s.facts['oven.interview'] === 'string' && !s.facts['noor.job']));
/** Unless she has gone to sea for the year. */
export const junoAshore = (s: Readonly<GameState>): boolean => s.facts['juno.end'] !== 'sails';
const is = (key: string, value: unknown) => (s: Readonly<GameState>) => s.facts[key] === value;

export const ROUTINES: Routine[] = [
  // What each way of helping Oda leaves behind.
  { id: 'cakes', who: ['noor', 'theo'], act: 'cakes', from: 900, to: 1020, house: odas, when: (s) => s.facts['oda.fix'] === 'ramp' && noorAbout(s), minutes: 70 },
  { id: 'hoist', who: ['pip'], act: 'hoist', from: 930, to: 1050, house: odas, when: is('oda.fix', 'hoist'), minutes: 40 },
  { id: 'story-guests', who: ['pip', 'finn', 'mara'], act: 'story', from: 1000, to: 1080, house: odas, when: is('oda.fix', 'move'), minutes: 75 },
  { id: 'story', who: ['oda'], act: 'tale', from: 1000, to: 1080, house: odas, when: is('oda.fix', 'move'), minutes: 75 },
  // Favours.
  { id: 'lemon', who: ['theo'], act: 'lemon', from: 600, to: 720, house: home, when: (s) => s.facts['lemon.end'] === 'window' || s.facts['lemon.end'] === 'deck', minutes: 45 },
  { id: 'lemon-lesson', who: ['theo'], act: 'tea', from: 660, to: 760, house: odas, when: is('lemon.end', 'oda'), minutes: 45, days: (d) => d % 2 === 1 },
  { id: 'museum', who: ['pip'], act: 'museum', from: 840, to: 900, house: home, when: (s) => s.facts['museum.end'] === 'shelf', minutes: 50, days: (d) => d % 2 === 0 },
  { id: 'bread', who: ['noor'], act: 'tea', from: 500, to: 580, house: home, when: (s) => typeof s.facts['crumbs.end'] === 'string' && s.facts['noor.job'] !== 'city' && noorAbout(s), minutes: 40, days: (d) => d % 3 === 0 },
  { id: 'party', who: ['wren', 'finn'], act: 'party', from: 1140, to: 1230, house: home, when: (s) => typeof s.facts['party.end'] === 'string', minutes: 110, days: (d) => d % 7 === 4 },
  // Company for Oda, now that people can find her in. She returns the calls.
  { id: 'finn-oda', who: ['finn'], act: 'tea', from: 680, to: 760, house: odas, when: (s) => s.facts['oda.home'] === true && s.residents.finn?.home !== 'oda-house', minutes: 60, days: (d) => d % 3 !== 1 },
  { id: 'mara-oda', who: ['mara'], act: 'tea', from: 640, to: 700, house: odas, when: is('oda.home', true), minutes: 45, days: (d) => d % 4 === 3 },
  { id: 'ellis-oda', who: ['ellis'], act: 'tea', from: 860, to: 920, house: odas, when: is('oda.home', true), minutes: 45, days: (d) => d % 4 === 1 },
  { id: 'oda-calls', who: ['oda'], act: 'tea', from: 680, to: 740, house: home, when: is('oda.home', true), minutes: 60, days: (d) => d % 3 === 1 },
  // Everyday life on the jetty.
  { id: 'finn-tea', who: ['finn'], act: 'tea', from: 930, to: 1000, house: home, minutes: 60, days: (d) => d % 3 === 1 },
  { id: 'finn-stroll', who: ['finn'], act: 'stroll', from: 550, to: 660, house: home, minutes: 0 },
  { id: 'noor-stroll', who: ['noor'], act: 'stroll', from: 430, to: 520, house: home, when: (s) => noorAbout(s), minutes: 0, days: (d) => d % 2 === 0 },
  { id: 'wren-stroll', who: ['wren'], act: 'stroll', from: 1080, to: 1180, house: home, minutes: 0, days: (d) => d % 2 === 1 },
  { id: 'pip-stroll', who: ['pip'], act: 'stroll', from: 760, to: 900, house: home, minutes: 0, days: (d) => d % 3 === 0 },
];

/** Put a neighbour in the save the first time they turn up. */
export function meet(c: Ctx, id: Id): boolean {
  if (resident(c, id)) return true;
  const who = PEOPLE[id];
  if (!who) return false;
  c.game.store.dispatch('sim.write', {
    apply: (s) => {
      const at = quayEnd(id), r = structuredClone(who);
      r.spot = { house: '', x: at.x, y: at.y, z: at.z, heading: 0 };
      s.residents[id] = r;
    },
  });
  return !!resident(c, id);
}

const host = (c: Ctx, m: Mind): Mind | undefined => [...c.minds.values()].filter((o) => o !== m && o.actor.house === m.actor.house && !o.asleep && resident(c, o.id)?.home === m.actor.house)
  .sort((a, b) => Math.hypot(a.actor.x - m.actor.x, a.actor.z - m.actor.z) - Math.hypot(b.actor.x - m.actor.x, b.actor.z - m.actor.z))[0];
function* greet(c: Ctx, m: Mind, topic?: string): Script {
  // Come right aboard first, clear of the gangway, in case there is somebody behind.
  const nav = navFor(c, m), h = houseOf(c, m.actor.house), g = nav?.gangway;
  if (nav && h && g && Math.hypot(m.actor.x - g.x, m.actor.z - g.z) < 1.2) {
    const p = freeSpot(c, m, { x: g.x + (h.raft.w / 2 - g.x) * 0.4, z: g.z + (g.z > h.raft.d / 2 ? -0.3 : 0.3), y: 0 }, 3, (x, z) => !nav.roomAt(x, z) && !nav.wayAt(x, z) && Math.hypot(x - g.x, z - g.z) > 1.2);
    if (p) yield* walkTo(c, m, p);
  }
  for (let i = 0; i < 20; i++) { const h = host(c, m); if (h && !h.chat && (yield* chat(c, m, h.id, topic))) return true; yield* wait(4); if (i > 2 && !h) break; }
  return false;
}
/** Which room someone would show a guest into. */
function* indoors(c: Ctx, m: Mind, doing: string): Script {
  const nav = navFor(c, m), h = houseOf(c, m.actor.house);
  if (!nav || !h) return false;
  for (const f of nav.layout.floors.filter((q) => q.level === 0).sort((a, b) => Number(/kitchen|living/.test(h.rooms[b.room].def)) - Number(/kitchen|living/.test(h.rooms[a.room].def)))) {
    const p = freeSpot(c, m, { x: f.x + f.w * 0.55, z: f.z + f.d * 0.6, y: f.y }, 1.6);
    m.actor.doing = doing;
    if (p && (yield* walkTo(c, m, p))) return true;
  }
  return false;
}

function* act(c: Ctx, m: Mind, r: Routine, house: Id): Script {
  switch (r.act) {
    case 'stroll': {
      const h = houseOf(c, house)!, end = jettyEnd(h), by = { x: end.x + 0.9 + c.rand() * 0.5, y: end.y, z: end.z + 0.6 + c.rand() * 1.5 };
      m.actor.doing = 'Out for a stroll';
      if (!(yield* travel(c, m, null, by))) return false;
      const o = [...c.minds.values()].find((q) => q.actor.house === house && !q.asleep), mid = toWorld(h, { x: h.raft.w / 2, y: 0, z: h.raft.d - 2 });
      if (o) yield* wave(c, m, o, true); else yield* face(m, angleTo(m.actor, mid));
      m.actor.doing = 'Taking in the view';
      yield* wait(10 + c.rand() * 8);
      return true;
    }
    case 'hoist': {
      m.actor.doing = 'Racing to Oda’s hoist';
      if (!(yield* travel(c, m, house))) return false;
      const down = navFor(c, m)!.landing(false);
      for (let i = 0; i < 3; i++) {
        if (!(yield* indoors(c, m, i ? 'Riding Oda’s hoist. Again.' : 'Riding Oda’s hoist'))) return false;
        c.says(m.id, ['Second floor! Hats! Fish!', 'Again!', 'Last one. Probably.'][i], 'happy');
        yield* wait(2);
        if (i < 2 && down) { m.actor.doing = 'Riding Oda’s hoist'; yield* walkTo(c, m, freeSpot(c, m, down) ?? down); }
      }
      return yield* greet(c, m);
    }
    case 'cakes': {
      m.gait = 'carry';
      m.actor.doing = m.id === 'noor' ? 'Wheeling a cake up Oda’s ramp' : 'Bringing the good plates';
      try { if (!(yield* travel(c, m, house)) || !(yield* indoors(c, m, m.actor.doing))) return false; } finally { m.gait = 'walk'; }
      if (m.id === 'noor') c.says(m.id, 'Still warm. No crumbs. Well, some crumbs.', 'happy'); else c.says(m.id, 'It nearly rolled back down.', 'happy');
      yield* wait(3);
      return yield* greet(c, m);
    }
    case 'story': {
      m.actor.doing = 'Off to hear one of Oda’s stories';
      if (!(yield* travel(c, m, house))) return false;
      const until = c.now() + r.minutes;
      const oda = c.minds.get('oda');
      if (!oda || oda.actor.house !== house) return false;
      const nav = navFor(c, m)!, p = freeSpot(c, m, { x: oda.actor.x + (c.rand() - 0.5) * 3, z: oda.actor.z + 1.6, y: 0 }, 3, (x, z) => { const d = Math.hypot(x - oda.actor.x, z - oda.actor.z); return d > 1.4 && d < 3.2 && nav.openLine({ x, z, y: 0 }, oda.actor); });
      if (!p || !(yield* walkTo(c, m, p))) return false;
      m.light = false; m.gain = { company: 18, rest: 4 }; m.actor.doing = 'Listening to Oda';
      try {
        while (c.now() < until && oda.actor.house === house && c.minute() < 1200) {
          yield* face(m, angleTo(m.actor, oda.actor));
          m.actor.anim = c.rand() < 0.2 ? 'laugh' : 'listen';
          yield* wait(4 + c.rand() * 5);
        }
      } finally { m.light = true; m.gain = {}; }
      return true;
    }
    case 'tale': {
      const at = placeFor(c, m, 'deck');
      m.actor.doing = 'Getting ready to tell one';
      if (at) yield* walkTo(c, m, at.p);
      yield* face(m, 0);
      m.light = false; m.gain = { company: 16, purpose: 18 }; m.actor.doing = 'Telling the one about the goat';
      const until = c.now() + r.minutes, lines = ['So there I was, with one shoe.', 'And the goat had a ticket.', 'Nobody argued with the goat.', 'That was the last we saw of the trombone.', 'You don’t believe me. Finn was there.', 'Same time tomorrow, then.'];
      let n = 0;
      try { while (c.now() < until && c.minute() < 1200) { m.actor.anim = n % 3 === 2 ? 'laugh' : 'talk-big'; if (n < lines.length) c.says(m.id, lines[n], 'happy'); n++; yield* wait(7 + c.rand() * 5); } } finally { m.light = true; m.gain = {}; }
      return true;
    }
    default: {
      m.actor.doing = { tea: 'Popping round for tea', lemon: 'Come to see the lemon', museum: 'Come to dust the museum', party: 'Arriving, eventually', stay: 'Popping round' }[r.act as 'tea'];
      if (!(yield* travel(c, m, house))) return false;
      if (r.act === 'stay') return yield* settle(c, m);
      if (r.act !== 'party' || m.id === 'wren') c.says(m.id, r.act === 'lemon' ? 'How’s my lemon?' : r.act === 'museum' ? 'Curator coming through.' : greetingFor(c, m.id), 'happy');
      return yield* greet(c, m);
    }
  }
}
/** Someone with something to ask waits on the deck, in plain sight. */
function* settle(c: Ctx, m: Mind): Script {
  const h = houseOf(c, m.actor.house)!, p = freeSpot(c, m, { x: h.raft.w - 2.2, z: h.raft.d - 1.4, y: 0 }, 3, (x, z) => !navFor(c, m)!.roomAt(x, z));
  if (p) yield* walkTo(c, m, p);
  yield* face(m, -Math.PI / 2 + 0.7);
  m.actor.doing = 'Hoping for a word';
  yield* wait(20);
  return true;
}

export class Street {
  private begun = new Map<string, number>();
  constructor(private c: Ctx) {}
  /** Another save, another day: nobody has been anywhere yet. */
  reset(): void { this.begun.clear(); }

  private out(): number { return [...this.c.minds.values()].filter((m) => !houseOf(this.c, resident(this.c, m.id)?.home ?? null)).length; }
  /** Once a game minute. */
  tick(): void {
    const c = this.c, s = c.game.store.state, { day, minute } = s.clock;
    for (const [key, house] of Object.entries(s.facts)) {
      if (!key.startsWith('visit.')) continue;
      const id = key.slice(6), m = c.minds.get(id), lives = s.residents[id]?.home;
      // Whoever lives there is in already, and the player's own household is called over once a day, not marched back.
      if (lives === house) continue;
      if (lives === s.player.house) { if (this.begun.get(`${key}:${house}`) === day || m?.asleep) continue; }
      if (typeof house !== 'string' || !s.houses[house] || minute < 450 || minute > 1230) continue;
      if ((m?.visit?.act === 'visit' && m.visit.house === house) || m?.kind === 'order' || m?.actor.held) continue;
      this.begun.set(`${key}:${house}`, day);
      this.send(id, { id: key, who: [id], act: 'stay', from: 0, to: 1440, house: () => house, minutes: 1260 - minute }, house, 'visit');
    }
    // Once they have had their answer they stay for a chat, then make a move.
    for (const m of c.minds.values()) if (m.visit?.act === 'visit' && !s.facts[`visit.${m.id}`]) m.visit = { ...m.visit, act: 'leaving', until: day * 1440 + minute + 25 };
    if (c.game.mode.id !== 'live') return;
    for (const r of ROUTINES) {
      if (minute < r.from || minute >= r.to || (r.days && !r.days(day)) || (r.when && !r.when(s))) continue;
      const lasting = !!r.when && r.act !== 'stroll';
      for (const [i, id] of r.who.entries()) {
        const key = `${r.id}:${id}`;
        // Guests come a little apart, not as a parade.
        if (this.begun.get(key) === day || minute < r.from + 3 + i * 6 || s.facts[`visit.${id}`]) continue;
        // The one the player is steering goes calling only when told to.
        if (id === s.player.active && r.act === 'tea') continue;
        const m = c.minds.get(id);
        if (m && (m.kind === 'order' || m.actor.held || m.asleep || m.chat || m.visit)) continue;
        if (!m && this.out() >= (lasting ? 4 : 2)) continue;
        this.begun.set(key, day);
        this.send(id, r, r.house(s), r.id);
      }
    }
  }
  send(id: Id, r: Routine, house: Id, tag: string): void {
    const c = this.c, s = c.game.store.state;
    if (!s.houses[house] || !meet(c, id)) return;
    const m = c.minds.get(id) ?? c.appear(id, quayEnd(id));
    if (!m) return;
    m.visit = { house, until: s.clock.day * 1440 + s.clock.minute + r.minutes, act: tag };
    c.start(m, (function* (): Script { const ok = yield* act(c, m, r, house); if (r.minutes === 0 || !ok) yield* goHome(c, m); return true; })());
  }
}
