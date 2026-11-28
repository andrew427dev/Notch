import {defineConfig, devices} from '@playwright/test'
export default defineConfig({
  testDir:'e2e',workers:1,timeout:60000,
  use:{trace:'retain-on-failure',screenshot:'only-on-failure',baseURL:'http://127.0.0.1:4173'},
  projects:[{name:'mobile-chromium',use:{...devices['Pixel 7']}},{name:'mobile-webkit',use:{...devices['iPhone 13']}}],
  webServer:{command:'npx --no-install vite preview --host 127.0.0.1 --port 4173 --strictPort',url:'http://127.0.0.1:4173',reuseExistingServer:!process.env.CI}
})
