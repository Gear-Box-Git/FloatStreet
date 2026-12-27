#!/usr/bin/env node
/**
 * Signs an APK that GitHub built, with the key kept on this machine, and checks the result.
 *   npm run sign -- float-street-0.3.0-debug-key.apk [--out folder]
 * For when the key is not in the repository's secrets. Uses ~/.floatstreet/keystore.properties, or the file
 * named by FLOATSTREET_KEYSTORE_PROPERTIES. Needs the Android build tools (ANDROID_HOME). See docs/RELEASING.md.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';

/** The certificate every release so far was signed with. An app signed by any other can't update them. */
const RELEASES = '37ca54fdfde9debe3442483d3f0a9b24d8d96e5f6878b2a15e53000729842126';

const args = process.argv.slice(2), stop = (why) => { console.error(why); process.exit(1); };
const i = args.indexOf('--out'), out = i < 0 ? null : args.splice(i, 2)[1], from = args[0] && resolve(args[0]);
if (!from || !existsSync(from)) stop('Say which APK to sign: npm run sign -- path/to/file.apk');
const sdk = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, '/opt/android-sdk', join(homedir(), 'android-sdk'), join(homedir(), 'Android/Sdk')].find((p) => p && existsSync(p));
if (!sdk) stop('No Android SDK found. Install it and set ANDROID_HOME.');
const newest = readdirSync(join(sdk, 'build-tools')).filter((v) => /^[\d.]+$/.test(v)).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0], tool = (n) => join(sdk, 'build-tools', newest, n);

const props = process.env.FLOATSTREET_KEYSTORE_PROPERTIES ?? join(homedir(), '.floatstreet/keystore.properties');
if (!existsSync(props)) stop(`No signing key: ${props} is missing. See docs/RELEASING.md.`);
const key = Object.fromEntries(readFileSync(props, 'utf8').split('\n').filter((l) => /^\w+\s*=/.test(l)).map((l) => { const at = l.indexOf('='); return [l.slice(0, at).trim(), l.slice(at + 1).trim()]; }));

const file = join(resolve(out ?? dirname(from)), basename(from).replace('-debug-key', ''));
if (file === from) stop('That would write over the APK it reads. Give another folder with --out.');
mkdirSync(dirname(file), { recursive: true });
// The passwords go through the environment, so they are never in the list of running programs.
execFileSync(tool('apksigner'), ['sign', '--ks', resolve(dirname(props), key.storeFile), '--ks-key-alias', key.keyAlias, '--ks-pass', 'env:FS_STORE', '--key-pass', 'env:FS_KEY', '--v4-signing-enabled', 'false', '--out', file, from], { stdio: 'inherit', env: { ...process.env, FS_STORE: key.storePassword, FS_KEY: key.keyPassword } });
const print = execFileSync(tool('apksigner'), ['verify', '--print-certs', file], { encoding: 'utf8' }).match(/certificate SHA-256 digest: (\w+)/)?.[1];
if (print !== RELEASES) { rmSync(file); stop(`Signed by ${print}, but every release so far was signed by ${RELEASES}. It could not have updated them, so it was not kept.`); }
console.log(`${file}\n  signed with the release key (${print.slice(0, 8)}…)`);
