import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 6,
  timeout: 30_000,
  use: { baseURL: 'http://localhost:4179', channel: 'msedge', locale: 'vi-VN' },
  webServer: { command: 'npx vite preview --port 4179 --strictPort', url: 'http://localhost:4179', reuseExistingServer: true },
});
