#!/usr/bin/env node
/**
 * Plays the game through its real interface and takes pictures. See README.md beside this file.
 *   npm run play                     every script, at tablet and phone size
 *   npm run play -- start build      only scripts whose names contain one of these
 *   --size tablet|phone|tablet-up|phone-wide|WxH   --port 5174   --dist (play the built game)   --slow
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { player } from './player.mjs';

const require = createRequire(import.meta.url), here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../..');
let pw; try { pw = require('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i < 0 ? d : args.splice(i, 2)[1]; }, flag = (k) => { const i = args.indexOf(`--${k}`); if (i >= 0) args.splice(i, 1); return i >= 0; };
const SIZES = { tablet: [1280, 800], phone: [412, 892], 'tablet-up': [800, 1280], 'phone-wide': [892, 412] };
const port = Number(opt('port', process.env.PORT ?? 5174)), dist = flag('dist'), slow = flag('slow'), only = opt('size');
// The tablet is one we expect to run on, so anything that looks at the user agent sees an Android WebView.
const AGENT = 'Mozilla/5.0 (Linux; Android 14; SM-X210 Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/138.0.0.0 Safari/537.36';

const base = `http://localhost:${port}`, up = async () => { try { return (await fetch(base)).ok; } catch { return false; } };
let server;
if (!(await up())) {
  server = spawn('npx', ['vite', ...(dist ? ['preview'] : []), '--port', String(port), '--strictPort'], { cwd: root, stdio: 'ignore', detached: true });
  for (let i = 0; i < 240 && !(await up()); i++) await new Promise((r) => setTimeout(r, 250));
}
const names = readdirSync(`${here}/scripts`).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4)).filter((n) => !args.length || args.some((a) => n.includes(a))).sort();
const browser = await pw.chromium.launch({ slowMo: slow ? 250 : 0, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] });
let bad = 0;
try {
  for (const name of names) {
    const script = await import(pathToFileURL(`${here}/scripts/${name}.mjs`));
    for (const size of only ? [only] : script.sizes ?? ['tablet', 'phone']) {
      const [width, height] = SIZES[size] ?? size.split('x').map(Number), started = Date.now(), problems = [];
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, userAgent: AGENT, locale: 'en-GB', serviceWorkers: 'block' });
      const page = await context.newPage(), expected = script.expectErrors ?? [];
      const problem = (text) => { if (!expected.some((e) => e.test(text))) problems.push(text); };
      page.on('pageerror', (e) => problem(`page error: ${e.stack ?? e}`));
      page.on('console', (m) => { if (m.type() === 'error') problem(`console: ${m.text()}`); });
      page.on('request', (r) => { if (!/^(data|blob):/.test(r.url()) && !r.url().startsWith(base)) problem(`left the device: ${r.url()}`); });
      page.setDefaultTimeout(60_000);
      const folder = resolve(root, 'shots/play'); mkdirSync(folder, { recursive: true });
      const t = player({ page, context, size, base, pictures: (label) => `${folder}/${name}-${size}-${label}.png` });
      try { if (script.path !== null) await t.open(script.path); await script.default(t); }
      catch (e) { problems.push(String(e.stack ?? e)); await page.screenshot({ path: `${folder}/${name}-${size}-failed.png` }).catch(() => undefined); }
      await context.close();
      console.log(`${problems.length ? '✗' : '✓'} ${name} (${size}) ${((Date.now() - started) / 1000).toFixed(1)}s`);
      for (const p of problems) console.log(`    ${p.split('\n').slice(0, 6).join('\n    ')}`);
      if (problems.length) bad++;
    }
  }
} finally { await browser.close(); if (server) try { process.kill(-server.pid); } catch { /* It had already stopped. */ } }
if (!names.length) { console.error('No script by that name in tests/play/scripts'); process.exit(1); }
console.log(bad ? `${bad} went wrong. Pictures are in shots/play.` : 'All played through. Pictures are in shots/play.');
process.exit(bad ? 1 : 0);
