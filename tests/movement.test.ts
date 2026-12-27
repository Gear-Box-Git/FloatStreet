/** How people move, measured frame by frame, the way an eye would catch it: legs that skip, bodies that slide, shake or jump. */
import { Group, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import './support/furnish';
import { createGame } from '@/app/createGame';
import { artSystem } from '@/art';
import { charactersSystem } from '@/characters';
import type { Person } from '@/characters/view';
import { Person as Body } from '@/characters/view';
import { PEOPLE } from '@/content/people/starters';
import { glide } from '@/core/glide';
import { rng } from '@/core/util';
import { simSystem } from '@/sim';
import { straighten } from '@/sim/gangway';
import { turnGap } from '@/sim/mind';
import { harbour } from './support/harbour';
import { play } from './support/play';

/** Frame times: a steady screen, a slow tablet, and one that stutters. */
const FRAMES: Record<string, (r: () => number) => number> = { '60 a second': () => 1 / 60, '15 a second': () => 1 / 15, uneven: (r) => (r() < 0.15 ? 0.09 + r() * 0.01 : 1 / 60 + r() / 30) };
const spot = (p: Person, bone: string): Vector3 => { p.root.updateMatrixWorld(true); return p.bone(bone).getWorldPosition(new Vector3()); };

describe('a body on screen', () => {
  const make = async (id = 'mara') => { const g = await createGame(harbour(), [artSystem]); const p = new Body(g.services.get('art'), PEOPLE[id]); for (let i = 0; i < 30; i++) p.update(1 / 60); return p; };
  it('never skips a step, however the speed wavers', async () => {
    const p = await make(), dt = 1 / 60; p.play('walk'); let most = 0, z = 0, last: Vector3[] | null = null;
    // A long walk first. The further they had gone, the wilder their legs used to jump.
    for (let i = 0; i < 60 * 90; i++) {
      const v = i < 60 * 60 ? 1.05 : 0.65 + 0.4 * Math.sin(i / 9); z += v * dt; p.root.position.z = z; p.setSpeed(v); p.update(dt); if (i < 60 * 60) continue;
      const now = ['footL', 'footR', 'handL', 'handR'].map((b) => spot(p, b)); if (last) now.forEach((w, k) => { most = Math.max(most, w.distanceTo(last![k]) / dt); }); last = now;
    }
    expect(most).toBeLessThan(5);
  });
  it('keeps the foot on the ground still, walking and turning on the spot', async () => {
    for (const [v, turn] of [[0.4, 0], [1.05, 0], [1.6, 0], [0, 2.5], [1.05, 0.8]]) {
      const p = await make(), dt = 1 / 60; let slid = 0, n = 0, h = 0, last: Vector3[] | null = null; p.play('walk');
      for (let i = 0; i < 300; i++) {
        h += turn * dt; p.root.rotation.y = h; p.root.position.x += Math.sin(h) * v * dt; p.root.position.z += Math.cos(h) * v * dt; p.setSpeed(v, turn); p.update(dt); if (i < 90) continue;
        const now = ['footL', 'footR'].map((b) => spot(p, b)); if (last) { slid += Math.min(...now.map((w, k) => Math.hypot(w.x - last![k].x, w.z - last![k].z))) / dt; n++; } last = now;
      }
      expect(slid / n, `${v} m/s turning ${turn}`).toBeLessThan(0.12);
    }
  });
  it('sits down and gets up without a hop', async () => {
    const p = await make(), dt = 1 / 60; let last = spot(p, 'hips').y, most = 0; const watch = (n: number) => { for (let i = 0; i < n; i++) { p.update(dt); const y = spot(p, 'hips').y; most = Math.max(most, Math.abs(y - last) / dt); last = y; } };
    watch(20); p.setSeated(true, 0.45); p.play('sit'); p.root.position.y = 0.45; p.hop(0.45); watch(25); expect(last).toBeGreaterThan(0.5); watch(60); expect(last).toBeLessThan(0.62);
    p.setSeated(false); p.play('idle'); p.root.position.y = 0; p.hop(-0.45); watch(90); expect(last).toBeGreaterThan(0.8); expect(most).toBeLessThan(2);
  });
  it('goes from any movement to any other without a jolt', async () => {
    const p = await make(), anims = ['idle', 'walk', 'talk', 'cook', 'read', 'wave', 'sit', 'drink', 'cheer', 'sad', 'hug', 'think', 'carry', 'work-hands', 'argue'], bones = ['handL', 'handR', 'footL', 'footR', 'head']; let last: Vector3[] | null = null;
    for (const a of anims) for (const b of anims) for (const x of [a, b]) {
      p.play(x); p.setSpeed(x === 'walk' ? 1.05 : 0);
      for (let i = 0; i < 23; i++) { p.update(1 / 30); const now = bones.map((q) => spot(p, q)); if (last) now.forEach((w, k) => expect(w.distanceTo(last![k]), `${bones[k]}, ${a} and ${b}`).toBeLessThan(0.28)); last = now; }
    }
  });
});

describe('following the sim', () => {
  it('moves at an even pace when frames come late', () => {
    const r = rng(3); let at = 0, a = 0;
    for (let i = 0; i < 400; i++) { const dt = FRAMES.uneven(r), b = a + 1.2 * dt, was = at; at = glide(at, a, b, 16, dt); a = b; if (i > 60) expect((at - was) / dt).toBeCloseTo(1.2, 3); }
  });
  it('draws the whole street without legs or bodies jumping', async () => {
    for (const [name, frame] of Object.entries(FRAMES)) {
      const sea = new Group(), houses = new Map<string, { group: Group }>(), house = (id: string) => houses.get(id) ?? houses.set(id, { group: new Group() }).get(id)!, r = rng(5);
      const game = await createGame(harbour(), [artSystem, { id: 'world', init: (g) => g.services.provide('world', { add: (o: Group) => sea.add(o), house, rig: null } as never) }, simSystem, charactersSystem]), cast = game.services.get('characters');
      for (let i = 0; i < 400 && (i < 12 || cast.waiting); i++) { game.tick(0.0001); await new Promise((f) => setTimeout(f, 2)); }
      const was = new Map<string, { house: string | null; at: Vector3[]; v: Vector3[] | null }>(), q = new Quaternion(), jumps: string[] = [];
      for (let t = 0, n = 0; t < 45;) {
        const dt = frame(r); game.tick(dt); t += dt; if (++n % 10 === 0) await Promise.resolve();
        for (const a of game.actors.values()) {
          const p = cast.view(a.id) as Person | undefined; if (!p) continue;
          const y = p.root.rotation.y, c = Math.cos(y), s = Math.sin(y), o = p.root.position, at = ['footL', 'footR', 'hips', 'head'].map((b) => { const w = new Vector3(); p.where(b, w, q); return new Vector3(o.x + w.x * c + w.z * s, o.y + w.y, o.z - w.x * s + w.z * c); }), l = was.get(a.id);
          const v = l?.house === a.house ? at.map((w, k) => w.clone().sub(l.at[k]).divideScalar(dt)) : null;
          if (v) v.forEach((w, k) => { if (w.length() > (k < 2 ? 9 : 4.5)) jumps.push(`${name}: ${a.id} ${['footL', 'footR', 'hips', 'head'][k]} at ${w.length().toFixed(1)} m/s, ${a.doing}`); });
          was.set(a.id, { house: a.house, at, v });
        }
      }
      expect(was.size).toBeGreaterThan(5); expect(jumps).toEqual([]); game.dispose();
    }
  }, 60000);
});

describe('finding their feet', () => {
  /** Watch everyone, and send people into corners, against walls and past each other all the while. */
  const fuss = async (frame: (r: () => number) => number, seconds: number) => {
    const p = await play(harbour()), r = rng(11), faults: string[] = [], was = new Map<string, { x: number; z: number; h: number; hv: number; turned: number; house: string | null; way: number | null; shakes: number[]; backs: number[] }>(); let next = 0;
    for (let t = 0, n = 0; t < seconds;) {
      const dt = frame(r); p.game.tick(dt); t += dt; if (++n % 5 === 0) await Promise.resolve();
      if (t > next) {
        next = t + 1.5; const all = [...p.game.actors.values()].filter((a) => a.house), a = all[Math.floor(r() * all.length)], h = p.s.houses[a.house!], side = Math.floor(r() * 5), u = r() * h.raft.w, w = r() * h.raft.d, edge = r() * 0.3;
        const items = Object.values(h.items).filter((i) => i.at.kind === 'deck'), it = items[Math.floor(r() * items.length)];
        void p.sim.goTo(a.id, h.id, side === 0 ? { x: edge, y: 0, z: w } : side === 1 ? { x: h.raft.w - edge, y: 0, z: w } : side === 2 ? { x: u, y: 0, z: edge } : side === 3 || !it ? { x: u, y: 0, z: h.raft.d - edge } : { x: it.x, y: 0, z: it.z });
      }
      for (const a of p.game.actors.values()) {
        const o = was.get(a.id); if (!o || o.house !== a.house) { was.set(a.id, { x: a.x, z: a.z, h: a.heading, hv: 0, turned: 0, house: a.house, way: null, shakes: [], backs: [] }); continue; }
        const dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz), hv = turnGap(o.h, a.heading) / dt, say = (what: string) => faults.push(`${t.toFixed(1)} ${a.id} ${what} at ${a.house} ${a.x.toFixed(2)},${a.z.toFixed(2)}: ${a.doing}`);
        if (d > Math.max(0.12, 4 * dt)) say(`jumped ${d.toFixed(2)}`);
        if (Math.abs(hv) > 1.5) { if (t - o.turned < 0.25 && Math.sign(hv) !== Math.sign(o.hv)) { o.shakes = [...o.shakes.filter((s) => t - s < 1), t]; if (o.shakes.length > 2) say('is shaking'); } o.hv = hv; o.turned = t; }
        if (d > 0.002) {
          const way = Math.atan2(dx, dz); if (o.way !== null && Math.abs(turnGap(o.way, way)) > 2) { o.backs = [...o.backs.filter((s) => t - s < 1), t]; if (o.backs.length > 2) say('is going to and fro'); } o.way = way;
          if (a.speed > 0.15 && Math.abs(turnGap(a.heading, way)) > 2.2) say('walks backwards');
        }
        Object.assign(o, { x: a.x, z: a.z, h: a.heading });
      }
    }
    return faults;
  };
  for (const [name, frame] of Object.entries(FRAMES)) it(`nobody shakes, slides or jumps at an edge, ${name}`, async () => { expect(await fuss(frame, 400)).toEqual([]); }, 60000);
  it('sits up before getting out of bed, even when called away', async () => {
    const p = await play(harbour()), h = p.s.houses.home, bed = Object.values(h.items).find((i) => /bed/.test(i.def))!, a = p.game.actors.get('mara')!;
    void p.sim.use('mara', bed.id, 'side0'); expect(await p.run(60, () => a.anim === 'sleep')).toBe(true);
    const lay = { x: a.x, z: a.z }; void p.sim.goTo('mara', 'home', { x: 1, y: 0, z: 9.5 }); let sat = 0;
    for (let i = 0; i < 90 && Math.hypot(a.x - lay.x, a.z - lay.z) < 0.02; i++) { p.game.tick(1 / 30); if (a.anim === 'sit-stretch') sat += 1 / 30; }
    expect(sat).toBeGreaterThan(0.7); expect(await p.run(60, () => Math.hypot(a.x - 1, a.z - 9.5) < 0.4)).toBe(true);
  }, 60000);
  it('leaves out a corner that is a step behind', () => {
    expect(straighten([{ x: 0, z: 0 }, { x: 0.9, z: 0 }, { x: -4, z: 0 }])).toHaveLength(2); expect(straighten([{ x: 0, z: 0 }, { x: 5, z: 0 }, { x: 5, z: 5 }])).toHaveLength(3); expect(straighten([{ x: 0, z: 0 }, { x: 5, z: 0 }, { x: 0, z: 0 }])).toHaveLength(3);
  });
});
