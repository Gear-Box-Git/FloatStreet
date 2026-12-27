/** Neighbours who come and go, what they do on the jetty, and the habits that quests leave behind. */
import type { GameState, House, Id } from '@/core/types';
import { hash, rng } from '@/core/util';
import { PEOPLE } from '@/content/people/starters';
import { jobs } from '@/data/defs';
import '@/life/contracts';
import { BERTHS, JETTY_Y } from '@/world/berths';
import { bond, chat, exchange, greetingFor, metOn, pickTopic, placeFor, potter, wave } from './acts';
import { bedtime, goHome } from './brain';
import { within } from './clock';
import { coolOff, likes, rowAt, rowBetween, rowsOf } from './feelings';
import { jettyEnd, quayEnd, toWorld } from './gangway';
import { habits } from './habits';
import { ANSWERS, KNOCKS, LEFT, pairKey } from './lines';
import { angleTo, houseOf, navFor, resident, type Ctx, type Mind, type Script } from './mind';
import { face, freeSpot, PACE, shift, travel, turnTowards, wait, walkTo } from './moves';
import { BENCH_TOP, onFoot, PLACES, Places, pointOf, type Place } from './places';
import { factor } from './quirks';
import { isWet } from './weather';

declare module '@/core/events' {
  interface EventMap {
    /** Someone has come aboard a house that is not theirs, of their own accord. */
    'neighbour.called': { resident: Id; house: Id };
  }
}

type Act = 'stroll' | 'tea' | 'cakes' | 'hoist' | 'story' | 'tale' | 'lemon' | 'museum' | 'party' | 'stay'
  | 'call' | 'round' | 'water' | 'rehearse' | 'fish' | 'bench' | 'rail' | 'scamper';
export interface Routine {
  id: string; who: Id[]; act: Act; from: number; to: number;
  house(s: Readonly<GameState>): Id;
  when?(s: Readonly<GameState>): boolean;
  /** How long they stay. */
  minutes: number;
  days?(day: number): boolean;
  /** Only as often as the two houses are close: the far end of the harbour is a long way for tea. */
  near?: boolean;
}
const home = (s: Readonly<GameState>) => s.player.house, odas = () => 'oda-house';
/** Has their own house here, so they can be out and about without coming all the way from the end of the quay. */
const housed = (id: Id) => (s: Readonly<GameState>): boolean => !!s.houses[s.residents[id]?.home ?? ''];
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
  { id: 'oda-calls', who: ['oda'], act: 'tea', from: 680, to: 740, house: home, when: is('oda.home', true), minutes: 60, days: (d) => d % 3 === 1, near: true },
  // Everyday life on the jetty.
  { id: 'finn-tea', who: ['finn'], act: 'tea', from: 930, to: 1000, house: home, minutes: 60, days: (d) => d % 3 === 1, near: true },
  { id: 'finn-stroll', who: ['finn'], act: 'stroll', from: 550, to: 660, house: home, minutes: 0 },
  { id: 'noor-stroll', who: ['noor'], act: 'stroll', from: 430, to: 520, house: home, when: (s) => noorAbout(s), minutes: 0, days: (d) => d % 2 === 0 },
  { id: 'wren-stroll', who: ['wren'], act: 'stroll', from: 1080, to: 1180, house: home, minutes: 0, days: (d) => d % 2 === 1 },
  { id: 'pip-stroll', who: ['pip'], act: 'stroll', from: 760, to: 900, house: home, minutes: 0, days: (d) => d % 3 === 0 },
  { id: 'finn-fish', who: ['finn'], act: 'fish', from: 360, to: 420, house: home, minutes: 80, when: housed('finn') },
  { id: 'finn-evening', who: ['finn'], act: 'fish', from: 1010, to: 1050, house: home, minutes: 50, when: housed('finn'), days: (d) => d % 3 === 2 },
  { id: 'noor-round', who: ['noor'], act: 'round', from: 400, to: 480, house: home, minutes: 0, when: housed('noor'), days: (d) => d % 7 !== 6 },
  { id: 'theo-water', who: ['theo'], act: 'water', from: 480, to: 560, house: (s) => s.residents.theo.home, minutes: 0, when: housed('theo') },
  { id: 'wren-rehearse', who: ['wren'], act: 'rehearse', from: 990, to: 1080, house: (s) => s.residents.wren.home, minutes: 25, when: housed('wren'), days: (d) => d % 7 !== 0 },
  { id: 'pip-early', who: ['pip'], act: 'scamper', from: 500, to: 590, house: home, minutes: 0, when: housed('pip') },
  { id: 'pip-late', who: ['pip'], act: 'scamper', from: 960, to: 1050, house: home, minutes: 0, when: housed('pip'), days: (d) => d % 2 === 1 },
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

export const hostOf = (c: Ctx, m: Mind): Mind | undefined => [...c.minds.values()].filter((o) => o !== m && o.actor.house === m.actor.house && !o.asleep && resident(c, o.id)?.home === m.actor.house)
  .sort((a, b) => Math.hypot(a.actor.x - m.actor.x, a.actor.z - m.actor.z) - Math.hypot(b.actor.x - m.actor.x, b.actor.z - m.actor.z))[0];
