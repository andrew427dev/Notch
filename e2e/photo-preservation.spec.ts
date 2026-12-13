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

test('dark personal-card mapping keeps the selected player and preserves separate grid settings',async({page})=>{
  await page.goto('/#/setup')
  await page.getByLabel('코스 이름').fill('양식별 판독')
  await page.getByRole('radio',{name:'스크린',exact:true}).check()
  await page.getByLabel('홀 수',{exact:true}).selectOption('18')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await page.getByRole('button',{name:'사진에서 가져오기',exact:true}).click()
  const png=await page.evaluate(()=>{
    const c=document.createElement('canvas')
    c.width=960;c.height=830
    const ctx=c.getContext('2d')!
    ctx.fillStyle='#171717';ctx.fillRect(0,0,c.width,c.height)
    ctx.font='32px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
    for(let half=0;half<2;half++){
      const top=15+half*400
      ctx.fillStyle='#d4d4d4';ctx.fillRect(20,top,920,72)
      ctx.fillStyle='#eee'
      for(let j=0;j<9;j++){
        const x=20+920*(.12+.793*(j+.5)/9)
        ctx.fillText('4',x,top+115)
        ctx.fillText(half===0?'1':'-1',x,top+197)
      }
      ctx.fillText(half===0?'9':'-9',900,top+197)
    }
    return c.toDataURL().split(',')[1]
  })
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles({name:'dark-personal.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
  await page.getByText('1 · dark-personal.png',{exact:true}).click()
  await page.getByText('인식 영역·고급 매핑',{exact:true}).click()
  const layout=page.getByLabel('카드 양식',{exact:true})
  const startHole=page.getByLabel('첫 홀 번호',{exact:true})
  await expect(page.getByRole('group',{name:'일반 표로 감지될 때 적용',exact:true})).toBeVisible()
  await startHole.fill('10')
  await page.getByLabel('선수 행 1',{exact:true}).selectOption('1')
  await page.getByLabel('개인 카드 선수',{exact:true}).selectOption('1')
  await page.getByLabel('사진 배경',{exact:true}).selectOption('dark')
  await layout.selectOption('personal')
  await expect(startHole).toHaveCount(0)
  await expect(page.getByLabel('선수 행 1',{exact:true})).toHaveCount(0)
  await expect(page.getByLabel('왼쪽 %',{exact:true})).toBeVisible()
  await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
  await page.getByLabel('검토 범위',{exact:true}).selectOption('all')
  const first=page.locator('#photo-cell-0-1'),last=page.locator('#photo-cell-17-1')
  await expect(page.locator('section.card[id^="photo-cell-"]')).toHaveCount(18)
  await first.getByRole('button',{name:'5타 선택',exact:true}).click()
  await expect(last.getByRole('button',{name:'3타 선택',exact:true})).toBeVisible()
  await layout.selectOption('grid')
  await expect(page.getByLabel('개인 카드 선수',{exact:true})).toHaveCount(0)
  await expect(startHole).toHaveValue('10')
  await expect(page.getByLabel('선수 행 1',{exact:true})).toHaveValue('1')
  await expect(page.getByLabel('사진 배경',{exact:true})).toHaveValue('dark')
  await layout.selectOption('auto')
  await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
  await expect(first.getByRole('button',{name:'5타 선택',exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:'0셀 확인 · 스코어카드에 적용',exact:true})).toBeDisabled()
})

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
  const manual=cell.getByLabel(/적용할 타수 \(빈칸은 건너뜀\)/)
  const approve=page.getByRole('button',{name:'1셀 확인 · 스코어카드에 적용',exact:true})
  await manual.fill('7')
  await expect(approve).toBeEnabled()
  const staleApply=test.info().project.metadata.hasPhotoReviewFixes===false?approve:page.getByRole('button',{name:'0셀 확인 · 스코어카드에 적용',exact:true})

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
  await expect(staleApply).toBeDisabled()

  for(const row of target.scores)row.fill(4)
  finalize(target)
  await replaceLibrary(other,data)
  await refreshReview()
  await expect(page.getByRole('heading',{name:'검토 중 라운드가 확정되었습니다'})).toBeVisible()
  await expect(manual).toHaveValue('7')
  await expect(staleApply).toBeDisabled()

  data.rounds=[]
  await replaceLibrary(other,data)
  await refreshReview()
  await expect(page.getByRole('heading',{name:'검토 중 라운드가 보관함에서 사라졌습니다'})).toBeVisible()
  await expect(page.getByRole('img',{name:'scores.png 카드 전체'})).toBeVisible()
  await expect(manual).toHaveValue('7')
  await expect(staleApply).toBeDisabled()
})

test('photo re-review refreshes the parent title and distinguishes the changed target from changed players',async({page,context})=>{
  test.skip(test.info().project.metadata.hasPhotoReviewFixes===false,'Photo re-review labels start in 0.4.2')
  await page.goto('/#/setup')
  await page.getByLabel('코스 이름').fill('이전 경기명')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await page.getByRole('button',{name:'사진에서 가져오기',exact:true}).click()
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC','base64')
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles({name:'card.png',mimeType:'image/png',buffer:png})
  const read=page.getByRole('button',{name:'점수 후보 읽기',exact:true})
  await expect(read).toBeEnabled()
  const other=await context.newPage()
  try{
    await other.goto(new URL('/#/backup',page.url()).href)
    const download=other.waitForEvent('download')
    await other.getByRole('button',{name:'백업 내려받기',exact:true}).click()
    const data:Library=JSON.parse(await readFile((await (await download).path())!,'utf8')).data
    async function replaceAndRefresh(){
      await replaceLibrary(other,data)
      await page.bringToFront()
      await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
      await expect(page.getByRole('region',{name:'기록 변경 안내'})).toBeVisible()
    }
    const review=page.getByRole('button',{name:'최신 기록 기준으로 다시 검토',exact:true})
    const title=page.locator('.hero h2')
    data.rounds[0].title='최신 경기명'
    await replaceAndRefresh()
    await expect(title).toHaveText('이전 경기명')
    await review.click()
    await expect(title).toHaveText('최신 경기명')
    await expect(read).toBeDisabled()
    const check=page.getByRole('checkbox',{name:/경기명 변경/})
    await expect(check).toBeVisible()
    await expect(page.getByRole('checkbox',{name:/선수 구성/})).toHaveCount(0)
    await check.click()
    await expect(check).toHaveCount(0)
    await expect(read).toBeEnabled()
    data.rounds[0].players.reverse()
    await replaceAndRefresh()
    await review.click()
    await expect(check).toHaveCount(0)
    await expect(read).toBeDisabled()
    const playerCheck=page.getByRole('checkbox',{name:/선수 구성 변경/})
    await playerCheck.click()
    await expect(playerCheck).toHaveCount(0)
    await expect(read).toBeEnabled()
    await expect(title).toHaveText('최신 경기명')
    await expect(page.getByRole('img',{name:'card.png 카드 전체'})).toBeVisible()
  }finally{await other.close()}
})
