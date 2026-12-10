import {test,expect,type Page} from '@playwright/test'
import {readFile} from 'node:fs/promises'

async function downloadBackup(page:Page){
  const pending=page.waitForEvent('download')
  await page.getByRole('button',{name:'백업 내려받기',exact:true}).click()
  const download=await pending
  const buffer=await readFile((await download.path())!)
  return {name:download.suggestedFilename(),buffer,data:JSON.parse(buffer.toString()).data}
}

test('backup reads records saved by another visible window and restores them independently',async({page,context,browser})=>{
  await page.goto('/#/backup')
  await expect(page.getByRole('button',{name:'백업 내려받기',exact:true})).toBeVisible()
  // Keep this view's snapshot stale, as happens when both windows remain visible.
  // The second page still writes through the normal UI and actual IndexedDB.
  await page.evaluate(()=>document.addEventListener('visibilitychange',event=>event.stopImmediatePropagation(),true))
  const writer=await context.newPage()
  await writer.goto('/#/presets')
  await writer.getByRole('button',{name:'프리셋 만들기',exact:true}).click()
  await writer.getByLabel('프리셋 이름',{exact:true}).fill('다른 창에서 저장')
  await writer.getByRole('button',{name:'프리셋 저장',exact:true}).click()
  // The builder's H2 already contains this name while the save is pending.
  // Wait for the completed navigation and the persisted card, not that title.
  await expect(writer).toHaveURL(/#\/presets$/)
  await expect(writer.getByRole('heading',{name:'다른 창에서 저장',level:3,exact:true})).toBeVisible()
  await writer.goto('/#/setup')
  await writer.getByLabel('코스 이름').fill('백업에 포함할 라운드')
  await writer.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await writer.getByLabel('선수 1 타수',{exact:true}).fill('+2')
  await writer.getByRole('button',{name:/^(?:다음 홀|파로 채우고 다음 홀)$/,exact:true}).click()
  await expect(writer.getByRole('heading',{name:'02번 홀',exact:true})).toBeVisible()
  const backup=await downloadBackup(page)
  expect(backup.data.presets.map((p:{name:string})=>p.name)).toEqual(['다른 창에서 저장'])
  expect(backup.data.rounds[0].title).toBe('백업에 포함할 라운드')
  expect(backup.data.rounds[0].scores[0]).toEqual([6,4])

  const clean=await browser.newContext()
  try{
    const restored=await clean.newPage()
    await restored.goto(new URL('/#/backup',page.url()).href)
    await restored.locator('input[type=file]').setInputFiles({name:backup.name,mimeType:'application/json',buffer:backup.buffer})
    await restored.getByRole('button',{name:'병합 확인',exact:true}).click()
    await expect(restored.getByText('복원을 완료했습니다. 복원 전 보관본으로 되돌릴 수 있습니다.',{exact:true})).toBeVisible()
    const exported=await downloadBackup(restored)
    expect(exported.data.rounds).toEqual(backup.data.rounds)
    expect(exported.data.presets).toEqual(backup.data.presets)
  }finally{await clean.close()}
})

test('a failed current read reports an error without downloading a stale snapshot',async({page})=>{
  await page.goto('/#/backup')
  const button=page.getByRole('button',{name:'백업 내려받기',exact:true})
  await expect(button).toBeVisible()
  const downloads:string[]=[]
  page.on('download',download=>downloads.push(download.suggestedFilename()))
  await page.evaluate(()=>{
    IDBDatabase.prototype.transaction=function(){throw new DOMException('읽기 실패','InvalidStateError')}
  })
  await button.click()
  await expect(page.getByRole('alert')).toContainText('기록 저장소를 열지 못했습니다')
  await expect(button).toBeEnabled()
  expect(downloads).toEqual([])
})

test.describe('backup filename in local time',()=>{
  test.use({timezoneId:'Asia/Seoul'})
  test('uses the Korean calendar date after midnight',async({page})=>{
    await page.clock.setFixedTime(new Date('2026-12-02T15:30:00Z'))
    await page.goto('/#/backup')
    expect((await downloadBackup(page)).name).toBe('Notch-2026-12-03.json')
  })
})