function* greet(c: Ctx, m: Mind, topic?: string): Script {
  // Come right aboard first, clear of the gangway, in case there is somebody behind.
  const nav = navFor(c, m), h = houseOf(c, m.actor.house), g = nav?.gangway;
  if (nav && h && g && Math.hypot(m.actor.x - g.x, m.actor.z - g.z) < 1.2) {
    const p = freeSpot(c, m, { x: g.x + (h.raft.w / 2 - g.x) * 0.4, z: g.z + (g.z > h.raft.d / 2 ? -0.3 : 0.3), y: 0 }, 3, (x, z) => !nav.roomAt(x, z) && !nav.wayAt(x, z) && Math.hypot(x - g.x, z - g.z) > 1.2);
    if (p) yield* walkTo(c, m, p);
  }
  for (let i = 0; i < 20; i++) {
    const h = hostOf(c, m);
    // Nobody takes the host aside in the middle of a birthday tea.
    if (h?.visit?.act === 'birthday' && !h.light) { yield* face(m, angleTo(m.actor, h.actor)); c.says(m.id, 'Oh! There’s cake. Many happy returns!', 'happy'); return true; }
    if (h && !h.chat && (yield* chat(c, m, h.id, topic))) return true; yield* wait(4); if (i > 2 && !h) break;
  }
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
      const h = houseOf(c, house)!, by = besideGangway(h, c.rand());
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
    case 'bench': return yield* bench(c, m, r.minutes);
    case 'fish': return yield* fish(c, m, r.minutes);
    case 'rail': return yield* lean(c, m, r.minutes);
    case 'round': return yield* breadRound(c, m, house);
    case 'water': return yield* waterRound(c, m, house);
    case 'rehearse': return yield* rehearse(c, m, house, r.minutes);
    case 'scamper': return yield* scamper(c, m);
    default: {
      m.actor.doing = { tea: 'Popping round for tea', call: `Off to ${houseOf(c, house)?.name ?? 'the neighbours'}`, lemon: 'Come to see the lemon', museum: 'Come to dust the museum', party: 'Arriving, eventually', stay: 'Popping round' }[r.act as 'tea'];
      if (!(yield* goRound(c, m, house, r.act === 'stay' ? PACE.easy : STEP))) return false;
      if (r.act === 'stay') return yield* settle(c, m);
      // However long the walk was, the visit is the length it was meant to be.
      if (m.visit) { const t = c.game.store.state.clock; m.visit = { ...m.visit, until: t.day * 1440 + t.minute + r.minutes }; }
      c.game.bus.emit('neighbour.called', { resident: m.id, house });
      if (r.act !== 'party' || m.id === 'wren') c.says(m.id, r.act === 'lemon' ? 'How’s my lemon?' : r.act === 'museum' ? 'Curator coming through.' : greetingFor(c, m.id), 'happy');
      return yield* greet(c, m);
    }
  }
}

/* ---------- Going next door ---------- */
/** How fast people walk when they are going somewhere in particular. */
const STEP = 1.35;
/** Beside where a gangway meets the jetty, out of everybody's way. */
export function besideGangway(h: House, luck = 0): { x: number; y: number; z: number } {
  const b = BERTHS[h.berth] ?? BERTHS.b1, along = 1.5 + luck * 0.8;
  return b.edge === 's' ? { x: b.jetty.x + along, y: JETTY_Y, z: b.jetty.z + 0.45 } : { x: b.jetty.x + (b.edge === 'e' ? 0.42 : -0.42), y: JETTY_Y, z: b.jetty.z + along };
}
const adrift = (c: Ctx, house: Id): boolean => c.game.services.find('moorings')?.loose(house) ?? false;
/** Travel to a house that may be towed off to another mooring on the way. */
function* chase(c: Ctx, m: Mind, house: Id, pace: number, by?: () => { x: number; y: number; z: number }): Script {
  for (let tries = 0; tries < 6; tries++) {
    for (let t = 0; adrift(c, house) && t < 240;) { m.actor.anim = 'idle'; t += yield; }
    const berth = houseOf(c, house)?.berth, go = travel(c, m, by ? null : house, by?.(), pace);
    if (!berth) return false;
    let dt = 0, end: boolean | null = null;
    try { while (houseOf(c, house)?.berth === berth && !adrift(c, house)) { const n = go.next(dt); if (n.done) { end = n.value; break; } dt = yield; } } finally { go.return(false); }
    if (end !== null) return end;
    if (!houseOf(c, house)) return false;
  }
  return false;
}
/** Off to somebody's house. When a lightning flag is up, knock first. */
export function* goRound(c: Ctx, m: Mind, house: Id, pace = STEP): Script {
  if (m.actor.house === house) return true;
  const row = () => { const r = rowAt(c.game.store.state, house); return r && r.a !== m.id && r.b !== m.id ? r : null; };
  if (row()) {
    if (!(yield* chase(c, m, house, pace, () => besideGangway(houseOf(c, house)!)))) return false;
    const there = houseOf(c, house)!, mid = toWorld(there, { x: there.raft.w / 2, y: 0, z: there.raft.d - 2 });
    yield* face(m, angleTo(m.actor, mid));
    m.actor.anim = 'wave'; m.actor.doing = 'Knocking first'; c.says(m.id, KNOCKS[Math.floor(c.rand() * KNOCKS.length)]);
    yield* wait(2.5);
    m.actor.anim = 'idle';
    const home = [...c.minds.values()].filter((o) => o !== m && o.actor.house === house && !o.asleep && !o.actor.held);
    if (row()) {
      if (!home.length) { yield* wait(8); c.says(m.id, LEFT); yield* wait(2); return false; }
      yield* wait(2.5); c.says(home[Math.floor(c.rand() * home.length)].id, ANSWERS[Math.floor(c.rand() * ANSWERS.length)]); yield* wait(2.5);
    }
  }
  return yield* chase(c, m, house, pace);
}

