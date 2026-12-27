/** A few days of random play. For the long one: SOAK_DAYS=30 SOAK_SEEDS=1,2,3 npx vitest run tests/soak.test.ts */
import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { soak } from './support/soak';

const env = process.env, days = Number(env.SOAK_DAYS ?? 2), seeds = (env.SOAK_SEEDS ?? '1,2').split(',').map(Number);
for (const seed of seeds) it(`seed ${seed} still makes sense after ${days} days`, { timeout: days * 60_000 }, async () => {
  const r = await soak(seed, days, env.SOAK_DAYS ? (t) => console.log(`[${seed}] ${t}`) : undefined);
  if (env.SOAK_DAYS) console.log(JSON.stringify({ seed, day: r.day, done: r.done, refused: r.refused, endings: r.endings, listeners: [...new Set(r.listeners)], onJetty: r.onJetty }));
  if (env.SOAK_DAYS) r.snaps.forEach((q, i) => writeFileSync(`shots/snap-${seed}-${i}.json`, q));
  expect([...r.trouble].map(([what, when]) => `${what} (${when})`)).toEqual([]);
  expect(new Set(r.listeners).size).toBeLessThanOrEqual(1);
});
