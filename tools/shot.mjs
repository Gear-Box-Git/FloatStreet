#!/usr/bin/env node
/**
 * Take a picture of the game or the lab.
 *   node tools/shot.mjs <path> <out.png> [--size tablet|phone|WxH] [--steps file.mjs] [--port 5173] [--wait ms]
 * Starts a Vite server on --port if none is answering. A steps file exports `default async ({ page, shot }) => {}`.
 * Prints page errors and exits 1 if there were any.
 */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(`--${k}`); return i < 0 ? d : args.splice(i, 2)[1]; };
const size = opt('size', 'tablet'), steps = opt('steps'), port = Number(opt('port', process.env.PORT ?? 5173)), wait = Number(opt('wait', 0)), dsf = Number(opt('dsf', 1));
const [path = '/', out = 'shots/shot.png'] = args;
const sizes = { tablet: [1280, 800], 'tablet43': [1200, 900], phone: [412, 892], 'phone-wide': [892, 412] };
const [width, height] = sizes[size] ?? size.split('x').map(Number);
const base = `http://localhost:${port}`;
const up = async () => { try { return (await fetch(base)).ok; } catch { return false; } };
let server;
if (!(await up())) { server = spawn('npx', ['vite', '--port', String(port), '--strictPort'], { stdio: 'ignore', detached: true }); for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500)); }
const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dsf, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack ?? e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); else if (m.type() === 'log') console.log('page:', m.text()); });
page.setDefaultTimeout(120000);
await page.goto(base + path);
await page.waitForFunction(() => document.documentElement.dataset.ready === 'true').catch((e) => errors.push(String(e)));
const shot = async (file) => { mkdirSync(dirname(resolve(file)), { recursive: true }); await page.screenshot({ path: file }); console.log('saved', file); };
if (wait) await page.waitForTimeout(wait);
if (steps) await (await import(pathToFileURL(resolve(steps)))).default({ page, shot }); else await shot(out);
await browser.close(); if (server) process.kill(-server.pid);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
