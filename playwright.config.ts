// End-to-end checks in a real browser. Locally they use the installed Chrome (no browser
// download); CI installs Chromium. They run against a production build on :3001, started here
// unless one is already running (`npm run build` first).
import { defineConfig, devices } from '@playwright/test';

const local = !process.env.CI;
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 2,
  // the 3D pages are heavy in a headless browser: one retry, here as in CI, absorbs a slow frame
  retries: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:3001',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] },
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, ...(local ? { channel: 'chrome' } : {}) } },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 }, ...(local ? { channel: 'chrome' } : {}) } },
  ],
  webServer: { command: 'npx next start -p 3001', url: 'http://localhost:3001/api/health', reuseExistingServer: true, timeout: 60_000 },
});
