import { defineConfig, devices } from '@playwright/test';

const host = '127.0.0.1';
const port = 4201;
const baseURL = `http://${host}:${port}`;

export default defineConfig({
  testDir: './e2e',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm start -- --host ${host} --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
  },
});
