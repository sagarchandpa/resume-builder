/* ==========================================================================
   playwright.config.js — automated test configuration (dev only)
   --------------------------------------------------------------------------
   The application ships with no dependencies. This file, package.json and the
   tests/ folder exist only so `npm test` can drive a real browser against the
   local server. Nothing here is loaded by index.html.

   The webServer block starts tools/serve.py if it is not already running, so a
   fresh clone can run `npm test` with no setup beyond `npm install`.
   ========================================================================== */
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  expect: { timeout: 15000 },

  reporter: [['list']],

  use: {
    baseURL: 'http://127.0.0.1:8000',
    trace: 'retain-on-failure',
    /* Downloads are the whole point of these tests. */
    acceptDownloads: true
  },

  projects: [
    {
      name: 'chromium',
      use: Object.assign({}, devices['Desktop Chrome'], { viewport: { width: 1440, height: 900 } })
    }
  ],

  webServer: {
    command: 'python3 tools/serve.py 8000',
    url: 'http://127.0.0.1:8000',
    reuseExistingServer: true,
    timeout: 30000
  }
});
