import {expect,test,type Page} from '@playwright/test'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {mediaTypes} from '../scripts/release-assets.mjs'
import {defaults} from '../src/engine'
import {empty,exportBackup,finalize,parseBackup,type Saved} from '../src/records'

const release = JSON.parse(readFileSync(new URL('../docs/releases/v015-notch-address.json', import.meta.url),'utf8'))

function mixedLibrary() {
  const old: Saved = {
    id:'v015-final', title:'이전 엔진 확정본', date:'2026-12-01', engine:'2.1.0',
    environment:'screen', rules:defaults(), revision:0, events:[],
    players:[{id:'a',name:'가',handicap:0},{id:'b',name:'나',handicap:0}],
    holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})), scores:Array.from({length:9},()=>[4,5])
  }
  const draft: Saved = {...structuredClone(old), id:'new-draft', title:'새 엔진 진행 중', engine:'2.1.1'}
  draft.scores[8][0] = null
  finalize(old)
  return {...empty(), rounds:[old,draft]}
}

async function restore(page: Page, bytes: Buffer) {
  await page.locator('input[type=file]').setInputFiles({name:'Notch.json', mimeType:'application/json', buffer:bytes})
  await page.getByLabel('복원 방식').selectOption('replace')
  await page.getByRole('button',{name:'현재 기록 전체 교체 확인',exact:true}).click()
  await expect(page.getByText('복원을 완료했습니다. 복원 전 보관본으로 되돌릴 수 있습니다.',{exact:true})).toBeVisible()
}

async function backup(page: Page) {
  const download = page.waitForEvent('download')
  await page.getByRole('button',{name:'백업 내려받기',exact:true}).click()
  const path = await (await download).path()
  if (!path) throw Error('Backup download did not produce a file')
  return readFile(path)
}

test('새 엔진 기록을 v015의 백업 직접 주소로 내보내고 후보에서 다시 복원한다', async ({page,context,browser,baseURL}) => {
  const zip = process.env.NOTCH_ROLLBACK_ZIP
  if (!zip || !baseURL) throw Error('Provide NOTCH_ROLLBACK_ZIP and a candidate preview')
  expect(createHash('sha256').update(readFileSync(zip)).digest('hex')).toBe(release.uploadZipSha256)
  const expected = mixedLibrary()
  const backupURL = new URL('/#/backup',baseURL).href
  await page.goto(backupURL)
  await restore(page,Buffer.from(exportBackup(expected)))
  const before = await backup(page)
  expect(parseBackup(before.toString()).rounds).toEqual(expected.rounds)

  // Only a new tab on the same origin receives the old bundle. The open
  // candidate tab and its IndexedDB are left in place, as during a rollback.
  const legacy = await context.newPage()
  await legacy.route(new URL('/**',baseURL).href, async route => {
    const pathname = new URL(route.request().url()).pathname
    const path = pathname === '/' ? 'index.html' : pathname.slice(1)
    if (!Object.hasOwn(release.assets,path)) return route.fulfill({status:404})
    const body = execFileSync('unzip',['-p',zip,path])
    await route.fulfill({body, contentType:mediaTypes(path)[0], headers:release.securityHeaders})
  })
  await legacy.goto(backupURL)
  const legacyScript = Object.keys(release.assets).find(path=>path.startsWith('assets/index-') && path.endsWith('.js'))
  expect(legacyScript).toBeTruthy()
  await expect(legacy.locator('script[type=module]')).toHaveAttribute('src','/'+legacyScript)
  const rescued = await backup(legacy)
  expect(rescued.equals(before)).toBe(true)

  // A fresh profile proves the recovered file is sufficient on its own.
  const clean = await browser.newContext({serviceWorkers:'block'})
  try {
    const restored = await clean.newPage()
    await restored.goto(backupURL)
    await restore(restored,rescued)
    expect(parseBackup((await backup(restored)).toString()).rounds).toEqual(expected.rounds)
  } finally {
    await clean.close()
  }
})
