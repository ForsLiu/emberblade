import { defineConfig } from '@playwright/test';

// Cloud sessions provide a pre-installed Chrome via CHROME_PATH; CI uses Playwright's own Chromium.
const chromePath = process.env.CHROME_PATH;
const launchArgs = ['--autoplay-policy=no-user-gesture-required'];
if (chromePath) launchArgs.push('--no-sandbox');

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results/artifacts',
  timeout: 240_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  // CI runners have 4 cores; the three long fullrun screens (BACKLOG 34) run side by side
  workers: 3,
  retries: 0,
  // The phones are paused (the project's owner, 2026-12-25; BACKLOG 233): the tests of a phone screen say so at the start
  // of their name. To bring them back take this line out and see SECOND and THIRD in tests/e2e/helpers.ts.
  grepInvert: /(^|\s)(l|p|p1|n|s|m_land|m_port|land|port|portrait|landscape): /,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173/',
    trace: 'off',
    launchOptions: {
      args: launchArgs,
      ...(chromePath ? { executablePath: chromePath } : {}),
    },
  },
  webServer: {
    // Test the production build so the relative base path is covered too
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/',
    // Never reuse a stale preview server: it would silently test an old build
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
