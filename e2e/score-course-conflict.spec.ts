import {test, expect, type Page} from '@playwright/test'

async function startRound(page: Page, handicap = 0) {
  await page.goto('/#/setup')
  await page.getByLabel('코스 이름', {exact:true}).fill('타수 초안 보존')
  if (handicap) {
    await page.locator('.player-handicap').first().locator('summary').click()
    await page.getByLabel('1번 선수 플레이 핸디', {exact:true}).fill(String(handicap))
  }
  await page.getByRole('button', {name:'라운드 시작', exact:true}).click()
  await expect(page.getByRole('heading', {name:'01번 홀', exact:true})).toBeVisible()
}

async function savedScore(page: Page) {
  return page.evaluate(() => new Promise<number | null>((resolve, reject) => {
    const open = indexedDB.open('golf-ledger', 1)
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const read = db.transaction('library').objectStore('library').get('current')
      read.onerror = () => { db.close(); reject(read.error) }
      read.onsuccess = () => { db.close(); resolve(read.result.rounds[0].scores[0][0]) }
    }
  }))
}

async function refresh(page: Page) {
  await page.bringToFront()
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
}

const score = (page: Page) => page.getByLabel('선수 1 타수', {exact:true})
const row = (page: Page) => page.locator('.score-row').first()

test('saving course par preserves an invalid score draft until explicitly discarded', async ({page}) => {
  await startRound(page)
  await score(page).fill('-')
  await page.getByText('코스 파·난도 수정', {exact:true}).click()
  await page.getByRole('button', {name:'1번 홀 파 5', exact:true}).click()
  await page.getByRole('button', {name:'코스 변경 저장', exact:true}).click()
  await expect(page.locator('.live-position')).toContainText('PAR 5')
  await expect(score(page)).toHaveValue('-')
  await expect(score(page)).toHaveAttribute('data-dirty', 'true')
  await expect(row(page)).toContainText('내 입력 기준은 파 4')
  await page.getByRole('button', {name:/^(?:다음 홀|파로 채우고 다음 홀)$/, exact:true}).click()
  await expect(page.getByRole('heading', {name:'01번 홀', exact:true})).toBeVisible()
  expect(await savedScore(page)).toBeNull()
  await row(page).getByRole('button', {name:'저장된 값 사용', exact:true}).click()
  await expect(score(page)).toHaveValue('E')
  await expect(score(page)).not.toHaveAttribute('data-dirty', 'true')
  await expect(row(page).getByRole('button', {name:'내 입력 다시 저장'})).toHaveCount(0)
  expect(await savedScore(page)).toBeNull()
})

test('editing a retained invalid score uses the newly saved course par', async ({page}) => {
  await startRound(page)
  await score(page).fill('-')
  await page.getByText('코스 파·난도 수정', {exact:true}).click()
  await page.getByRole('button', {name:'1번 홀 파 5', exact:true}).click()
  await page.getByRole('button', {name:'코스 변경 저장', exact:true}).click()
  await expect(row(page)).toContainText('내 입력 기준은 파 4')
  await score(page).fill('-1')
  await score(page).press('Enter')
  await expect.poll(() => savedScore(page)).toBe(4)
  await expect(score(page)).toHaveValue('-1')
  await expect(row(page)).toContainText('저장됨')
})

for (const notation of ['relative', 'net'] as const) {
  test(`${notation} retry preserves the original gross score after another tab changes its context`, async ({page, context}) => {
    await startRound(page, notation === 'net' ? 1 : 0)
    if (notation === 'net') await page.getByLabel('점수 표기', {exact:true}).selectOption('net')
    const other = await context.newPage()
    await other.goto(page.url())
    await other.getByText('코스 파·난도 수정', {exact:true}).click()
    if (notation === 'net') {
      await other.getByLabel('1번 난도', {exact:true}).fill('2')
      await other.getByLabel('2번 난도', {exact:true}).fill('1')
    } else {
      await other.getByRole('button', {name:'1번 홀 파 5', exact:true}).click()
    }
    // Commit the other view without blurring the score draft first.
    await page.bringToFront()
    await score(page).fill(notation === 'net' ? '6' : '+3')
    await other.getByRole('button', {name:'코스 변경 저장', exact:true}).dispatchEvent('click')
    await expect(other.getByRole('button', {name:'코스 변경 취소', exact:true})).toHaveCount(0)
    await refresh(page)
    await expect(score(page)).toHaveValue(notation === 'net' ? '6' : '+3')
    await expect(score(page)).toHaveAttribute('data-dirty', 'true')
    await expect(row(page)).toContainText(notation === 'net' ? '내 입력 기준은 파 4 · 홀 핸디 1' : '내 입력 기준은 파 4 · 홀 핸디 0')
    expect(await savedScore(page)).toBeNull()
    await row(page).getByRole('button', {name:'내 입력 다시 저장', exact:true}).click()
    await expect.poll(() => savedScore(page)).toBe(7)
    await expect(score(page)).toHaveValue(notation === 'net' ? '7' : '+2')
    await expect(row(page)).toContainText('저장됨')
    await page.reload()
    if (notation === 'net') await page.getByLabel('점수 표기', {exact:true}).selectOption('net')
    await expect(score(page)).toHaveValue(notation === 'net' ? '7' : '+2')
  })
}
