import * as path from 'node:path';
import { defineConfig } from 'vitest/config';
import solid from '@solidjs/vite-plugin';

/**
 * Server-rendering tests. With `environment: 'node'` the Solid plugin compiles JSX with
 * `generate: 'ssr'` and resolves the server builds of `solid-js` and `@solidjs/web`, so these
 * tests exercise the same code path as a framework's SSR pass, where `document` and `window`
 * don't exist. Test files use the `*.ssr.test.tsx` suffix; the jsdom config excludes them.
 */
export default defineConfig({
  plugins: [solid()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('test'),
  },
  resolve: {
    alias: {
      '@base-ui/solid': path.join(import.meta.dirname, 'src'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['**/*.ssr.test.{ts,tsx}'],
    exclude: ['node_modules', 'build'],
    env: {
      VITEST: 'true',
    },
  },
});
