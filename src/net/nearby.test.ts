/** Finding each other on one Wi-Fi, with a pretend radio in place of Android's and pretend lines in place of the browser's. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { World, type Player } from '../../tests/support/net';
import type { Link } from './link';
import { Nearby } from './nearby';
import type { Radio } from './radio';

const fake = vi.hoisted(() => ({ guest: null as unknown, host: null as unknown, answers: 0, broken: false, stall: false }));
vi.mock('./rtc', () => ({
  canConnect: () => true,
  makeInvitation: async () => ({ code: 'offer', cancel() {}, accept: () => (fake.stall ? new Promise(() => {}) : Promise.resolve(fake.guest)) }),
  answerInvitation: async () => { if (fake.broken) throw new Error('nonsense'); fake.answers++; return { reply: 'answer', cancel() {}, link: fake.stall ? new Promise(() => {}) : Promise.resolve(fake.host) }; },
}));

/** The air both devices share. */
class Air {
  hosts = new Map<string, FakeRadio>(); radios: FakeRadio[] = []; n = 0;
  /** Calls that nobody ever answers, as Android does about a device that has just gone. */
  dead = false;
}
class FakeRadio implements Radio {
  yes = true; asked = 0; opened: string | null = null; closed = 0; looking = false; answers: string[] = [];
  private fns = new Map<string, (x: never) => void>(); private waiting = new Map<string, (r: string) => void>();
  constructor(private air: Air, readonly at: string) { air.radios.push(this); }
  async allow(ask: boolean) { if (ask) this.asked++; return this.yes; }
  async here() { return null; }
  async open(name: string) { this.opened = name; this.air.hosts.set(name, this); for (const r of this.air.radios) if (r.looking) r.tell('found', { id: name, name }); }
  async close() { this.closed++; if (this.opened) { this.air.hosts.delete(this.opened); for (const r of this.air.radios) r.tell('gone', { id: this.opened, name: '' }); this.opened = null; } }
  async look() { this.looking = true; for (const name of this.air.hosts.keys()) this.tell('found', { id: name, name }); }
  async stopLooking() { this.looking = false; }
  call(id: string, code: string) { return new Promise<{ reply: string; from: string }>((ok) => { if (!this.air.dead) this.air.hosts.get(id)!.ring(this.at, code, (reply) => ok({ reply, from: '' })); }); }
  ring(from: string, code: string, ok: (r: string) => void) { const call = `c${++this.air.n}`; this.waiting.set(call, ok); this.tell('call', { call, code, from }); }
  async answer(call: string, reply: string) { this.answers.push(reply); this.waiting.get(call)?.(reply); }
  on(e: string, fn: (x: never) => void) { this.fns.set(e, fn); return () => void this.fns.delete(e); }
  tell(e: string, x: unknown) { this.fns.get(e)?.(x as never); }
}
const equip = (p: Player, air: Air, at: string): FakeRadio => {
  const r = new FakeRadio(air, at), f = p.friends as unknown as { nearby: Nearby; changed(): void };
  f.nearby = new Nearby(p.game, p.friends, r, () => f.changed());
  return r;
};
/** Ann has her jetty open and Bo is looking. */
async function street() {
  const w = new World(), air = new Air(), [ann] = await w.party('Ann'), bo = await w.player('Bo');
  const a = equip(ann, air, 'ann'), b = equip(bo, air, 'bo'), lines = () => { [fake.guest, fake.host] = w.line(); };
  lines(); ann.friends.nearby.welcome(true); bo.friends.nearby.look(true); await w.run(0.5);
  return { w, air, ann, bo, a, b, lines };
}
const caller = (p: Player) => p.friends.knocks()[0].id;
const outcome = (p: Promise<void>) => { const o = { is: 'waiting' }; p.then(() => { o.is = 'in'; }, (e: Error) => { o.is = e.message; }); return o; };
beforeEach(() => { fake.answers = 0; fake.broken = fake.stall = false; });

