import {defineConfig,devices} from '@playwright/test'
import {readFileSync,readdirSync} from 'node:fs'
const file=readdirSync('docs/releases').filter(n=>n.endsWith('.json')).sort().at(-1)!
const release=JSON.parse(readFileSync('docs/releases/'+file,'utf8'))
const origins=[...new Set<string>([release.appUrl,release.deployment])]
export default defineConfig({
  testDir:'.',
  testMatch:['e2e/deep-input.spec.ts','e2e/photo-audit.spec.ts','e2e/ui-audit.spec.ts','e2e/ux-release.spec.ts','published-e2e/records.spec.ts'],
  workers:1,timeout:60000,retries:0,
  reporter:[['list'],['html',{outputFolder:'published-playwright-report',open:'never'}]],
  use:{trace:'retain-on-failure',screenshot:'only-on-failure'},
  projects:origins.flatMap((baseURL,i)=>[
    {name:`origin-${i+1}-chromium`,use:{...devices['Pixel 7'],baseURL}},
    {name:`origin-${i+1}-webkit`,use:{...devices['iPhone 13'],baseURL}}
  ])
})
