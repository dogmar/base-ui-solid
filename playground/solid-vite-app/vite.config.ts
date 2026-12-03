import path from 'node:path';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import solid from '@solidjs/vite-plugin';

// https://vite.dev/config/
export default defineConfig(() => {
  const isProfiling = process.env.SOLID_PROFILING === '1' || process.env.SOLID_PROFILING === 'true';
  const baseUrl = process.env.PLAYGROUND_BASE ?? '/';
  const outDir = process.env.PLAYGROUND_OUT_DIR ?? 'dist';
  const resolvedOutDir = path.isAbsolute(outDir)
    ? outDir
    : path.resolve(import.meta.dirname, outDir);

  return {
    base: baseUrl,
    plugins: [tailwindcss(), solid({ observe: isProfiling, performanceTracks: isProfiling })],
    define: { 'import.meta.env.SOLID_PROFILING': JSON.stringify(isProfiling) },
    build: {
      sourcemap: true,
      outDir: resolvedOutDir,
      emptyOutDir: true,
    },
    resolve: {
      dedupe: ['solid-js', '@solidjs/web'],
      alias: {
        // `compare --baseline <ref>` points this at an older commit's source.
        '@base-ui/solid':
          process.env.BASE_UI_SOLID_SRC ??
          path.resolve(import.meta.dirname, '..', '..', 'packages', 'solid', 'src'),
        docs: path.resolve(import.meta.dirname, '..', '..', 'docs'),
      },
    },
    server: {
      fs: {
        // Allow serving Base UI source from the monorepo root.
        allow: [path.resolve(import.meta.dirname, '..', '..')],
      },
    },
  };
});
