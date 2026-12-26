#!/usr/bin/env node
/**
 * Makes the key that signs the app, in ~/.floatstreet (or the folder given), outside the repo.
 * The password is random, is written only to keystore.properties beside the key, and is never shown.
 * Back the folder up: an app signed with another key cannot update this one.
 */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
const folder = resolve(process.argv[2] ?? join(homedir(), '.floatstreet')), key = join(folder, 'float-street.keystore'), props = join(folder, 'keystore.properties');
if (existsSync(key) || existsSync(props)) { console.error(`There is already a key in ${folder}. Nothing was changed.`); process.exit(1); }
mkdirSync(folder, { recursive: true, mode: 0o700 });
const password = randomBytes(24).toString('base64url');
const r = spawnSync('keytool', ['-genkeypair', '-keystore', key, '-storetype', 'PKCS12', '-alias', 'floatstreet', '-keyalg', 'RSA', '-keysize', '4096', '-validity', '10950', '-dname', 'CN=Float Street', '-storepass:env', 'KEY_PASSWORD'],
  { env: { ...process.env, KEY_PASSWORD: password }, encoding: 'utf8' });
if (r.status !== 0) { console.error(r.error?.message ?? r.stderr); process.exit(1); }
chmodSync(key, 0o600);
writeFileSync(props, `storeFile=${key}\nstorePassword=${password}\nkeyAlias=floatstreet\nkeyPassword=${password}\n`, { mode: 0o600 });
console.log(`Made ${key}\nIts password is in ${props}. Back up the whole folder somewhere private.`);
