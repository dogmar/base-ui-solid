import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test',
  use: { baseURL: 'http://localhost:4178/vite-playground/' },
  webServer: {
    command:
      'PLAYGROUND_BASE=/vite-playground/ pnpm build && PLAYGROUND_BASE=/vite-playground/ pnpm serve --port 4178 --strictPort',
    url: 'http://localhost:4178/vite-playground/',
    reuseExistingServer: false,
  },
});
