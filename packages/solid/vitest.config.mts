import * as path from 'node:path';
import { defineConfig } from 'vitest/config';
import solid from '@solidjs/vite-plugin';

export default defineConfig({
  plugins: [solid({ refresh: false, solid: { hydratable: true } })],
  define: {
    'process.env.NODE_ENV': JSON.stringify('test'),
  },
  resolve: {
    conditions: ['development', 'browser'],
    alias: {
      '@base-ui/solid': path.join(import.meta.dirname, 'src'),
    },
  },
  test: {
    globals: true,
    globalSetup: ['./test/hydration/globalSetup.ts'],
    environment: 'jsdom',
    environmentOptions: {
      jsdom: {
        pretendToBeVisual: true,
        url: 'http://localhost',
      },
    },
    // `*.ssr.test.*` files run under `vitest.ssr.config.mts` (server build, no DOM).
    exclude: ['node_modules', 'build', '**/*.spec.*', '**/*.ssr.test.*'],
    setupFiles: ['./test/setupVitest.ts'],
    env: {
      VITEST: 'true',
    },
  },
});
