import { describe, expect, it } from 'vitest';
import { newGame } from '@/app/newGame';
import { deriveLayout, houseToRoom, roomToHouse, turnSide } from '@/build/layout';
import { makeRoom } from '@/build/rooms';
import { defineCommand, reject, Store } from '@/core/store';
import type { Turn } from '@/core/types';
import { rooms } from '@/data/defs';

declare module '@/core/store' { interface CommandMap { 'test.shells': { add: number } } }
defineCommand('test.shells', { undo: true }, (s, a) => (a.add < 0 ? reject('no') : void (s.shells += a.add)));

describe('store', () => {
  it('undoes, redoes and refuses', () => {
    const st = new Store(newGame());
    st.dispatch('test.shells', { add: 5 }); st.dispatch('test.shells', { add: 5 });
    st.dispatch('sim.write', { apply: (s) => { s.clock.minute = 700; } });
    expect(st.state.shells).toBe(1250);
    st.undo(); expect(st.state.shells).toBe(1245); expect(st.state.clock.minute).toBe(700);
    st.redo(); expect(st.state.shells).toBe(1250);
    expect(st.dispatch('test.shells', { add: -1 })).toEqual({ ok: false, reason: 'no' });
  });
  it('merges drags into one step', () => {
    const st = new Store(newGame());
    for (let i = 0; i < 4; i++) st.dispatch('test.shells', { add: 1 }, { merge: 'drag' });
    st.undo(); expect(st.state.shells).toBe(1240); expect(st.canUndo).toBe(false);
  });
});

describe('layout', () => {
  it('turns points and sides the same way', () => {
    const { room } = makeRoom('living', { x: 3, z: 2 }, false), def = rooms.get('living');
    for (const rot of [0, 1, 2, 3] as Turn[]) {
      const r = { ...room, rot }, back = houseToRoom(r, ...(Object.values(roomToHouse(r, 1, 3)).slice(0, 2) as [number, number]));
      expect(back.x).toBeCloseTo(1); expect(back.z).toBeCloseTo(3);
      const mid = roomToHouse(r, def.w / 2, 0), w = rot % 2 ? def.d : def.w, d = rot % 2 ? def.w : def.d;
      const side = turnSide('n', rot);
      if (side === 'n') expect(mid.z).toBe(2); if (side === 's') expect(mid.z).toBe(2 + d);
      if (side === 'w') expect(mid.x).toBe(3); if (side === 'e') expect(mid.x).toBe(3 + w);
    }
  });
  it('joins the starter house into one home with a front door', () => {
    const l = deriveLayout(newGame().houses.home);
    expect(l.walls.some((w) => w.kind === 'open')).toBe(true);
    expect(l.walls.flatMap((w) => w.openings).filter((o) => o.def === 'arch').length).toBe(2);
    expect(l.walls.filter((w) => !w.other).flatMap((w) => w.openings).some((o) => o.kind === 'door')).toBe(true);
  });
});
