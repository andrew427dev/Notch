import {test,expect,type Page} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {finalize,type Library} from '../src/records'

async function replaceLibrary(page:Page,data:Library){
  const raw=JSON.stringify({format:'golf-ledger',schemaVersion:1,data})
  await page.locator('input[type=file]').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(raw)})
  await page.getByLabel('복원 방식').selectOption('replace')
  await page.getByRole('button',{name:'현재 기록 전체 교체 확인',exact:true}).click()
  await expect(page.getByRole('button',{name:'현재 기록 전체 교체 확인',exact:true})).toHaveCount(0)
}

test('photo edits survive a same-revision replacement, finalization and removal in another tab',async({page,context})=>{
  await page.goto('/#/setup')
  await page.getByLabel('코스 이름').fill('사진 보존 시험')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await page.getByRole('button',{name:'사진에서 가져오기',exact:true}).click()
  const png=await page.evaluate(()=>{
    const canvas=document.createElement('canvas')
    canvas.width=720;canvas.height=120
    const ctx=canvas.getContext('2d')!
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.fillStyle='black';ctx.font='32px Arial'
    for(let row=0;row<2;row++)for(let hole=0;hole<9;hole++)ctx.fillText('4',hole*80+31,row*60+42)
    return canvas.toDataURL().split(',')[1]
  })
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles({name:'scores.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
  await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
  const cell=page.locator('#photo-cell-0-0')
  const manual=cell.getByLabel('적용할 타수 (빈칸은 건너뜀)',{exact:true})
  const approve=page.getByRole('button',{name:'1셀 확인 · 스코어카드에 적용',exact:true})
  await manual.fill('7')
  await expect(approve).toBeEnabled()

  const other=await context.newPage()
  await other.goto(new URL('/#/backup',page.url()).href)
  const download=other.waitForEvent('download')
  await other.getByRole('button',{name:'백업 내려받기',exact:true}).click()
  const backup=JSON.parse(await readFile((await (await download).path())!,'utf8'))
  const data:Library=backup.data
  const target=data.rounds[0]
  target.players.reverse()
  target.scores[0]=[3,4]
  await replaceLibrary(other,data)

  // Some headless engines keep both tabs visible. Trigger the same refresh
  // that the application receives when the user returns to the review tab.
  async function refreshReview(){
    await page.bringToFront()
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
  }
  await refreshReview()
  await expect(page.getByRole('heading',{name:'검토 중 라운드가 변경되었습니다'})).toBeVisible()
  await expect(cell.getByRole('heading')).toContainText('선수 1')
  await expect(manual).toHaveValue('7')
  await expect(approve).toBeDisabled()

  for(const row of target.scores)row.fill(4)
  finalize(target)
  await replaceLibrary(other,data)
  await refreshReview()
  await expect(page.getByRole('heading',{name:'검토 중 라운드가 확정되었습니다'})).toBeVisible()
  await expect(manual).toHaveValue('7')
  await expect(approve).toBeDisabled()

  data.rounds=[]
  await replaceLibrary(other,data)
  await refreshReview()
  await expect(page.getByRole('heading',{name:'검토 중 라운드가 보관함에서 사라졌습니다'})).toBeVisible()
  await expect(page.getByRole('img',{name:'scores.png 카드 전체'})).toBeVisible()
  await expect(manual).toHaveValue('7')
  await expect(approve).toBeDisabled()
})