/* ---------- On the jetty ---------- */
export const places = new WeakMap<Ctx, Places>();
export const placesOf = (c: Ctx): Places => { let p = places.get(c); if (!p) places.set(c, (p = new Places())); return p; };
const nearHome = (c: Ctx, m: Mind) => { const h = houseOf(c, resident(c, m.id)?.home ?? null); return h ? jettyEnd(h) : { x: m.actor.x, z: m.actor.z }; };
const oneOf = <T,>(c: Ctx, l: readonly T[]): T => l[Math.floor(c.rand() * l.length)];
/** Go to a place, hold it while `then` runs, and give it back whatever happens. */
function* at(c: Ctx, m: Mind, p: Place, then: Script, pace = PACE.easy): Script {
  const book = placesOf(c);
  book.claim(p, m.id);
  try { return (yield* travel(c, m, null, pointOf(p), pace)) && (yield* then); } finally { then.return(false); book.leave(p, m.id); m.gain = {}; if (!m.actor.house) m.light = true; }
}
const BENCH = ['Watching the ferries go by', 'Sitting on the quay bench', 'Counting masts', 'Having a sit-down on the quay'];
function* bench(c: Ctx, m: Mind, minutes: number): Script {
  const p = placesOf(c).pick('bench', nearHome(c, m), c.rand);
  if (!p) return false;
  m.actor.doing = 'Off to sit on the quay';
  return yield* at(c, m, p, (function* (): Script {
    yield* face(m, p.face);
    // A wheelchair is its own bench.
    if (!m.wheels) { m.perch = { x: m.actor.x, y: m.actor.y, z: m.actor.z }; yield* shift(m, { x: p.x, y: BENCH_TOP, z: p.z }, p.face); }
    m.actor.anim = m.wheels ? 'idle' : 'sit-relax'; m.actor.doing = oneOf(c, BENCH); m.gain = { rest: 14, purpose: 4 };
    const end = c.now() + minutes, beside = placesOf(c), other = p.id.slice(0, -1) + (p.id.endsWith('a') ? 'b' : 'a');
    while (c.now() < end) {
      yield* wait(6 + c.rand() * 6);
      const o = c.minds.get(beside.has(other) ?? '');
      if (o && o.actor.anim === 'sit-relax' && !o.actor.held && m.actor.anim === 'sit-relax' && !rowBetween(c.game.store.state, m.id, o.id) && c.rand() < 0.5) {
        const was = [m.actor.doing, o.actor.doing], names = [m, o].map((q) => resident(c, q.id)!.name);
        m.actor.doing = `Putting the world to rights with ${names[1]}`; o.actor.doing = `Putting the world to rights with ${names[0]}`;
        yield* exchange(c, m, o, pickTopic(c, m, o), { speaker: null, over: false }, () => true);
        bond(c, m.id, o.id, 1.5); [m.actor.doing, o.actor.doing] = was; m.gain = { rest: 14, purpose: 4, company: 12 };
        yield* wait(10);
      }
    }
    return true;
  })());
}
const FISHING = ['Fishing off the end of the jetty', 'Waiting for a bite', 'Fishing, in theory'];
const FISHY = ['They’re down there. Laughing.', 'That was a nibble. That was definitely a nibble.', 'I’ve had bigger than you as bait.', 'Come on, then. I’ve got all day.', 'He’ll be back. He knows my name.'];
function* fish(c: Ctx, m: Mind, minutes: number): Script {
  const p = placesOf(c).pick('end', nearHome(c, m), c.rand);
  if (!p) return false;
  m.actor.doing = 'Off to the end with a rod';
  return yield* at(c, m, p, (function* (): Script {
    yield* face(m, p.face);
    m.actor.anim = 'fish'; m.actor.doing = oneOf(c, FISHING); m.gain = { rest: 6, purpose: 14 };
    for (const end = c.now() + minutes; c.now() < end;) { yield* wait(14 + c.rand() * 14); if (c.rand() < 0.35) c.says(m.id, oneOf(c, FISHY)); }
    if (c.rand() < 0.3) { c.says(m.id, 'It was this big. You all saw.', 'happy'); m.actor.anim = 'cheer'; yield* wait(2.5); }
    return true;
  })());
}
const LEANING = ['Leaning on the evening', 'Taking in the view', 'Watching the tide make up its mind', 'Getting some air', 'Looking for the ferry'];
function* lean(c: Ctx, m: Mind, minutes: number): Script {
  const p = placesOf(c).pick('rail', nearHome(c, m), c.rand);
  if (!p) return false;
  m.actor.doing = 'Out for a stroll';
  return yield* at(c, m, p, (function* (): Script {
    yield* face(m, p.face);
    m.actor.anim = 'idle'; m.actor.doing = c.minute() > 1020 ? LEANING[0] : oneOf(c, LEANING.slice(1)); m.gain = { rest: 8, purpose: 6 };
    yield* wait(minutes);
    return true;
  })());
}
const ROLLS = ['Two rolls and a bun. Don’t thank me, eat it.', 'Morning. It’s the seeded one. I counted the seeds.', 'Left it on the step. Mind the gull.', 'It’s still warm. Is that all right? It’s meant to be warm.'];
/** Noor's bread round: a stop at each of the nearest gangways, and home before the second batch burns. */
function* breadRound(c: Ctx, m: Mind, mine: Id): Script {
  const s = c.game.store.state, from = nearHome(c, m), own = resident(c, m.id)?.home;
  const stops = Object.values(s.houses).filter((h) => h.id !== own && !h.id.includes('~')).map((h) => ({ h, far: onFoot(from, jettyEnd(h)) * (h.id === mine ? 0.8 : 1) })).sort((a, b) => a.far - b.far).slice(0, 4).sort((a, b) => a.far - b.far);
  m.gait = 'carry'; m.gain = { purpose: 16, company: 6 };
  try {
    for (const { h } of stops) {
      if (!houseOf(c, h.id)) continue;
      m.actor.doing = 'On the early bread round';
      if (!(yield* chase(c, m, h.id, STEP, () => besideGangway(houseOf(c, h.id)!)))) return false;
      const there = houseOf(c, h.id)!;
      yield* face(m, angleTo(m.actor, toWorld(there, { x: there.raft.w / 2, y: 0, z: there.raft.d - 2 })));
      m.actor.anim = 'carry'; m.actor.doing = `Leaving bread for ${there.name}`; c.says(m.id, oneOf(c, ROLLS));
      yield* wait(4 + c.rand() * 3);
    }
    return true;
  } finally { m.gait = 'walk'; m.gain = {}; }
}
const TO_PLANTS = ['There you go. Don’t tell the lemon.', 'You’re doing very well.', 'Big stretch. Good.', 'Morning, all.'];
/** Theo waters his own, and then whatever nearby looks thirsty from the jetty. */
function* waterRound(c: Ctx, m: Mind, house: Id): Script {
  for (let i = 0; i < 4 && m.actor.house === house; i++) yield* potter(c, m, { doing: 'Doing the watering', anim: 'garden', minutes: 9, where: 'plant', gives: { purpose: 18, company: 2 }, says: TO_PLANTS });
  return true;
}
const LINES = ['“To be. Or, and hear me out, not.”', '“Is this a dagger? No. It’s a fish slice.”', 'From the top. With feeling. And elbows.', '“Farewell!” No. “Fare-WELL.” Better.', 'And bow. And bow again. They won’t let me go.', '“All the world’s a jetty.”'];
function* rehearse(c: Ctx, m: Mind, house: Id, minutes: number): Script {
  // Wren likes the wide end of the quay when it is quiet, and their own deck when it is not.
  const stage = placesOf(c).free('stage')[0], open = stage && c.rand() < 0.5 ? stage : null;
  const play = function* (): Script {
    m.light = false; m.gain = { purpose: 20, company: 8 };
    try {
      for (const end = c.now() + minutes; c.now() < end;) {
        m.actor.doing = 'Rehearsing, with gestures'; m.actor.anim = oneOf(c, ['talk-big', 'pose', 'talk-big', 'dance']);
        if (m.actor.anim === 'talk-big') c.says(m.id, oneOf(c, LINES));
        yield* wait(5 + c.rand() * 4);
      }
      return true;
    } finally { m.light = true; m.gain = {}; }
  };
  m.actor.doing = 'Warming up';
  if (open) return yield* at(c, m, open, (function* (): Script { yield* face(m, open.face); return yield* play(); })(), STEP);
  const spot = m.actor.house === house ? placeFor(c, m, 'deck') : null;
  if (!spot || !(yield* walkTo(c, m, spot.p))) return false;
  yield* face(m, 0);
  return yield* play();
}
const FINDS = ['A whole crab leg!', 'I beat my record! I don’t know what it was!', 'There’s a fish down there with a FACE.', 'Nobody look, I’m being a pirate.', 'Found a button. That’s nine.', 'I can hold my breath the whole jetty. Nearly.'];
/** Pip, everywhere at once. */
function* scamper(c: Ctx, m: Mind): Script {
  for (let i = 0, n = 3 + Math.floor(c.rand() * 2); i < n; i++) {
    const free = placesOf(c).free(c.rand() < 0.8 ? 'rail' : 'end'), here = m.actor.house ? nearHome(c, m) : m.actor, p = free.map((q) => ({ q, d: Math.hypot(q.x - here.x, q.z - here.z) + c.rand() * 40 })).filter((q) => q.d > 8).sort((a, b) => a.d - b.d)[0]?.q;
    if (!p) return true;
    m.actor.doing = 'Running everywhere at once';
    const ok = yield* at(c, m, p, (function* (): Script {
      yield* face(m, p.face);
      m.gain = { purpose: 22, company: 6 }; m.actor.anim = oneOf(c, ['work-hands', 'cheer', 'point', 'work-hands']);
      m.actor.doing = m.actor.anim === 'work-hands' ? 'Collecting things nobody has lost' : 'Finding out what’s down there';
      yield* wait(3); if (c.rand() < 0.6) c.says(m.id, oneOf(c, FINDS), 'happy');
      yield* wait(6 + c.rand() * 8);
      return true;
    })(), 2.1);
    if (!ok) return false;
  }
  return true;
}
/** Two people who stop on the jetty for a natter. One of them does the talking for both. */
function natter(c: Ctx, a: Mind, b: Mind, p: Place): [Script, Script] {
  const talk = { speaker: null as Id | null, over: false, here: new Set<Id>() }, along = Math.abs(Math.sin(p.face)) > 0.5, gap = a.wheels || b.wheels ? 0.72 : 0.56;
  const side = (m: Mind, o: Mind, s: number) => at(c, m, { ...p, id: `${p.id}${s}`, x: p.x + (along ? 0 : s * gap), z: p.z + (along ? s * gap : 0) }, (function* (): Script {
    talk.here.add(m.id);
    const name = resident(c, o.id)?.name ?? 'someone', towards = (dt: number) => { turnTowards(m, talk.here.has(o.id) ? angleTo(m.actor, o.actor) : p.face, dt, 4); };
    m.actor.anim = 'idle'; m.actor.doing = `Waiting for ${name}`;
    for (let t = 0; !talk.here.has(o.id) && !talk.over && t < 150;) { const dt = yield; t += dt; towards(dt); }
    if (!talk.here.has(o.id) || talk.over) return true;
    m.actor.doing = `Nattering with ${name}`; m.gain = { company: 22 };
    if (m !== a) { for (let t = 0; !talk.over && t < 300;) { const dt = yield; t += dt; towards(dt); } return true; }
    for (let i = 0, n = 2 + Math.floor(c.rand() * 2); i < n && !talk.over; i++) {
      const first = i % 2 ? o : m, second = i % 2 ? m : o, said = pickTopic(c, first, second);
      first.recent.set(`topic:${said.id}`, c.now()); second.recent.set(`topic:${said.id}`, c.now());
      if (!(yield* exchange(c, first, second, said, talk))) return true;
      if (said.tiff) { bond(c, first.id, second.id, -8, said.id); return true; }
      if (c.rand() < 0.5) { m.actor.anim = o.actor.anim = 'laugh'; yield* wait(1.6, towards); }
      m.actor.anim = o.actor.anim = 'idle';
      yield* wait(2 + c.rand() * 5, towards);
    }
    bond(c, m.id, o.id, 2);
    return true;
  })(), STEP);
  const whole = function* (s: Script): Script { try { return yield* s; } finally { s.return(false); talk.over = true; } };
  placesOf(c).claim(p, a.id);
  const release = function* (s: Script): Script { try { return yield* whole(s); } finally { placesOf(c).leave(p, a.id); } };
  return [release(side(a, b, -1)), whole(side(b, a, 1))];
}

