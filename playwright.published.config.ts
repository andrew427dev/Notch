import {defineConfig,devices} from '@playwright/test'
import {latestRelease} from './scripts/release.mjs'
const {release}=latestRelease()
const origins=[...new Set<string>([release.appUrl,release.deployment])]
const [major,minor,patch]=release.version.split('.').map(Number)
const hasAuditFixes=major>0||minor>2||(minor===2&&patch>=1)
export default defineConfig({
  testDir:'.',
  testMatch:['e2e/deep-input.spec.ts','e2e/photo-audit.spec.ts','e2e/ui-audit.spec.ts','e2e/ux-release.spec.ts','published-e2e/records.spec.ts',...(hasAuditFixes?['e2e/audit-followup.spec.ts']:[])],
  workers:1,timeout:60000,retries:0,
  reporter:[['list'],['html',{outputFolder:'published-playwright-report',open:'never'}]],
  use:{trace:'retain-on-failure',screenshot:'only-on-failure'},
  projects:origins.flatMap((baseURL,i)=>[
    {name:`origin-${i+1}-chromium`,use:{...devices['Pixel 7'],baseURL}},
    {name:`origin-${i+1}-webkit`,use:{...devices['iPhone 13'],baseURL}}
  ])
})
