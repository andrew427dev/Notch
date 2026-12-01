import {defineConfig} from '@playwright/test'
import candidate from './playwright.config'

export default defineConfig({
  ...candidate,
  testDir: 'rollback-e2e',
  use: {...candidate.use, serviceWorkers: 'block'}
})
