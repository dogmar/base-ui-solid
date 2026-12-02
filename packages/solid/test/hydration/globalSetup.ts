import { createServer } from 'vite';
import solid from '@solidjs/vite-plugin';
import type { TestProject } from 'vitest/node';
import path from 'node:path';

export default async function setup(project: TestProject) {
  const server = await createServer({
    configFile: false,
    root: path.resolve(import.meta.dirname, '../..'),
    plugins: [solid({ refresh: false, solid: { hydratable: true } })],
    resolve: { alias: { '@base-ui/solid': path.resolve(import.meta.dirname, '../../src') } },
    server: { middlewareMode: true, hmr: false, watch: null },
  });
  try {
    const module = await server.ssrLoadModule('/test/hydration/server.ts');
    project.provide('ssrFixtures', encodeURIComponent(JSON.stringify(module.renderFixtures())));
  } finally {
    await server.close();
  }
}

declare module 'vitest' {
  export interface ProvidedContext {
    ssrFixtures: string;
  }
}
