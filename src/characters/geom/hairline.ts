import { num, sat } from './vec';

/** Natural hairline: height where hair starts, by angle from the front. */
export function hairline(a: number): number {
  const x = Math.abs(((a + Math.PI) % (Math.PI * 2)) - Math.PI), keys = [[0, 18.6], [0.45, 18.3], [0.8, 16.4], [1.02, 13.4], [1.22, 10.2], [1.36, 9.4], [1.48, 13.4], [1.72, 14.2], [1.95, 11.2], [2.2, 7.8], [2.7, 6.1], [Math.PI, 5.8]];
  let i = 0; while (i < keys.length - 2 && x > keys[i + 1][0]) i++;
  const t = sat((x - keys[i][0]) / (keys[i + 1][0] - keys[i][0])); return num(keys[i][1], keys[i + 1][1], t * t * (3 - 2 * t));
}