/* ---------- Waiting for an answer ---------- */
/** Someone with something to ask waits on the deck, in plain sight. */
function* settle(c: Ctx, m: Mind): Script {
  const h = houseOf(c, m.actor.house)!, p = freeSpot(c, m, { x: h.raft.w - 2.2, z: h.raft.d - 1.4, y: 0 }, 3, (x, z) => !navFor(c, m)!.roomAt(x, z));
  if (p) yield* walkTo(c, m, p);
  yield* face(m, -Math.PI / 2 + 0.7);
  m.actor.doing = 'Hoping for a word';
  yield* wait(20);
  return true;
}

/** Going to say sorry, next door if need be. */
export function* makeUp(c: Ctx, m: Mind, o: Mind): Script {
  const house = o.actor.house, day = c.game.store.state.clock;
  if (!house) return false;
  if (house !== m.actor.house) {
    m.visit = { house, until: day.day * 1440 + day.minute + 150, act: 'sorry' };
    m.actor.doing = `Off to make it up with ${resident(c, o.id)!.name}`;
    if (!(yield* goRound(c, m, house))) return false;
  }
  return yield* chat(c, m, o.id);
}
habits.add({
  id: 'make-up', order: 60,
  // Pride lasts an afternoon or so. After that the kettle starts to look lonely.
  may(c, m) {
    const s = c.game.store.state, row = rowsOf(s, m.id)[0], o = row && c.minds.get(row.a === m.id ? row.b : row.a), hours = row ? (s.clock.day * 1440 + s.clock.minute - row.since) / 60 : 0;
    if (!o || hours < 5 || o.asleep || o.chat || o.kind === 'order' || o.actor.held || !o.actor.house) return [];
    if (o.actor.house !== m.actor.house && (m.actor.house !== resident(c, m.id)?.home || !free(c, m, 150) || o.visit || s.clock.minute < 540 || s.clock.minute > 1140)) return [];
    return [{ score: 3 + (hours - 5) * 1.1, go: () => makeUp(c, m, o) }];
  },
});

