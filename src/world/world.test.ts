import { Group, Mesh, BoxGeometry, MeshBasicMaterial, Ray, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { BERTHS, GANGWAY_W, HARBOUR, MAX_RAFT, WALKWAYS, berthOrigin, berthRect, isLocked, largest, mooring } from './berths';
import { jettyRoute } from '@/sim/gangway';
import type { GestureHandler, Hit } from './contracts';
import { daylightAt, followMinute } from './daylight';
import { Gestures, HOLD_MS } from './gestures';
import { pickAlong } from './picking';
import { FrameWatch, LADDER, Pace, stepFor } from './quality';
import { Rig, fitBox } from './rig';

const project = (rig: Rig, p: Vector3, w: number, h: number) => { const q = p.clone().project(rig.camera); return { x: (q.x + 1) / 2 * w, y: (1 - q.y) / 2 * h }; };

describe('berths', () => {
  const apart = (a: { x0: number; z0: number; x1: number; z1: number }, b: typeof a) => a.x1 <= b.x0 || b.x1 <= a.x0 || a.z1 <= b.z0 || b.z1 <= a.z0;
  const all = Object.values(BERTHS), water = all.map((b) => berthRect(b, largest(b)));
  it('keeps the first eight moorings where they were, and four sites with a mooring opposite each', () => {
    expect(Object.keys(BERTHS).slice(0, 8)).toEqual(['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8']);
    expect(BERTHS.b1.jetty).toEqual({ x: 0, z: -1.3 }); expect([BERTHS.b6.x, BERTHS.b7.x, BERTHS.b8.x]).toEqual([-32, -13, 6]);
    for (const [site, side] of [['p1', 'boathouse-side'], ['p2', 'light-side'], ['p3', 'barge-side'], ['p4', 'landing-side']]) {
      expect(BERTHS[site].site).toBe(true); expect(BERTHS[side].jetty.z).toBe(BERTHS[site].jetty.z);
      expect(isLocked(BERTHS[side], {})).toBe(true); expect(isLocked(BERTHS[side], { [`berth:${side}`]: true })).toBe(false);
    }
  });
  it('lets the largest rafts lie everywhere without touching each other, a jetty or the way ashore', () => {
    water.forEach((a, i) => {
      water.slice(i + 1).forEach((b, j) => expect(apart(a, b), `${all[i].id} and ${all[i + 1 + j].id}`).toBe(true));
      for (const w of WALKWAYS) expect(apart(a, w), `${all[i].id} and ${w.id}`).toBe(true);
    });
  });
  it('keeps four moorings together for friends, where every device looks for them', () => {
    expect(['f1', 'f2', 'f3', 'f4'].map((id) => [BERTHS[id].jetty.x, +BERTHS[id].jetty.z.toFixed(1)])).toEqual([[42.5, -9.3], [46.5, -9.3], [42.5, -31.3], [46.5, -31.3]]);
  });
  it('is all inside the water the camera may wander over', () => {
    for (const r of [...water, ...WALKWAYS]) { expect(r.x0).toBeGreaterThanOrEqual(HARBOUR.x0); expect(r.z0).toBeGreaterThanOrEqual(HARBOUR.z0); expect(r.x1).toBeLessThanOrEqual(HARBOUR.x1); expect(r.z1).toBeLessThanOrEqual(HARBOUR.z1); }
  });
  it('can be walked and wheeled from any mooring to any other without leaving the planks', () => {
    // A wheelchair needs 0.9 m clear, so half of that to each side must be planks too.
    const half = 0.45, planks = [...WALKWAYS.map((w) => ({ x0: w.x0, z0: w.z0, x1: w.x1, z1: w.z1 })), ...all.map((b) => (b.edge === 's' ? { x0: b.x - GANGWAY_W / 2, x1: b.x + GANGWAY_W / 2, z0: b.z - 0.5, z1: b.jetty.z } : { x0: Math.min(b.x, b.jetty.x) - 0.5, x1: Math.max(b.x, b.jetty.x) + 0.5, z0: b.z - GANGWAY_W / 2, z1: b.z + GANGWAY_W / 2 }))];
    const dry = (x: number, z: number) => planks.some((p) => x >= p.x0 - 1e-6 && x <= p.x1 + 1e-6 && z >= p.z0 - 1e-6 && z <= p.z1 + 1e-6);
    for (const a of all) for (const b of all) if (a !== b) {
      const way = jettyRoute(a, b);
      expect(new Set(way.map((p) => p.y)).size).toBe(1);
      way.slice(1).forEach((q, i) => {
        const p = way[i], len = Math.hypot(q.x - p.x, q.z - p.z), nx = -(q.z - p.z) / len, nz = (q.x - p.x) / len;
        for (let t = 0; t <= len; t += 0.4) for (const s of [-half, 0, half]) { const x = p.x + ((q.x - p.x) * t) / len + nx * s, z = p.z + ((q.z - p.z) * t) / len + nz * s; expect(dry(x, z), `${a.id} to ${b.id} at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true); }
      });
    }
  });
  it('moors every size of raft at the same gangway', () => {
    for (const b of Object.values(BERTHS)) for (const raft of [{ w: 8, d: 7 }, { w: 13, d: 12 }, MAX_RAFT]) {
      const o = berthOrigin(b, raft), m = mooring(b, raft);
      expect(o.x + m.x).toBeCloseTo(b.x); expect(o.z + m.z).toBeCloseTo(b.z);
      expect(Math.hypot(b.x - b.jetty.x, b.z - b.jetty.z)).toBeCloseTo(2.2);
    }
  });
});

describe('daylight', () => {
  it('is bright at noon, dark at midnight and never jumps', () => {
    expect(daylightAt(720).night).toBe(0); expect(daylightAt(0).night).toBe(1);
    let last = daylightAt(0);
    for (let m = 1; m <= 1440; m++) {
      const d = daylightAt(m);
      expect(Math.abs(d.night - last.night)).toBeLessThan(0.03);
      expect(d.sunDir.y).toBeGreaterThan(0);
      // The light may only change sides while it is nearly out.
      if (d.sunDir.distanceTo(last.sunDir) > 0.1) expect(d.sunPower).toBeLessThan(0.08);
      last = d;
    }
  });
  it('sweeps the short way to a new hour', () => {
    let m = 1430; for (let i = 0; i < 200; i++) m = followMinute(m, 10, 1 / 30);
    expect(m).toBeCloseTo(10, 0);
    expect(followMinute(1430, 10, 1 / 30)).toBeGreaterThan(1430);
  });
});

describe('quality', () => {
  it('draws at 60 while used and 30 while left alone, whatever the screen does', () => {
    const drawn = (p: Pace, hz: number, seconds: number) => { let n = 0; for (let i = 0; i < hz * seconds; i++) if (p.due(1 / hz)) n++; return n / seconds; };
    for (const hz of [60, 120]) {
      const p = new Pace(); expect(drawn(p, hz, 4)).toBeCloseTo(60, -1);
      drawn(p, hz, 2); expect(drawn(p, hz, 4)).toBeCloseTo(30, -1);
      p.stir(); expect(drawn(p, hz, 4)).toBeCloseTo(60, -1);
    }
  });
  it('steps down only after a sustained slow spell', () => {
    const w = new FrameWatch(); let hits = 0;
    for (let i = 0; i < 600; i++) if (w.sample(17)) hits++;
    expect(hits).toBe(0);
    for (let i = 0; i < 5; i++) w.sample(900);
    expect(w.sample(17)).toBe(false);
    for (let i = 0; i < 160 && !hits; i++) if (w.sample(40)) hits++;
    expect(hits).toBe(1);
    expect(LADDER[stepFor('low')].quality).toBe('low');
  });
});

describe('camera', () => {
  const corners = (c: number[], s: number[]) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new Vector3(c[0] + (i & 1 ? 0.5 : -0.5) * s[0], c[1] + (i & 2 ? 0.5 : -0.5) * s[1], c[2] + (i & 4 ? 0.5 : -0.5) * s[2]));
  it.each([[1280, 800, { top: 90, right: 20, bottom: 260, left: 300 }], [412, 892, { top: 70, right: 0, bottom: 440, left: 0 }], [892, 412, { top: 0, right: 320, bottom: 0, left: 0 }]])('keeps a framed box inside the free part of a %ix%i screen', (w, h, insets) => {
    const rig = new Rig(); rig.resize(w, h); rig.setInsets(insets);
    const c: [number, number, number] = [-8, 1.5, -6], s: [number, number, number] = [13, 3, 12];
    void rig.frame(c, s, { seconds: 0 });
    const p = corners(c, s).map((q) => project(rig, q, w, h)), xs = p.map((q) => q.x), ys = p.map((q) => q.y);
    expect(Math.min(...xs)).toBeGreaterThan(insets.left); expect(Math.max(...xs)).toBeLessThan(w - insets.right);
    expect(Math.min(...ys)).toBeGreaterThan(insets.top); expect(Math.max(...ys)).toBeLessThan(h - insets.bottom);
    // And it fills that space one way or the other.
    expect(Math.max((Math.max(...xs) - Math.min(...xs)) / (w - insets.left - insets.right), (Math.max(...ys) - Math.min(...ys)) / (h - insets.top - insets.bottom))).toBeGreaterThan(0.85);
  });
  it('frames again when the tablet turns, until the player takes over', () => {
    const rig = new Rig(); rig.resize(1280, 800); void rig.frame([0, 1, 0], [13, 3, 12], { seconds: 0 });
    const wide = rig.shot.distance; rig.resize(800, 1280); expect(rig.shot.distance).toBeGreaterThan(wide);
    rig.grab(); const kept = rig.shot.distance; rig.resize(1280, 800); expect(rig.shot.distance).toBe(kept);
  });
  it('keeps the ground under the finger while panning and pinching', () => {
    const rig = new Rig(); rig.resize(1280, 800); rig.setInsets({ top: 0, right: 300, bottom: 0, left: 0 }); for (let i = 0; i < 90; i++) rig.update(1 / 30);
    const p = rig.ground(400, 500); rig.pan(400, 500, 620, 420);
    let q = project(rig, p, 1280, 800); expect(q.x).toBeCloseTo(620, 0); expect(q.y).toBeCloseTo(420, 0);
    rig.zoomTurn(620, 420, 1.4, 0.3); q = project(rig, p, 1280, 800); expect(q.x).toBeCloseTo(620, 0); expect(q.y).toBeCloseTo(420, 0);
  });
  it('arrives, lets go of waiters, and respects limits', async () => {
    const rig = new Rig(); let done = 0;
    const a = rig.go({ target: [5, 0, 5], distance: 500 }, 1).then(() => done++);
    for (let i = 0; i < 40; i++) rig.update(1 / 30);
    await a; expect(done).toBe(1); expect(rig.shot.distance).toBe(rig.limits.maxDistance);
    const b = rig.go({ yaw: 1 }, 5).then(() => done++); rig.grab(); await b; expect(done).toBe(2);
    rig.bounds = { x0: -1, z0: -1, x1: 1, z1: 1 }; rig.fling(600, 400, 4000, 0); for (let i = 0; i < 60; i++) rig.update(1 / 30);
    expect(Math.abs(rig.shot.target[0])).toBeLessThanOrEqual(1);
  });
  it('fits tighter boxes closer', () => { expect(fitBox([0, 0, 0], [2, 2, 2], 0.3, 0.6, 0.4, 0.25).distance).toBeLessThan(fitBox([0, 0, 0], [6, 2, 6], 0.3, 0.6, 0.4, 0.25).distance); });
});

describe('gestures', () => {
  const setup = (...list: GestureHandler[]) => {
    const cam = { free: true, still: vi.fn(), grab: vi.fn(), pan: vi.fn(), zoomTurn: vi.fn(), orbit: vi.fn(), fling: vi.fn(), spin: vi.fn() };
    const hit: Hit = { kind: 'item', id: 'sofa', point: new Vector3() };
    return { cam, g: new Gestures(cam, () => hit, () => [...list].sort((a, b) => b.priority - a.priority)) };
  };
  it('taps once, through the highest handler that wants it', () => {
    const low = { priority: 0, tap: vi.fn(() => true) }, high = { priority: 10, tap: vi.fn(() => true) }, { g, cam } = setup(low, high);
    g.down(1, 100, 100, 0, 'touch'); g.move(1, 106, 103, 50); g.up(1, 120);
    expect(high.tap).toHaveBeenCalledOnce(); expect(low.tap).not.toHaveBeenCalled(); expect(cam.pan).not.toHaveBeenCalled(); expect(cam.grab).not.toHaveBeenCalled();
  });
  it('gives a drag to its owner and keeps the camera still, even with a stray finger', () => {
    const h = { priority: 10, down: vi.fn(() => true), move: vi.fn(), up: vi.fn(), tap: vi.fn(), cancel: vi.fn() }, { g, cam } = setup(h);
    g.down(1, 100, 100, 0, 'touch'); g.move(1, 104, 100, 10); expect(h.move).not.toHaveBeenCalled();
    g.move(1, 140, 100, 20); g.down(2, 300, 300, 30, 'touch'); g.move(2, 330, 330, 40); g.move(1, 150, 100, 50); g.up(2, 60); g.up(1, 70);
    expect(h.move).toHaveBeenCalledTimes(2); expect(h.up).toHaveBeenCalledOnce(); expect(h.tap).not.toHaveBeenCalled(); expect(h.cancel).not.toHaveBeenCalled();
    expect(cam.pan).not.toHaveBeenCalled(); expect(cam.zoomTurn).not.toHaveBeenCalled(); expect(g.busy).toBe(false);
  });
  it('holds after 450 ms, then the holder owns the drag and no tap follows', () => {
    const a = { priority: 20, down: vi.fn(() => true), cancel: vi.fn() }, b = { priority: 10, hold: vi.fn(() => true), move: vi.fn(), up: vi.fn(), tap: vi.fn() }, { g } = setup(a, b);
    g.down(1, 10, 10, 0, 'touch'); g.tick(HOLD_MS - 1); expect(b.hold).not.toHaveBeenCalled();
    g.tick(HOLD_MS); g.tick(HOLD_MS + 50); expect(b.hold).toHaveBeenCalledOnce(); expect(a.cancel).toHaveBeenCalledOnce();
    g.move(1, 60, 10, 600); g.up(1, 700); expect(b.move).toHaveBeenCalledOnce(); expect(b.up).toHaveBeenCalledOnce(); expect(b.tap).not.toHaveBeenCalled();
  });
  it('pans with inertia, but not after a rest', () => {
    const { g, cam } = setup();
    for (const rest of [0, 200]) { g.down(1, 0, 0, 0, 'touch'); for (let i = 1; i < 10; i++) g.move(1, i * 20, 0, i * 16); g.up(1, 9 * 16 + 5 + rest); }
    expect(cam.pan).toHaveBeenCalled(); expect(cam.fling.mock.calls[0][2]).toBeGreaterThan(800); expect(cam.fling.mock.calls[1][2]).toBe(0);
  });
  it('tells a pinch from a two-finger turn, and carries on panning with the finger left', () => {
    const { g, cam } = setup();
    g.down(1, 100, 200, 0, 'touch'); g.down(2, 200, 200, 5, 'touch');
    for (let i = 1; i < 8; i++) { g.move(1, 100 - i * 6, 200, i * 16); g.move(2, 200 + i * 6, 200, i * 16 + 1); }
    expect(cam.zoomTurn).toHaveBeenCalled(); expect(cam.orbit).not.toHaveBeenCalled();
    g.up(2, 140); g.move(1, 58, 230, 150); g.move(1, 58, 260, 166); expect(cam.pan).toHaveBeenLastCalledWith(58, 230, 58, 260); g.up(1, 300);
    cam.zoomTurn.mockClear();
    g.down(1, 100, 200, 400, 'touch'); g.down(2, 200, 200, 405, 'touch');
    for (let i = 1; i < 10; i++) { g.move(1, 100, 200 + i * 6, 400 + i * 16); g.move(2, 200, 200 + i * 6, 401 + i * 16); }
    expect(cam.orbit).toHaveBeenCalled(); expect(cam.zoomTurn).not.toHaveBeenCalled();
  });
  it('does nothing to the camera during a cutscene', () => {
    const { g, cam } = setup(); cam.free = false;
    g.down(1, 0, 0, 0, 'touch'); g.move(1, 50, 0, 16); g.move(1, 90, 0, 32); g.up(1, 40);
    expect(cam.pan).not.toHaveBeenCalled(); expect(cam.fling).not.toHaveBeenCalled(); expect(cam.grab).not.toHaveBeenCalled();
  });
});

describe('picking', () => {
  const box = (z: number, pick?: object) => { const m = new Mesh(new BoxGeometry(2, 2, 0.2), new MeshBasicMaterial()); m.position.z = z; if (pick) m.userData.pick = pick; return m; };
  const ray = new Ray(new Vector3(0, 0, 10), new Vector3(0, 0, -1));
  it('takes the nearest visible thing and says whose house it is in', () => {
    const house = new Group(); house.userData.house = 'home';
    const wall = box(2, { kind: 'wall', id: 'w' }), sofa = box(0, { kind: 'item', id: 's', room: 'r' }); house.add(wall, sofa); house.updateMatrixWorld(true);
    expect(pickAlong(ray, [house])).toMatchObject({ house: 'home', tag: { kind: 'wall' } });
    wall.visible = false; expect(pickAlong(ray, [house])).toMatchObject({ tag: { kind: 'item', id: 's', room: 'r' } });
    sofa.userData = { pickAt: (i: { faceIndex: number }) => ({ kind: 'item', id: `f${i.faceIndex >= 0}` }) };
    expect(pickAlong(ray, [house])!.tag.id).toBe('ftrue');
  });
  it('finds people by their shape, not their triangles, and not through walls', () => {
    const who = new Group(); who.userData.pick = { kind: 'actor', id: 'mara' }; who.position.set(0.2, -1, 0); const wall = box(3, { kind: 'wall', id: 'w' }), root = new Group(); root.add(who); root.updateMatrixWorld(true); wall.updateMatrixWorld(true);
    expect(pickAlong(ray, [root])).toMatchObject({ tag: { kind: 'actor', id: 'mara' } });
    expect(pickAlong(ray, [root, wall])).toMatchObject({ tag: { kind: 'wall' } });
    who.position.x = 0.5; root.updateMatrixWorld(true); expect(pickAlong(ray, [root])).toBeNull(); expect(pickAlong(ray, [root], 0.06)).not.toBeNull();
  });
});
