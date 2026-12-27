import { describe, expect, it } from 'vitest';
import { GREETINGS, TOPICS } from './lines';

describe('what there is to say', () => {
  it('is plenty, and every piece is short, finished and told apart', () => {
    expect(TOPICS.length).toBeGreaterThanOrEqual(45 + 90);
    expect(new Set(TOPICS.map((t) => t.id)).size).toBe(TOPICS.length);
    expect(new Set(TOPICS.map((t) => t.lines.join('|'))).size).toBe(TOPICS.length);
    for (const t of TOPICS) {
      expect(t.lines.length, t.id).toBeGreaterThanOrEqual(2); expect(t.lines.length, t.id).toBeLessThanOrEqual(6);
      for (const l of [...t.lines, ...(t.sorry ?? [])]) { expect(l.length, `${t.id}: ${l}`).toBeLessThan(90); expect(l.replace(/\{(me|you|cat|boat)\}/g, 'X'), t.id).not.toMatch(/[{}]|undefined|'/); }
      // A row always has a cause, and a way out of it.
      if (t.tiff && t.why) expect(t.sorry?.length, t.id).toBeGreaterThan(1);
    }
    for (const [who, l] of Object.entries(GREETINGS)) expect(l.length, who).toBeGreaterThan(2);
  });
});