/** Is this person at a loose end at home, with time before bed or work? */
export function free(c: Ctx, m: Mind, minutes = 0): boolean {
  const s = c.game.store.state, r = resident(c, m.id);
  if (!r || m.id.includes('~') || m.kind === 'order' || m.actor.held || m.asleep || m.chat || m.visit) return false;
  if (!minutes) return true;
  const t = s.clock.minute, [bed, up] = bedtime(c, m);
  // Somebody the player has just been telling what to do stays where they were put for a while.
  if (c.now() - (m.recent.get('order') ?? -1e6) < 90) return false;
  if (within(t, bed, up) || within(t + minutes, bed, up)) return false;
  return !worksDuring(s, m.id, s.clock.day, t - 10, t + minutes + 20);
}
export function worksDuring(s: Readonly<GameState>, id: Id, day: number, from: number, to: number): boolean {
  const job = jobs.find(s.residents[id]?.job ?? '');
  return !!job && job.days.includes(((day % 7) + 7) % 7) && job.from < to && job.to > from;
}

interface Call { who: Id; house: Id; at: number; minutes: number }
const jettyTotal = (minute: number): number => (minute < 390 || minute > 1290 ? 0 : minute < 540 ? 1 : minute < 660 ? 2 : minute < 1110 ? 4 : 2);

