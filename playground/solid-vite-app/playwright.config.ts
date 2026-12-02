import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test',
  use: { baseURL: 'http://localhost:4178/solid-playground/' },
  webServer: {
    command:
      'PLAYGROUND_BASE=/solid-playground/ pnpm build && PLAYGROUND_BASE=/solid-playground/ pnpm serve --port 4178 --strictPort',
    url: 'http://localhost:4178/solid-playground/',
    reuseExistingServer: false,
  },
});
