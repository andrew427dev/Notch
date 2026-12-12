import {readFile} from 'node:fs/promises'
import {expect} from '@playwright/test'

async function saveScores(page, hole, scores, action) {
  const current = page.getByRole('button', {name:`${hole}번 홀`, exact:true})
  await expect(current).toHaveAttribute('aria-current', 'step')
  const notation = page.getByLabel('점수 표기', {exact:true})
  await notation.selectOption('gross')
  await expect(notation).toHaveValue('gross')
  for (const [seat, score] of scores.entries()) {
    // Changing hole or notation remounts these rows. Match the rendered Gross
    // control for this hole before typing, then read its persisted table cell.
    const field = page.getByRole('spinbutton', {name:`선수 ${seat + 1} 타수`, exact:true})
    const row = page.locator('.score-row').filter({has:field})
    const stored = page.locator('.mobile-score-table tbody tr').nth(seat).locator('td').nth(hole - 1)
    const label = `H${hole} P${seat+1} Gross ${score}`
    await expect(field, label).toHaveAccessibleDescription(new RegExp(`${hole}번 홀, 파 \\d+`))
    await expect(row, label).toHaveAttribute('data-state', 'empty')
    await expect(stored, label).toHaveText('—')
    // A default equal to par stays empty until the explicit hole-save button.
    if (await field.inputValue() === String(score)) continue
    await field.fill(String(score))
    await expect(row, label).toHaveAttribute('data-state', 'editing')
    await expect(field, label).toHaveValue(String(score))
    await field.press('Enter')
    await expect(row, label).toHaveAttribute('data-state', 'saved')
    await expect(stored, label).toHaveText(String(score))
    await expect(field, label).toHaveValue(String(score))
  }
  const actionName=action==='next'
    ?/^(?:저장하고 다음 홀|다음 홀|파로 채우고 다음 홀)$/
    :/^(?:현재 홀 저장·결과 보기|파로 채우고 결과 보기|결과 보기)$/
  await page.getByRole('button', {name:actionName, exact:true}).click()
}

async function expectTwoHoleResult(page) {
  const first=page.getByRole('button', {name:'선수 1 상대별 장부', exact:true})
  await first.click()
  const ledger=page.getByRole('region', {name:'선택한 선수의 상대별 장부'})
  await expect(ledger.getByRole('heading', {name:'선수 1', exact:true})).toBeVisible()
  await expect(ledger.locator(':scope > strong')).toHaveText('+2 P')
  const second = page.getByRole('row').filter({has:page.getByRole('button', {name:'선수 2 상대별 장부', exact:true})})
  await expect(second.getByRole('cell').last()).toHaveText('-2')
}

async function requireOffline(page) {
  const failed = await page.evaluate(async () => {
    try {
      await fetch('/?offline-probe=' + crypto.randomUUID(), {cache:'no-store'})
      return false
    } catch {
      return true
    }
  })
  expect(failed).toBe(true)
}

async function downloadBackup(page, origin) {
  await page.goto(origin + '/#/backup')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', {name:'백업 내려받기', exact:true}).click()
  const path = await (await downloading).path()
  if (!path) throw Error('The app did not produce a downloadable backup')
  return readFile(path)
}

// Use the already running Chromium, but isolate both libraries from smoke tests.
export async function verifyOfflineRoundtrip(browser, address, cacheVersion) {
  const origin = new URL(address).origin
  const mobile = {viewport:{width:390, height:844}, isMobile:true, hasTouch:true, serviceWorkers:'allow'}
  const live = await browser.newContext(mobile)
  try {
    const page = await live.newPage()
    await page.goto(origin)
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
    expect(await page.evaluate(key => caches.has(key), cacheVersion)).toBe(true)
    await page.getByRole('button', {name:/^(새 라운드|고급 경기 · 포인트)$/}).click()
    await page.getByLabel('코스 이름').fill('가상 오프라인 복구 점검')
    await page.getByRole('button', {name:'라운드 시작', exact:true}).click()
    await expect(page.getByRole('heading', {name:'실시간 스코어카드'})).toBeVisible()
    const ledger = page.url().replace('/live/', '/result/')
    await saveScores(page, 1, [4,5], 'next')
    await expect(page.getByRole('button', {name:'2번 홀', exact:true})).toHaveAttribute('aria-current', 'step')

    await live.setOffline(true)
    await requireOffline(page)
    await page.reload({waitUntil:'domcontentloaded'})
    await page.setViewportSize({width:844, height:390})
    await page.getByRole('button', {name:'2번 홀', exact:true}).click()
    await saveScores(page, 2, [3,4], 'result')
    await expectTwoHoleResult(page)
    await page.close()

    const reopened = await live.newPage()
    await reopened.goto(ledger)
    await requireOffline(reopened)
    await expectTwoHoleResult(reopened)
    const file = await downloadBackup(reopened, origin)
    const source = JSON.parse(file).data
    const expected = [[4,5], [3,4], ...Array.from({length:7}, () => [null,null])]
    expect(source.rounds).toHaveLength(1)
    expect(source.rounds[0].scores).toEqual(expected)
    expect(source.rounds[0].final).toBeUndefined()

    const clean = await browser.newContext(mobile)
    try {
      const restored = await clean.newPage()
      const empty = JSON.parse(await downloadBackup(restored, origin)).data
      expect(empty.rounds).toEqual([])
      await restored.locator('input[type=file]').setInputFiles({name:'Notch-offline.json', mimeType:'application/json', buffer:file})
      await restored.getByRole('button', {name:'병합 확인', exact:true}).click()
      await expect(restored.getByText('복원을 완료했습니다. 복원 전 보관본으로 되돌릴 수 있습니다.', {exact:true})).toBeVisible()
      await restored.goto(ledger)
      await expectTwoHoleResult(restored)
      const after = JSON.parse(await downloadBackup(restored, origin)).data
      expect(after.rounds).toEqual(source.rounds)
      expect(after.presets).toEqual(source.presets)
    } finally {
      await clean.close()
    }
    return {origin, cacheVersion, browser:'chromium', scores:expected.slice(0,2),
      futureNullCells:14, points:[2,-2], offlineReopen:true, landscape:[844,390], restoreMatched:true}
  } finally {
    await live.close()
  }
}