export class Street {
  private begun = new Map<string, number>();
  private day = -1; private calls: Call[] = []; private outings = new Map<Id, { day: number; n: number; last: number }>();
  constructor(private c: Ctx) {}
  /** Another save, another day: nobody has been anywhere yet. */
  reset(): void { this.begun.clear(); }

  private out(): number { return [...this.c.minds.values()].filter((m) => !houseOf(this.c, resident(this.c, m.id)?.home ?? null)).length; }
  /** Anyone with a gathering on their hands, and the house it is at. They have enough to do. */
  private busy(): { people: Set<Id>; houses: Set<Id> } {
    const s = this.c.game.store.state, { day, minute } = s.clock, people = new Set<Id>(), houses = new Set<Id>();
    for (const g of this.c.game.services.find('company')?.gatherings() ?? []) {
      if (g.state === 'over' || g.day !== day || minute < g.from - 150 || minute > g.to + 20) continue;
      houses.add(g.house); for (const id of g.coming) people.add(id);
      for (const r of Object.values(s.residents)) if (r.home === g.house) people.add(r.id);
    }
    return { people, houses };
  }
  /** Once a game minute. */
  tick(): void {
    const c = this.c, s = c.game.store.state, { day, minute } = s.clock;
    if (this.day !== day) this.newDay(day);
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
    const busy = this.busy(), wet = isWet(s);
    for (const r of ROUTINES) {
      // A stroll waits for it to stop. Visits do not: that is what umbrellas are for.
      if (wet && FAIR.has(r.act)) continue;
      if (minute < r.from || minute >= r.to || (r.days && !r.days(day)) || (r.when && !r.when(s))) continue;
      const lasting = !!r.when && r.act !== 'stroll', house = r.house(s);
      for (const [i, id] of r.who.entries()) {
        const key = `${r.id}:${id}`;
        // Guests come a little apart, not as a parade.
        if (this.begun.get(key) === day || minute < r.from + 3 + i * 6 || s.facts[`visit.${id}`] || busy.people.has(id) || (busy.houses.has(house) && calling(r.act))) continue;
        // The one the player is steering goes calling only when told to.
        if (id === s.player.active && r.act === 'tea') continue;
        const m = c.minds.get(id);
        if (m && (m.kind === 'order' || m.actor.held || m.asleep || m.chat || m.visit)) continue;
        if (!m && (c.absent(id) || this.out() >= (lasting ? 4 : 2))) continue;
        this.begun.set(key, day);
        if (r.near && !this.feelsNear(r, id, house, day)) continue;
        this.send(id, r, house, r.id);
      }
    }
    for (const k of [...this.calls]) {
      if (minute < k.at) continue;
      if (minute > k.at + 60) { this.calls.splice(this.calls.indexOf(k), 1); continue; }
      const m = c.minds.get(k.who);
      if (busy.people.has(k.who) || busy.houses.has(k.house) || s.facts[`visit.${k.who}`] || !this.roomFor(k.house)) continue;
      if (m ? !free(c, m, k.minutes + 60) : this.out() >= 2 || c.absent(k.who)) continue;
      this.calls.splice(this.calls.indexOf(k), 1);
      this.send(k.who, { id: 'call', who: [k.who], act: 'call', from: 0, to: 1440, house: () => k.house, minutes: k.minutes }, k.house, 'call');
    }
    if (minute % 4 === 0 && !wet) this.amble(busy.people);
    this.passing();
  }
  private closeness(a: Id | undefined, b: Id): number { const s = this.c.game.store.state; return a && s.houses[a] ? this.c.game.services.find('moorings')?.closeness(a, b) ?? 0.5 : 0.5; }
  private feelsNear(r: Routine, id: Id, house: Id, day: number): boolean { return (hash(`${r.id} ${day}`) % 100) / 100 < this.closeness(this.c.game.store.state.residents[id]?.home, house) * 2; }
  /** Three guests are company. Four are a parade. */
  private roomFor(house: Id): boolean { return [...this.c.minds.values()].filter((m) => (m.actor.house === house || m.visit?.house === house) && resident(this.c, m.id)?.home !== house).length < 3; }