describe('nearby', () => {
  it('a guest who is looking sees the jetty open, knocks and is let in', async () => {
    const { w, ann, bo } = await street();
    expect(bo.friends.nearby.list()).toEqual([{ id: 'Ann', name: 'Ann' }]);
    const o = outcome(bo.friends.nearby.moor('Ann').moored); await w.run(1);
    expect(ann.friends.knocks()).toHaveLength(1); expect(o.is).toBe('waiting');
    ann.friends.letIn(caller(ann), true); await w.run(1);
    expect(o.is).toBe('in'); expect(bo.friends.state).toBe('moored');
  });
  it('clears away a jetty that a page before this one left showing', async () => {
    const { a, b } = await street();
    expect(a.closed).toBeGreaterThan(0); expect(b.closed).toBeGreaterThan(0);
  });
  it('a no is a no for a minute, even to someone who keeps knocking', async () => {
    const { w, ann, bo, a, lines } = await street();
    const o = outcome(bo.friends.nearby.moor('Ann').moored); await w.run(1);
    ann.friends.letIn(caller(ann), false); await w.run(1);
    expect(o.is).toMatch(/not taking visitors/); expect(bo.friends.state).toBe('alone');
    lines(); const again = outcome(bo.friends.nearby.moor('Ann').moored); await w.run(1);
    expect(again.is).toMatch(/cannot take visitors just now/); expect(ann.friends.knocks()).toEqual([]); expect(a.answers.at(-1)).toBe('');
  });
  it('one device cannot fill the gangway, and four is the most that wait', async () => {
    const { w, ann, a } = await street(), replies: string[] = [], ring = (from: string) => { fake.host = w.line()[1]; a.ring(from, 'offer', (r) => replies.push(r)); };
    ring('same'); await w.run(0.5); for (let i = 0; i < 4; i++) ring('same');
    await w.run(0.5); expect(replies.filter(Boolean)).toHaveLength(1);
    for (const from of ['b', 'c', 'd', 'e', 'f']) { ring(from); await w.run(0.2); }
    expect(replies.filter(Boolean)).toHaveLength(4); expect(fake.answers).toBe(4);
    // They never said hello, so after a while there is room again.
    await w.run(20, 0.1); ring('g'); await w.run(0.5);
    expect(replies.filter(Boolean)).toHaveLength(5); expect(ann.friends.knocks()).toEqual([]);
  });
  it('a caller always gets an answer, even to nonsense', async () => {
    const { w, a } = await street(), replies: string[] = []; fake.broken = true;
    a.ring('odd', 'rubbish', (r) => replies.push(r)); await w.run(0.5);
    expect(replies).toEqual(['']);
  });
  it('a knock can be called off before and after it is heard', async () => {
    const { w, ann, bo, lines } = await street();
    const early = bo.friends.nearby.moor('Ann'), o = outcome(early.moored); early.cancel(); await w.run(1);
    expect(o.is).toBe('Cancelled.'); expect(bo.friends.state).toBe('alone');
    lines(); const k = bo.friends.nearby.moor('Ann'), p = outcome(k.moored); await w.run(1);
    expect(bo.friends.state).toBe('waiting'); k.cancel(); await w.run(1);
    expect(p.is).toBe('Cancelled.'); expect(bo.friends.state).toBe('alone'); expect(ann.friends.knocks()).toEqual([]);
  });
  it('a guest who gave up before the line was up can knock again at once', async () => {
    const { w, ann, bo, lines } = await street(); fake.stall = true;
    const k = bo.friends.nearby.moor('Ann'); await w.run(0.5); k.cancel();
    fake.stall = false; lines(); const o = outcome(bo.friends.nearby.moor('Ann').moored); await w.run(1);
    expect(ann.friends.knocks()).toHaveLength(1); ann.friends.letIn(caller(ann), true); await w.run(1); expect(o.is).toBe('in');
  });
  it('gives up on a device that never answers', async () => {
    const { w, air, bo } = await street(); air.dead = true;
    vi.useFakeTimers();
    try { const o = outcome(bo.friends.nearby.moor('Ann').moored); await vi.advanceTimersByTimeAsync(31_000); expect(o.is).toMatch(/did not answer/); } finally { vi.useRealTimers(); }
    await w.run(0.2); expect(bo.friends.state).toBe('alone');
  });
  it('asks Android only when the player does, and picks up where it was after a yes', async () => {
    const w = new World(), air = new Air(), [ann] = await w.party('Ann'), a = equip(ann, air, 'ann'); a.yes = false;
    ann.friends.nearby.welcome(true); await w.run(0.5); ann.friends.setDoor(false); await w.run(0.5);
    expect(a.asked).toBe(0); expect(ann.friends.nearby.blocked).toBe(true); expect(ann.friends.nearby.welcoming).toBe(false);
    a.yes = true; ann.friends.woke(); await w.run(0.5);
    expect(a.asked).toBe(0); expect(a.opened).toBe('Ann'); expect(ann.friends.nearby.welcoming).toBe(true);
  });
  it('a full jetty is not on the list, unless one of its own is trying to get back', async () => {
    const { w, ann, a } = await street(), more = await Promise.all(['C', 'D', 'E'].map((n) => w.player(n)));
    for (const p of more) await p.joinTo(ann);
    await w.run(0.5); expect(a.opened).toBe(null); await expect(ann.friends.invite()).rejects.toThrow(/full/);
    (more[0].line as unknown as Link).close(); await w.run(0.5);
    expect(a.opened).toBe('Ann'); await expect(ann.friends.invite()).resolves.toBeDefined();
  });
  it('says so when Android stops looking, and can look again', async () => {
    const { w, bo, b } = await street(), n = bo.friends.nearby; b.tell('failed', { what: 'look' }); await w.run(0.2);
    expect(n.stuck).toBe(true); expect(b.looking).toBe(false);
    n.look(true); await w.run(0.2); expect(n.stuck).toBe(false); expect(n.list()).toHaveLength(1);
  });
  it('is not seen before there is a jetty', async () => {
    const w = new World(), bo = await w.player('Bo'); equip(bo, new Air(), 'bo'); bo.friends.nearby.welcome(true); await w.run(0.2);
    expect(bo.friends.nearby.welcoming).toBe(false);
  });
  it('says so when Android stops showing the jetty', async () => {
    const { w, ann, a } = await street(); a.tell('failed', { what: 'open' }); await w.run(0.2);
    expect(ann.friends.nearby.welcoming).toBe(false); expect(a.opened).toBe(null);
    ann.friends.nearby.welcome(true); await w.run(0.2); expect(ann.friends.nearby.welcoming).toBe(true);
  });
});
