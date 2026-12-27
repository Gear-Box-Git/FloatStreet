#!/usr/bin/env node
/**
 * Builds, signs and checks the Android app.
 *   npm run apk [-- --out folder] [--skip-build]
 * Needs JDK 21 and the Android SDK (ANDROID_HOME). Signs with your own key if there is one, else with
 * Android's debug key, and then says so in the file name. See docs/RELEASING.md.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Every permission the app may ask for. Adding one is a decision, so it has to be written here too. */
const ALLOWED = ['android.permission.INTERNET', 'android.permission.ACCESS_LOCAL_NETWORK', 'com.gearboxgit.floatstreet.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'];

const root = fileURLToPath(new URL('../', import.meta.url)), args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i < 0 ? d : args[i + 1]; };
const run = (cmd, a, o = {}) => execFileSync(cmd, a, { cwd: root, stdio: 'inherit', ...o }), read = (cmd, a) => execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 });
const stop = (why) => { console.error(`\n${why}`); process.exit(1); };
const sdk = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, '/opt/android-sdk', join(homedir(), 'android-sdk'), join(homedir(), 'Android/Sdk'), join(homedir(), 'Library/Android/sdk')].find((p) => p && existsSync(p));
if (!sdk) stop('No Android SDK found. Install it and set ANDROID_HOME. See docs/RELEASING.md.');
const env = { ...process.env, ANDROID_HOME: sdk };

if (!args.includes('--skip-build')) run('npm', ['run', 'build']);
if (!existsSync(join(root, 'dist/index.html'))) stop('There is no built game in dist/.');
// Capacitor's tool needs Node 24. Everything else here runs on 22, so borrow a newer one just for this step.
const cap = ['node_modules/@capacitor/cli/bin/capacitor', 'sync', 'android'];
if (Number(process.versions.node.split('.')[0]) >= 24) run(process.execPath, cap); else run('npx', ['--yes', '--package=node@24', '--', 'node', ...cap]);

run(join(root, 'android', process.platform === 'win32' ? 'gradlew.bat' : 'gradlew'), ['assembleRelease', '--no-daemon', '--console=plain', '-q'], { cwd: join(root, 'android'), env });

const built = join(root, 'android/app/build/outputs/apk/release/app-release.apk'), { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const tools = readdirSync(join(sdk, 'build-tools')).filter((v) => /^[\d.]+$/.test(v)).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0], tool = (n) => join(sdk, 'build-tools', tools, n);
const signed = read(tool('apksigner'), ['verify', '--verbose', '--print-certs', built]), about = read(tool('aapt2'), ['dump', 'badging', built]);
const find = (text, re) => text.match(re)?.[1] ?? '?', debugKey = /CN=Android Debug/.test(signed);
const asks = [...about.matchAll(/^uses-permission(?:-sdk-\d+)?: name='([^']+)'/gm)].map((m) => m[1]), extra = asks.filter((p) => !ALLOWED.includes(p));
if (extra.length) stop(`The app asks for permissions nobody agreed to: ${extra.join(', ')}. Remove them, or add them to ALLOWED in tools/apk.mjs.`);
if (/application-debuggable/.test(about)) stop('This build can be debugged, so it is not fit to give anyone.');

const folder = resolve(root, opt('out', 'builds')), file = join(folder, `float-street-${version}${debugKey ? '-debug-key' : ''}.apk`);
mkdirSync(folder, { recursive: true }); copyFileSync(built, file);
console.log(`
${file}
  size         ${(statSync(file).size / 1048576).toFixed(2)} MB
  app          ${find(about, /application-label:'([^']+)'/)} (${find(about, /package: name='([^']+)'/)}) ${find(about, /versionName='([^']+)'/)}, code ${find(about, /versionCode='([^']+)'/)}
  Android      ${find(about, /(?:minSdkVersion|sdkVersion):'(\d+)'/)} and up, made for ${find(about, /targetSdkVersion:'(\d+)'/)}
  permissions  ${asks.filter((p) => !p.startsWith('com.gearboxgit')).join(', ') || 'none'}
  signed by    ${find(signed, /certificate DN: (.+)/)}${debugKey ? '  (debug key: fine to try, not to publish)' : ''}
  fingerprint  ${find(signed, /certificate SHA-256 digest: (\w+)/)}
  file sha256  ${createHash('sha256').update(readFileSync(file)).digest('hex')}`);