  /** Friendships settle overnight, and today's calls are thought of. */
  private newDay(day: number): void {
    const c = this.c, first = this.day < 0;
    this.day = day;
    if (!first) { const met = metOn(c, day - 1); c.game.store.dispatch('sim.write', { apply: (s) => coolOff(s, (a, b) => met.has(pairKey(a, b))) }); }
    this.calls = this.plan(day).filter((k) => !first || k.at > c.game.store.state.clock.minute);
  }
  /** Who will drop in on whom today. It follows from the day, the moorings and who likes whom, so it is much the same after a reload. */
  plan(day: number): Call[] {
    const { store } = this.c.game, s = store.state, rand = rng(s.seed ^ hash(`calls ${day}`)), odaOut = s.facts['oda.home'] === true, out: Call[] = [], gone = new Set<Id>();
    const party = (this.c.game.services.find('company')?.gatherings() ?? []).filter((g) => g.day === day && g.state !== 'over');
    const here = Object.values(s.houses).filter((h) => !h.id.includes('~') && (h.id !== 'oda-house' || odaOut) && Object.values(s.residents).some((r) => r.home === h.id));
    const people = [...new Set([...Object.keys(s.residents), ...Object.keys(PEOPLE)])].filter((id) => !id.includes('~') && id !== s.player.active && (id !== 'oda' || odaOut) && !party.some((g) => g.coming.includes(id)));
    for (const h of here.sort((a, b) => Number(b.id === s.player.house) - Number(a.id === s.player.house))) {
      const mine = h.id === s.player.house, folk = Object.values(s.residents).filter((r) => r.home === h.id);
      const could = people.filter((id) => !gone.has(id) && s.residents[id]?.home !== h.id).map((id) => {
        const r = s.residents[id] ?? PEOPLE[id], near = this.closeness(s.residents[id]?.home, h.id), like = Math.max(0, ...folk.map((f) => likes(s, id, f.id))), love = Math.max(0, ...folk.map((f) => r.bonds[f.id]?.love ?? 0));
        const chatty = this.c.minds.get(id) ? factor(this.c.minds.get(id)!.fx, (f) => f.chatty) : 1;
        return { id, near, w: near ** 1.6 * (0.3 + like / 60 + (love >= 34 ? 1.2 : 0)) * chatty * (folk.some((f) => rowBetween(s, id, f.id)) ? 0.05 : 1) };
      }).filter((p) => p.w > 0.01);
      if (!could.length) continue;
      const busyness = [...could].sort((a, b) => b.near - a.near).slice(0, 3).reduce((n, p, _, l) => n + p.near / l.length, 0);
      // Those with a standing reason to come count towards the day.
      const expected = ROUTINES.filter((r) => calling(r.act) && r.house(s) === h.id && (!r.days || r.days(day)) && (!r.when || r.when(s))).reduce((n, r) => n + r.who.filter((id) => s.residents[id]?.home !== h.id).length, 0);
      const want = Math.min(3, Math.floor((mine ? 0.45 + 1.9 * busyness : 0.2 + busyness) - expected + rand()));
      for (let i = 0; i < want && could.length; i++) {
        let left = rand() * could.reduce((n, p) => n + p.w, 0), k = 0;
        while (k < could.length - 1 && (left -= could[k].w) > 0) k++;
        const [who] = could.splice(k, 1), child = (s.residents[who.id] ?? PEOPLE[who.id]).body.age === 'child';
        const slots = [[600, 690], [840, 960], [960, 1040], ...(child ? [] : [[1120, 1170]])], [from, to] = slots[Math.floor(rand() * slots.length)];
        gone.add(who.id); out.push({ who: who.id, house: h.id, at: Math.round(from + rand() * (to - from)), minutes: Math.round(35 + rand() * 40) });
      }
    }
    return out;
  }
  /** Two people going opposite ways stop for a word, if they like each other and nobody is waiting for them. */
  private passing(): void {
    const c = this.c, s = c.game.store.state, t = c.now();
    const out = [...c.minds.values()].filter((m) => !m.actor.house && m.moving && !m.aside && !m.chat && m.kind === 'auto' && !m.actor.held && !m.id.includes('~') && m.visit?.act !== 'gathering' && !s.facts[`visit.${m.id}`]);
    // Not on top of somebody who is already standing there, or where somebody is about to.
    const book = placesOf(c), kept = PLACES.filter((p) => book.has(p.id));
    const crowded = (m: Mind) => [...c.minds.values()].some((o) => o !== m && !o.actor.house && !o.moving && Math.hypot(o.actor.x - m.actor.x, o.actor.z - m.actor.z) < 0.7) || kept.some((p) => book.has(p.id) !== m.id && Math.hypot(p.x - m.actor.x, p.z - m.actor.z) < 0.7);
    for (const a of out) for (const b of out) {
      if (a.id >= b.id || crowded(a) || crowded(b) || a.aside || b.aside || Math.hypot(a.actor.x - b.actor.x, a.actor.z - b.actor.z) > 2.4 || Math.hypot(a.actor.x - b.actor.x, a.actor.z - b.actor.z) < 0.6 || rowBetween(s, a.id, b.id) || t - (a.recent.get(`pass:${b.id}`) ?? -1e6) < 300) continue;
      a.recent.set(`pass:${b.id}`, t);
      if (c.rand() * 100 > 25 + likes(s, a.id, b.id) * 0.7) continue;
      const talk = { speaker: null as Id | null, over: false }, was = [a.actor.doing, b.actor.doing], names = [a, b].map((m) => resident(c, m.id)?.name ?? 'someone');
      for (const [i, m] of [a, b].entries()) { m.moving = false; m.actor.speed = 0; m.actor.anim = 'idle'; m.actor.doing = `Stopping for a word with ${names[1 - i]}`; }
      const done = () => { talk.over = true; for (const [i, m] of [a, b].entries()) if (m.actor.doing.startsWith('Stopping for')) Object.assign(m.actor, { anim: 'idle', doing: was[i] }); };
      a.aside = (function* (): Script {
        try {
          for (let k = 0; k < 0.7;) { const dt = yield; k += dt; turnTowards(a, angleTo(a.actor, b.actor), dt, 5); }
          const said = pickTopic(c, a, b);
          if (said.tiff) return true;
          for (const m of [a, b]) m.recent.set(`topic:${said.id}`, c.now());
          yield* exchange(c, a, b, said, talk);
          bond(c, a.id, b.id, 1);
          return true;
        } finally { done(); }
      })();
      b.aside = (function* (): Script { for (let k = 0; !talk.over && k < 60;) { const dt = yield; k += dt; turnTowards(b, angleTo(b.actor, a.actor), dt, 5); } return true; })();
    }
  }
  /** Idle feet find the jetty: a sit on the quay, a lean on the rail, or a natter with somebody. */
  private amble(busy: Set<Id>): void {
    const c = this.c, s = c.game.store.state, { day, minute } = s.clock;
    const about = [...c.minds.values()].filter((m) => m.visit?.act?.startsWith('jetty') || (!m.actor.house && !m.id.includes('~') && !m.visit)).length;
    if (about >= jettyTotal(minute) || c.rand() > 0.3) return;
    const idle = [...c.minds.values()].filter((m) => {
      const r = resident(c, m.id), o = this.outings.get(m.id);
      return !!r && m.id !== s.player.active && !busy.has(m.id) && !s.facts[`visit.${m.id}`] && m.actor.house === r.home && r.needs.rest > 32 && free(c, m, 150) && (m.id !== 'oda' || s.facts['oda.home'] === true)
        && !(o && o.day === day && (o.n >= 2 || minute - o.last < 200)) && !this.calls.some((k) => k.who === m.id && k.at - minute < 170 && k.at > minute);
    });
    if (!idle.length) return;
    const m = idle[Math.floor(c.rand() * idle.length)], book = placesOf(c);
    const note = (id: Id) => { const o = this.outings.get(id); this.outings.set(id, { day, n: o?.day === day ? o.n + 1 : 1, last: minute }); };
    // Company first: somebody else at a loose end whom they get on with.
    const pal = idle.filter((o) => o !== m && resident(c, o.id)!.home !== resident(c, m.id)!.home && !rowBetween(s, m.id, o.id)).map((o) => ({ o, w: 10 + likes(s, m.id, o.id) + c.rand() * 50 })).sort((a, b) => b.w - a.w)[0]?.o;
    if (pal && about + 2 <= jettyTotal(minute) && c.rand() < 0.8) {
      const a = nearHome(c, m), b = nearHome(c, pal), p = book.pick('natter', { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, c.rand);
      if (p) {
        const [one, two] = natter(c, m, pal, p);
        for (const [q, script] of [[m, one], [pal, two]] as const) { note(q.id); this.outing(q, script, 'jetty.natter', `Off for a natter with ${resident(c, (q === m ? pal : m).id)!.name}`); }
        return;
      }
    }
    note(m.id);
    const act: Act = m.fx.some((f) => f.likes?.fish) && c.rand() < 0.5 ? 'fish' : c.rand() < 0.55 ? 'bench' : 'rail', minutes = 18 + c.rand() * 25, r: Routine = { id: 'jetty', who: [m.id], act, from: 0, to: 1440, house: home, minutes };
    this.outing(m, act === 'bench' ? bench(c, m, minutes) : act === 'fish' ? fish(c, m, minutes) : lean(c, m, minutes), `jetty.${r.act}`);
  }
  /** Out, and then home again. */
  private outing(m: Mind, script: Script, tag: string, doing = 'Stretching the legs'): void {
    const c = this.c, s = c.game.store.state;
    c.interrupt(m);
    m.actor.doing = doing;
    m.visit = { house: resident(c, m.id)!.home, until: s.clock.day * 1440 + s.clock.minute + 200, act: tag };
    c.start(m, (function* (): Script { try { yield* script; } finally { script.return(false); } yield* goHome(c, m); return true; })());
  }
  send(id: Id, r: Routine, house: Id, tag: string): void {
    const c = this.c, s = c.game.store.state;
    if (!s.houses[house] || !meet(c, id)) return;
    const m = c.minds.get(id) ?? c.appear(id, quayEnd(id));
    if (!m) return;
    m.visit = { house, until: s.clock.day * 1440 + s.clock.minute + r.minutes + (r.act === 'call' ? 90 : 0), act: tag };
    c.start(m, (function* (): Script { const ok = yield* act(c, m, r, house); if (r.minutes === 0 || !ok || JETTY.has(r.act)) yield* goHome(c, m); return true; })());
  }
}
/** Only worth doing in the dry. */
const FAIR = new Set<Act>(['stroll', 'fish', 'water', 'rehearse', 'scamper', 'tale', 'story']);
/** Things that bring somebody aboard. */
const calling = (a: Act): boolean => ['tea', 'cakes', 'hoist', 'story', 'lemon', 'museum', 'party'].includes(a);
const JETTY = new Set<Act>(['bench', 'fish', 'rail', 'round', 'water', 'rehearse', 'scamper']);
