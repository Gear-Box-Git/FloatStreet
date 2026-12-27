import { Color, Vector3 } from 'three';
import { untoned } from './tone';

/** Everything the harbour's light needs for one moment, already in linear colour. */
export interface Daylight {
  sunDir: Vector3; sun: Color; sunPower: number;
  sky: Color; ground: Color; fill: number;
  zenith: Color; horizon: Color; glow: Color;
  hillNear: Color; hillFar: Color;
  deep: Color; shallow: Color;
  env: number; exposure: number;
  /** 0 = noon, 1 = deep night. */
  night: number;
}
/** minute, sun azimuth (from front, + is right) and height in degrees, then colours and strengths. */
interface Key { at: number; az: number; el: number; sun: string; power: number; sky: string; ground: string; fill: number; zenith: string; horizon: string; glow: string; near: string; far: string; deep: string; shallow: string; env: number; exposure: number; night: number }
const h = (hour: number) => hour * 60;

/**
 * The sun always lights the fronts and right-hand sides the default camera sees: it rises on the
 * left, crosses the front and sets on the right. After dusk the same light becomes the moon.
 */
const KEYS: Key[] = [
  { at: h(0), az: -58, el: 44, sun: '#7f97e0', power: 0.55, sky: '#5262a8', ground: '#2a2438', fill: 0.5, zenith: '#10132e', horizon: '#33305c', glow: '#4a4270', near: '#0c1030', far: '#181b40', deep: '#050a1a', shallow: '#0a1a2e', env: 0.5, exposure: 1.25, night: 1 },
  { at: h(4.7), az: -58, el: 38, sun: '#7f97e0', power: 0.45, sky: '#5665ab', ground: '#2a2438', fill: 0.5, zenith: '#191d44', horizon: '#4a4270', glow: '#6a5684', near: '#121632', far: '#22264a', deep: '#070f20', shallow: '#0e2438', env: 0.5, exposure: 1.25, night: 0.95 },
  { at: h(5.6), az: -72, el: 10, sun: '#ff9a6a', power: 0.5, sky: '#8a86c0', ground: '#4a3a48', fill: 0.8, zenith: '#6a72a8', horizon: '#e6b4a6', glow: '#f4b494', near: '#4a5672', far: '#7c809c', deep: '#123a58', shallow: '#1d5a76', env: 0.65, exposure: 1.25, night: 0.55 },
  { at: h(6.8), az: -60, el: 22, sun: '#ffc48c', power: 2.6, sky: '#b8cbe8', ground: '#8a7a68', fill: 0.8, zenith: '#9cbcd4', horizon: '#f0e0d0', glow: '#f6dcb8', near: '#7c9c92', far: '#a6b8b4', deep: '#0f5e82', shallow: '#177a96', env: 0.75, exposure: 1.25, night: 0.1 },
  { at: h(9), az: -47, el: 43, sun: '#ffe6c4', power: 4.5, sky: '#cfe2f6', ground: '#a09684', fill: 0.75, zenith: '#a4c2d6', horizon: '#e4e9e8', glow: '#ece9e0', near: '#92aea4', far: '#a7b9b8', deep: '#0f6a92', shallow: '#137f9f', env: 0.75, exposure: 1.2, night: 0.02 },
  { at: h(12), az: -36, el: 57, sun: '#fff2dc', power: 4.7, sky: '#d4e6fa', ground: '#a8a090', fill: 0.75, zenith: '#9cc0da', horizon: '#e6ebeb', glow: '#ece9e2', near: '#92aea2', far: '#a8bcb9', deep: '#0e6c98', shallow: '#1184a6', env: 0.8, exposure: 1.18, night: 0 },
  { at: h(15.5), az: 30, el: 46, sun: '#ffe6c0', power: 4.5, sky: '#cfe0f4', ground: '#a89a84', fill: 0.75, zenith: '#a2bed4', horizon: '#e9e7e0', glow: '#efe6d2', near: '#93ad9c', far: '#aabbb2', deep: '#0f698e', shallow: '#15809a', env: 0.75, exposure: 1.2, night: 0.02 },
  { at: h(17.6), az: 52, el: 23, sun: '#ffbe78', power: 3.7, sky: '#c0c8e0', ground: '#a88a68', fill: 0.75, zenith: '#9aa8c6', horizon: '#f0d8b4', glow: '#f6cf98', near: '#8a9678', far: '#b4ab96', deep: '#155a7a', shallow: '#207a8c', env: 0.75, exposure: 1.22, night: 0.12 },
  { at: h(19), az: 66, el: 9, sun: '#ff8250', power: 1.9, sky: '#a894c4', ground: '#7a5458', fill: 0.85, zenith: '#8a78a8', horizon: '#e8b096', glow: '#f2a47c', near: '#4a4a6c', far: '#7e6e8c', deep: '#163a5a', shallow: '#28586e', env: 0.7, exposure: 1.25, night: 0.5 },
  { at: h(19.9), az: 72, el: 5, sun: '#e07a70', power: 0.35, sky: '#8674b4', ground: '#4a3448', fill: 0.6, zenith: '#6f5a90', horizon: '#cf9594', glow: '#e09a86', near: '#1b1c46', far: '#37325f', deep: '#0a1228', shallow: '#11243c', env: 0.5, exposure: 1.28, night: 0.8 },
  { at: h(20.4), az: -58, el: 34, sun: '#8f98dc', power: 0.02, sky: '#50589c', ground: '#2c1a20', fill: 0.22, zenith: '#4e4382', horizon: '#b98186', glow: '#cf9686', near: '#060a30', far: '#12133f', deep: '#050a20', shallow: '#0a1836', env: 0.12, exposure: 1.28, night: 0.9 },
  { at: h(20.9), az: -58, el: 38, sun: '#8a98de', power: 0.1, sky: '#545a9c', ground: '#2a1e30', fill: 0.3, zenith: '#322f66', horizon: '#80597c', glow: '#94647e', near: '#070b2c', far: '#14163e', deep: '#050a1e', shallow: '#0a1932', env: 0.2, exposure: 1.27, night: 0.95 },
  { at: h(21.5), az: -58, el: 42, sun: '#7f97e0', power: 0.55, sky: '#5262a8', ground: '#2a2438', fill: 0.5, zenith: '#22234c', horizon: '#4c426e', glow: '#5a4a70', near: '#0e1230', far: '#1c2046', deep: '#050a1a', shallow: '#0a1a2e', env: 0.5, exposure: 1.25, night: 1 },
];
const COLOURS = ['sun', 'sky', 'ground', 'zenith', 'horizon', 'glow', 'hillNear', 'hillFar', 'deep', 'shallow'] as const;
/** Lights are plain colours. Skies, hills and seas are written as they should look on screen. */
const baked = KEYS.map((k) => ({ ...k, c: [...[k.sun, k.sky, k.ground].map((x) => new Color(x)), ...[k.zenith, k.horizon, k.glow, k.near, k.far, k.deep, k.shallow].map((x) => untoned(x, k.exposure))] }));

