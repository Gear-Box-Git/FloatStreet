#!/usr/bin/env node
/**
 * Hear the game without playing it.
 *   node src/audio/listen.mjs <out-folder> slack-water kettle-on       pieces by id, or `all`
 *   node src/audio/listen.mjs <out-folder> --script scene.json         a scene (see offline.ts); may hold a list with names
 * Writes WAV files. Starts a Vite server on --port if none is answering.
 */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(`--${k}`); return i < 0 ? d : args.splice(i, 2)[1]; };
const port = Number(opt('port', 5199)), script = opt('script'), seed = Number(opt('seed', 1)), [folder = 'sound', ...names] = args, base = `http://localhost:${port}`;
const up = async () => { try { return (await fetch(`${base}/lab.html`)).ok; } catch { return false; } };
let server;
if (!(await up())) { server = spawn('npx', ['vite', '--port', String(port), '--strictPort'], { stdio: 'ignore', detached: true }); for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500)); }
const browser = await pw.chromium.launch();
try {
  const page = await browser.newPage(); page.on('pageerror', (e) => console.error(String(e)));
  await page.route('**/listen-blank', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' })); await page.goto(`${base}/listen-blank`);
  let jobs = names.map((piece) => ({ name: piece, piece, seed }));
  if (names[0] === 'all') jobs = (await page.evaluate(async () => (await import('/src/audio/score/pieces.ts')).PIECES.map((p) => p.id))).map((piece) => ({ name: piece, piece, seed }));
  if (script) jobs = [JSON.parse(readFileSync(script, 'utf8'))].flat();
  mkdirSync(folder, { recursive: true });
  for (const job of jobs) {
    const started = Date.now(), data = await page.evaluate(async (s) => (await import('/src/audio/offline.ts')).render(s), job), file = join(folder, `${job.name ?? 'scene'}.wav`);
    writeFileSync(file, Buffer.from(data, 'base64')); console.log(file, `${Math.round((Buffer.byteLength(data, 'base64') - 44) / 176400)} s of sound, made in ${((Date.now() - started) / 1000).toFixed(1)} s`);
  }
} finally { await browser.close(); if (server) process.kill(-server.pid); }
