import { describe, expect, it } from 'vitest';
import { Cells, cornersOf, coverRects, edgesOf, insetAt, rectMinus } from './cells';

const L = new Cells([{ x: 1, z: 1, w: 4, d: 8 }, { x: 5, z: 5, w: 5, d: 4 }]);

describe('footprints', () => {
  it('finds the outline of an L', () => {
    const e = edgesOf(L);
    expect(e.length).toBe(6);
    expect(e.reduce((n, q) => n + q.length, 0)).toBe(34);
    const c = cornersOf(L);
    expect(c.filter((q) => q.kind === 'out').length).toBe(5);
    expect(c.filter((q) => q.kind === 'in')).toEqual([{ x: 5, z: 5, kind: 'in', sx: 1, sz: -1 }]);
  });
  it('covers any shape with few overlapping wings', () => {
    const r = coverRects(L);
    expect(r).toHaveLength(2);
    expect(r).toContainEqual({ x: 1, z: 1, w: 4, d: 8 }); expect(r).toContainEqual({ x: 1, z: 5, w: 9, d: 4 });
    const plus = new Cells([{ x: 3, z: 0, w: 2, d: 8 }, { x: 0, z: 3, w: 8, d: 2 }]);
    expect(coverRects(plus)).toHaveLength(2);
  });
  it('measures inwards, and up to a taller wall', () => {
    const box = new Cells([{ x: 0, z: 0, w: 4, d: 4 }]);
    expect(insetAt(box, 2, 2)).toBe(2); expect(insetAt(box, 0, 2)).toBe(0); expect(insetAt(box, 1, 3.5)).toBe(0.5);
    const beside = new Cells([{ x: 0, z: 4, w: 4, d: 4 }]);
    expect(insetAt(box, 2, 4, beside)).toBe(2);
    expect(edgesOf(box, beside).map((e) => e.side).sort()).toEqual(['e', 'n', 'w']);
  });
  it('takes bites out of rectangles without losing area', () => {
    const parts = rectMinus({ x: 0, z: 0, w: 10, d: 8 }, [{ x: 2, z: 2, w: 3, d: 3 }, { x: 4, z: 4, w: 8, d: 2 }]);
    expect(parts.reduce((n, p) => n + p.w * p.d, 0)).toBeCloseTo(80 - 9 - 12 + 1);
  });
});