export function daylightAt(minute: number, out: Daylight = blank()): Daylight {
  const m = ((minute % 1440) + 1440) % 1440;
  let i = baked.length - 1;
  while (baked[i].at > m) i--;
  const a = baked[i], b = baked[(i + 1) % baked.length], span = (b.at - a.at + 1440) % 1440;
  const t0 = (m - a.at) / span, t = t0 * t0 * (3 - 2 * t0), mix = (x: number, y: number) => x + (y - x) * t;
  COLOURS.forEach((name, n) => out[name].copy(a.c[n]).lerp(b.c[n], t));
  // The sun and moon swap places while neither gives light, so nobody sees the jump.
  const swap = Math.abs(b.az - a.az) > 100, src = swap ? (t < 0.97 ? a : b) : null;
  const az = (src ? src.az : mix(a.az, b.az)) * Math.PI / 180, el = (src ? src.el : mix(a.el, b.el)) * Math.PI / 180;
  out.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  out.sunPower = mix(a.power, b.power); out.fill = mix(a.fill, b.fill); out.env = mix(a.env, b.env);
  out.exposure = mix(a.exposure, b.exposure); out.night = mix(a.night, b.night);
  return out;
}
export function blank(): Daylight {
  const c = () => new Color();
  return { sunDir: new Vector3(0, 1, 0), sun: c(), sunPower: 0, sky: c(), ground: c(), fill: 0, zenith: c(), horizon: c(), glow: c(), hillNear: c(), hillFar: c(), deep: c(), shallow: c(), env: 1, exposure: 1, night: 0 };
}

/** Eases the shown minute towards the clock, so skipping hours sweeps the sun instead of snapping it. */
export function followMinute(shown: number, clock: number, dt: number): number {
  const gap = ((clock - shown + 720) % 1440 + 1440) % 1440 - 720;
  if (Math.abs(gap) < 0.01) return clock;
  return (shown + gap * (1 - Math.exp(-dt * 2.2)) + 1440) % 1440;
}
