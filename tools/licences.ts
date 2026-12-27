import { existsSync, readdirSync, readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/** Everything of other people's that ships inside the app. Their licences ask that the words travel with it. */
const SHIPPED = ['three', 'preact', '@preact/signals', '@preact/signals-core', 'immer', '@capacitor/core', '@capacitor/android', '@fontsource-variable/outfit', '@fontsource-variable/nunito-sans'];
const licenceOf = (dir: string): string => {
  const file = existsSync(dir) ? readdirSync(dir).find((f) => /^licen[cs]e(\.(md|txt))?$/i.test(f)) : undefined;
  if (!file) throw new Error(`${dir} has no licence file, so it cannot be shipped`);
  return readFileSync(`${dir}/${file}`, 'utf8').trim();
};
export function licenceText(root: string): string {
  const parts = SHIPPED.map((name) => `${name}\n\n${licenceOf(`${root}/node_modules/${name}`)}`);
  // TypeScript only helps us build, but it carries a clean copy of the same licence.
  parts.push(`AndroidX (AppCompat, SplashScreen, WebKit and what they need)\nCopyright The Android Open Source Project\n\n${licenceOf(`${root}/node_modules/typescript`)}`);
  return parts.join(`\n\n${'-'.repeat(40)}\n\n`);
}
/** Puts licences.txt beside the game, in the built app and while developing. */
export const licences = (root: string): Plugin => ({
  name: 'licences',
  configureServer(server) { server.middlewares.use('/licences.txt', (_, res) => { res.setHeader('content-type', 'text/plain; charset=utf-8'); res.end(licenceText(root)); }); },
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'licences.txt', source: licenceText(root) }); },
});
