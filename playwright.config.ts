import { defineConfig, devices } from '@playwright/test';

// Run `npm run build` first: the tests run against `vite preview` of the production build,
// which is the build that carries the Content-Security-Policy.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4173/zombie-subscriptions/',
    locale: 'en-US',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/zombie-subscriptions/',
    reuseExistingServer: !process.env['CI'],
  },
});
