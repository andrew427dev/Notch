import {defineConfig,devices} from '@playwright/test'
import {latestRelease,releaseOrigins} from './scripts/release.mjs'
const {release}=latestRelease()
const origins:string[]=releaseOrigins(release)
const [major,minor,patch]=release.version.split('.').map(Number)
const atLeastPatch=(minimum:number)=>major>0 || minor>2 || (minor===2 && patch>=minimum)
const hasFollowup=major>0 || minor>=3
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
// The synthetic OCR quality measurement remains a candidate-build test.
// Published photo suites already exercise the deployed worker and approval flow.
if(hasFollowup)suites.push(
  'e2e/input-position.spec.ts','e2e/library-followup.spec.ts','e2e/result-sharing.spec.ts',
  'e2e/photo-followup.spec.ts','e2e/setup-design.spec.ts','e2e/backup-followup.spec.ts'
)
const hasQuickRound=major>0 || minor>=4
const hasPhotoReviewFixes=major>0||minor>4||(minor===4&&patch>=2)
if(hasPhotoReviewFixes)suites.push(
  'e2e/photo-042.spec.ts','e2e/summary-consistency.spec.ts',
  'e2e/share-fresh.spec.ts','e2e/preset-merge.spec.ts'
)
const hasBranchReview=major>0||minor>4||(minor===4&&patch>=3)
if(hasBranchReview)suites.push('e2e/input-043.spec.ts','e2e/photo-043.spec.ts','e2e/backup-043.spec.ts','e2e/offline-043.spec.ts')
const legacyHome=major===0&&(minor<4||minor===4&&patch===0)
if(hasQuickRound)suites.push('e2e/quick-round.spec.ts','e2e/quick-layout.spec.ts')
if(!legacyHome)suites.push(
  'e2e/quick-stability.spec.ts','e2e/quick-rates.spec.ts','e2e/home-stability.spec.ts',
  'e2e/advanced-041.spec.ts','e2e/backup-snapshots.spec.ts','e2e/photo-041.spec.ts'
)
// Preserve the published UI contract for older manifests while the working
// tree advances. The dedicated 0.2.0 snapshot is intentionally left alone.
const selectedSuites=hasFollowup?suites:suites.map(path=>
  path.startsWith('e2e/')||path==='published-e2e/records.spec.ts'
    ?'published-e2e/v0.2.8/'+path.split('/').at(-1)
    :path
)

// Focus on the approved preview scenarios. The release suite remains unchanged.
const previewSuites=[
  'published-e2e/returning-user.spec.ts','e2e/input-043.spec.ts','e2e/offline-043.spec.ts',
  'e2e/backup-043.spec.ts','e2e/photo-043.spec.ts','e2e/share-fresh.spec.ts','e2e/preset-merge.spec.ts',
  'e2e/summary-consistency.spec.ts','e2e/photo-042.spec.ts','e2e/photo-041.spec.ts',
  'e2e/photo-preservation.spec.ts','e2e/quick-round.spec.ts','e2e/quick-rates.spec.ts',
  'e2e/backup-snapshots.spec.ts','e2e/home-stability.spec.ts'
]
const targets=release.environment==='preview'?previewSuites:selectedSuites
export default defineConfig({
  testDir:'.',
  testMatch:targets.map(path=>`**/${path}`),
  workers:process.env.CI?Math.min(4,origins.length*2):Math.min(2,origins.length),timeout:60000,retries:0,
  reporter:[['list'],['html',{outputFolder:'published-playwright-report',open:'never'}]],
  use:{trace:'retain-on-failure',screenshot:'only-on-failure'},
  projects:origins.flatMap((baseURL,i)=>[
    {name:`origin-${i+1}-chromium`,metadata:{legacyHome,hasBranchReview,hasPhotoReviewFixes,hasDataFixes,hasScoreTransitionGuard,hasFollowup},workers:1,use:{...devices['Pixel 7'],baseURL}},
    {name:`origin-${i+1}-webkit`,metadata:{legacyHome,hasBranchReview,hasPhotoReviewFixes,hasDataFixes,hasScoreTransitionGuard,hasFollowup},workers:1,
      // This WebKit case disconnects a local dist/ server in the candidate suite.
      // Published WebKit offline launch is verified separately on both real origins.
      grepInvert:hasQuickRound ? /quick round: keyboard, explicit gaps, undo and offline restore$/ : undefined,
      use:{...devices['iPhone 13'],baseURL}}
  ])
})
