#!/usr/bin/env node
/**
 * Draws the app's picture, a small house on a raft with a yellow flag, and writes it everywhere it is
 * needed: the Android icon and splash (as vector drawables, so there are no bitmaps), the web icon,
 * and the loading screen in index.html. Change the shapes here, then run `npm run icon`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const put = (file, text) => { mkdirSync(dirname(root + file), { recursive: true }); writeFileSync(root + file, text); console.log('drew', file); };

const circle = (x, y, r) => `M${x - r},${y}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0z`;
const box = (x, y, w, h, r = 0) => (r ? `M${x + r},${y}h${w - 2 * r}a${r},${r} 0 0,1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0,1 ${-r},${r}h${-(w - 2 * r)}a${r},${r} 0 0,1 ${-r},${-r}v${-(h - 2 * r)}a${r},${r} 0 0,1 ${r},${-r}z` : `M${x},${y}h${w}v${h}h${-w}z`);

/** The canvas is 108 units, as Android's adaptive icons are. Everything important stays within 33 of the middle. */
const WATER = '#1b7f9e';
const ripples = [
  ['M12,84c4,-2 8,-2 12,0s8,2 12,0M62,88c4,-2 8,-2 12,0s8,2 12,0M34,95c4,-2 8,-2 12,0s8,2 12,0', '#4fb0c6'],
  ['M0,60c4,-2 8,-2 12,0s6,1.6 9,0.6M88,66c4,-2 8,-2 12,0s6,1.6 9,0.6M80,20c4,-2 8,-2 12,0s8,2 12,0M8,26c4,-2 8,-2 12,0s8,2 12,0', '#2d93b1'],
].map(([d, stroke]) => ({ d, stroke, width: 1.7 }));
const raft = [
  { d: 'M26,77.5a27.5,4.6 0 1,0 55,0a27.5,4.6 0 1,0 -55,0z', fill: '#166d89' },          // shade on the water
  { d: 'M34,83.8c3,-1.3 6,-1.3 9,0M61,84.6c3.5,-1.5 7,-1.5 10.5,0', stroke: '#4fb0c6', width: 1.2 },
  { d: 'M28.5,69h50v4.5a4,4 0 0,1 -4,4h-42a4,4 0 0,1 -4,-4z', fill: '#1f3a5f' },         // hull
  { d: box(37, 70, 3.4, 6, 1.5) + box(51.8, 70, 3.4, 6, 1.5) + box(66.6, 70, 3.4, 6, 1.5), fill: '#122640' }, // fenders
  { d: box(27.2, 67.2, 52.6, 3, 1.5), fill: '#ffffff' },                                        // lip
  { d: box(29, 65.2, 49, 2.2, 0.6), fill: '#c98a4e' },                                          // deck
];
const house = [
  { d: 'M34,46.5l12.5,-12.5l12.5,12.5v18.7h-25z', fill: '#fbfaf5' },
  { d: 'M46.5,34l12.5,12.5v18.7h-3v-17z', fill: '#e3e6e2' },
  { d: 'M34.6,51.5h20.9M34.6,55.8h20.9M34.6,60.1h20.9', stroke: '#e0e5e3', width: 0.7 },             // boards
  { d: 'M29.6,48.2l16.9,-16.6l16.9,16.6', stroke: '#263238', width: 4.6, join: true }, // roof
  { d: box(38, 53, 6.6, 12.2, 0.8), fill: '#e2613f' }, { d: circle(43, 59.5, 0.65), fill: '#f6f4ee' },
  { d: box(48, 52.8, 7.6, 7, 0.8), fill: '#e9b93c' },
  { d: 'M51.8,52.8v7M48,56.3h7.6', stroke: '#fbfaf5', width: 0.9 },
  { d: circle(46.5, 44.3, 2.5), fill: '#2f8f9d', stroke: '#dfe3e2', width: 1 },
  { d: circle(49.2, 62.4, 1.5) + circle(51.8, 61.9, 1.8) + circle(54.4, 62.4, 1.5), fill: '#4f8a5a' },
  { d: box(47.6, 62.6, 8.4, 2.7, 0.6), fill: '#6d7679' },
];
const pole = [{ d: 'M69.5,65.5v-36', stroke: '#f6f4ee', width: 1.7 }, { d: circle(69.5, 28.8, 1.5), fill: '#e2613f' }];
const flag = [
  { d: 'M70.3,31c3.6,-1.5 6.5,1.5 11.7,-0.3v10c-5.2,1.8 -8.1,-1.2 -11.7,0.3z', fill: '#f2bf3b' },
  { d: circle(76, 36, 2.3), fill: '#dc4a34' },
];

