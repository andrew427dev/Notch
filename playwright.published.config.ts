import {defineConfig,devices} from '@playwright/test'
import {latestRelease,releaseOrigins} from './scripts/release.mjs'
const {release}=latestRelease()
const origins:string[]=releaseOrigins(release)
const [major,minor,patch]=release.version.split('.').map(Number)
const atLeastPatch=(minimum:number)=>major>0 || minor>2 || (minor===2 && patch>=minimum)
const hasAuditFixes=atLeastPatch(1)
const hasNewScorecard=atLeastPatch(2)
const hasDataFixes=atLeastPatch(3)
const hasScoreTransitionGuard=atLeastPatch(6)
const suites=hasNewScorecard
  ? [
      'e2e/deep-input.spec.ts','e2e/photo-audit.spec.ts','e2e/ui-audit.spec.ts','e2e/ux-release.spec.ts',
      hasDataFixes?'published-e2e/records.spec.ts':'published-e2e/v0.2.0/records.spec.ts',
      'e2e/ux-improvements.spec.ts'
    ]
  : ['published-e2e/v0.2.0/*.spec.ts']
if(hasAuditFixes) suites.push('e2e/audit-followup.spec.ts')
if(hasDataFixes) suites.push('e2e/match-settlement.spec.ts','e2e/photo-preservation.spec.ts','e2e/round-write.spec.ts')
if(atLeastPatch(4)) suites.push('e2e/history-lineage.spec.ts')
if(atLeastPatch(5)) suites.push(
  'e2e/preset-recovery.spec.ts', 'e2e/concurrent-editors.spec.ts', 'e2e/photo-par-and-install.spec.ts'
)
if(atLeastPatch(7)) suites.push('e2e/preset-import-race.spec.ts')
if(atLeastPatch(8)) suites.push('e2e/backup-current.spec.ts','e2e/score-course-conflict.spec.ts')
export default defineConfig({
  testDir:'.',
  testMatch:suites.map(path=>`**/${path}`),
  workers:Math.min(2,origins.length),timeout:60000,retries:0,
  reporter:[['list'],['html',{outputFolder:'published-playwright-report',open:'never'}]],
  use:{trace:'retain-on-failure',screenshot:'only-on-failure'},
  projects:origins.flatMap((baseURL,i)=>[
    {name:`origin-${i+1}-chromium`,metadata:{hasDataFixes,hasScoreTransitionGuard},workers:1,use:{...devices['Pixel 7'],baseURL}},
    {name:`origin-${i+1}-webkit`,metadata:{hasDataFixes,hasScoreTransitionGuard},workers:1,use:{...devices['iPhone 13'],baseURL}}
  ])
})
