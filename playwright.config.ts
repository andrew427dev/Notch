import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.NOTCH_TEST_PORT ?? 4173);
export default defineConfig({
  testDir: 'e2e', fullyParallel: true, workers: 3, timeout: 60_000,
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure', baseURL: `http://127.0.0.1:${port}` },
  projects: [
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
    { name: 'mobile-webkit', use: { ...devices['iPhone 13'] } },
  ],
  // 먼저 npm run build를 실행한다. 운영에 올릴 dist를 그대로 시험한다.
  webServer: { command: `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`, url: `http://127.0.0.1:${port}`, reuseExistingServer: false },
});
