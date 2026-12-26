import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end checks against the running dev server (npm run dev).
 * Every route is cached 10 min on the server, so a re-run within 10 min costs no
 * Encar quota. A first run uses about 12 of the 100 daily calls.
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:3000', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, grep: /@mobile/ },
  ],
  webServer: { command: 'npm run dev -- --port 3000', url: 'http://localhost:3000', reuseExistingServer: true, timeout: 120_000 },
})
