import {defineConfig, devices} from '@playwright/test'
const port=Number(process.env.NOTCH_TEST_PORT??4173)
export default defineConfig({
  testDir:'e2e',workers:1,timeout:60000,
  use:{trace:'retain-on-failure',screenshot:'only-on-failure',baseURL:`http://127.0.0.1:${port}`},
  projects:[{name:'mobile-chromium',use:{...devices['Pixel 7']}},{name:'mobile-webkit',use:{...devices['iPhone 13']}}],
  webServer:{command:`node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port ${port} --strictPort --configLoader native`,url:`http://127.0.0.1:${port}`,reuseExistingServer:!process.env.CI}
})
