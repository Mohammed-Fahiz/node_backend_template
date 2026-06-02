import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const r = (p: string) => resolve(fileURLToPath(new URL('.', import.meta.url)), p);

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['tests/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      exclude: ['dist', 'node_modules', 'tests', 'src/db/migrations'],
    },
  },
  resolve: {
    alias: {
      '@': r('src'),
      '@config': r('src/config'),
      '@core': r('src/core'),
      '@db': r('src/db'),
      '@modules': r('src/modules'),
      '@plugins': r('src/plugins'),
    },
  },
});
