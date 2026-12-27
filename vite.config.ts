import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { fileURLToPath } from 'node:url';
import { licences } from './tools/licences.ts';

export default defineConfig({
  base: './',
  plugins: [preact(), licences(fileURLToPath(new URL('.', import.meta.url)))],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // The oldest Android WebView we support. capacitor.config.json has the same number.
  build: { target: 'chrome111', chunkSizeWarningLimit: 2500 },
  test: { include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'tests/**/*.test.ts'], environment: 'node' },
});