/** Two decimals are plenty at this size. */
const tidy = (d) => d.replace(/-?\d*\.\d+/g, (v) => String(+Number(v).toFixed(2)));
const svg = (shapes) => shapes.map((s) => `<path d="${tidy(s.d)}" fill="${s.fill ?? 'none'}"${s.stroke ? ` stroke="${s.stroke}" stroke-width="${s.width}" stroke-linecap="round"${s.join ? ' stroke-linejoin="round"' : ''}` : ''}/>`).join('');
const vector = (body, { size = 108, view = 108 } = {}) => `<?xml version="1.0" encoding="utf-8"?>
<!-- Drawn by tools/icon.mjs. Change it there. -->
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${size}dp" android:height="${size}dp" android:viewportWidth="${view}" android:viewportHeight="${view}">
${body}
</vector>
`;
const argb = (c) => `#FF${c.slice(1).toUpperCase()}`;
const paths = (shapes, one) => shapes.map((s) => `    <path android:pathData="${tidy(s.d)}"${s.fill ? ` android:fillColor="${one ?? argb(s.fill)}"` : ''}${s.stroke ? ` android:strokeColor="${one ?? argb(s.stroke)}" android:strokeWidth="${s.width}" android:strokeLineCap="round" android:strokeLineJoin="round"` : ''}/>`).join('\n');
const boat = [...raft, ...house, ...pole, ...flag];
const res = 'android/app/src/main/res/';

put(`${res}drawable/ic_launcher_background.xml`, vector(paths([{ d: box(0, 0, 108, 108), fill: WATER }, ...ripples])));
put(`${res}drawable/ic_launcher_foreground.xml`, vector(paths(boat)));
// Themed icons are one colour, so the house is an outline with holes rather than the whole drawing.
put(`${res}drawable/ic_launcher_monochrome.xml`, vector(`    <path android:fillColor="#FFFFFFFF" android:fillType="evenOdd" android:pathData="M46.5,31l17,16.5l-2.6,2.7l-1.9,-1.8v16.8h18.5v2h-49v-2h5.5v-16.8l-1.9,1.8l-2.6,-2.7zM38,53h6.6v12.2h-6.6zM48,52.8h7.6v7h-7.6z"/>
    <path android:fillColor="#FFFFFFFF" android:pathData="M28.5,69h50v4.5a4,4 0 0,1 -4,4h-42a4,4 0 0,1 -4,-4z"/>
    <path android:strokeColor="#FFFFFFFF" android:strokeWidth="1.8" android:strokeLineCap="round" android:pathData="M69.5,65.5v-36"/>
${paths([flag[0]], '#FFFFFFFF')}`));
// The splash icon has more room round it: Android shows only the middle two thirds of a 288 dp square.
put(`${res}drawable/splash_icon.xml`, vector(`  <group android:translateX="15" android:translateY="15">\n${paths(boat)}\n  </group>`, { size: 288, view: 138 }));
for (const name of ['ic_launcher', 'ic_launcher_round']) put(`${res}mipmap-anydpi/${name}.xml`, `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_monochrome" />
</adaptive-icon>
`);
put('public/icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="18 18 72 72"><rect x="18" y="18" width="72" height="72" rx="16" fill="${WATER}"/><g clip-path="inset(0)">${svg(ripples)}</g>${svg(boat)}</svg>\n`);
const page = readFileSync(`${root}index.html`, 'utf8'), art = `<svg viewBox="22 24 64 62" aria-hidden="true">${svg(raft.slice(0, 2))}<g class="bob">${svg([...raft.slice(2), ...house, ...pole])}<g class="wave">${svg(flag)}</g></g></svg>`;
// The same little waves, as a tile that drifts past behind.
const tile = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="420" height="260" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round">${[[40, 40], [250, 90], [110, 160], [330, 220]].map(([x, y]) => `<path d="M${x},${y}c9,-5 18,-5 27,0s18,5 27,0"/>`).join('')}</svg>`)}")`;
const next = page.replace(/\/\*sea\*\/.*?\/\*end\*\//s, `/*sea*/${tile}/*end*/`).replace(/<!--house-->.*<!--\/house-->/s, `<!--house-->${art}<!--/house-->`);
if (next !== page) put('index.html', next);
