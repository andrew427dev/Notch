// Published 0.2.0 UI contract (c001274); candidate UI tests live in e2e/.
import {test,expect,type Page} from '@playwright/test'
import {fillOnEntry} from './first-input'

async function photoRound(page:Page){
  await page.goto('/#/setup')
  await fillOnEntry(page,'새 라운드','코스 이름','사진 수정 검수')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await page.getByRole('button',{name:'사진에서 가져오기',exact:true}).click()
}

async function card(page:Page,first:number){
  const png=await page.evaluate(value=>{
    const canvas=document.createElement('canvas');canvas.width=901;canvas.height=161
    const ctx=canvas.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,901,161);ctx.fillStyle='black';ctx.font='40px Arial'
    for(let j=0;j<=9;j++)ctx.fillRect(j*100,0,1,161)
    for(let i=0;i<=2;i++)ctx.fillRect(0,i*80,901,1)
    for(let seat=0;seat<2;seat++)for(let hole=0;hole<9;hole++)ctx.fillText(String(seat===0&&hole===0?value:4+seat),hole*100+37,seat*80+55)
    return canvas.toDataURL('image/png').split(',')[1]
  },first)
  return {name:'card-'+first+'.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')}
}

test('an unwanted photo can be removed and selected again without leaving the round',async({page})=>{
  await photoRound(page)
  const file=await card(page,4)
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles(file)
  await expect(page.getByRole('img',{name:'card-4.png 카드 전체',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'선택한 사진 제거',exact:true}).click()
  await expect(page.getByRole('figure',{name:'대조할 사진 원본'})).toHaveCount(0)
  await expect(page.getByRole('button',{name:'점수 후보 읽기',exact:true})).toBeDisabled()
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles(file)
  await expect(page.getByRole('img',{name:'card-4.png 카드 전체',exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:'점수 후보 읽기',exact:true})).toBeEnabled()
})

test('removing a conflicting source clears approvals and mobile original view receives focus',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await photoRound(page)
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles([await card(page,4),await card(page,5)])
  await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
  const first=page.locator('section.card').filter({has:page.getByRole('heading',{name:'1번 홀 · 선수 1 · 충돌',exact:true})})
  await expect(first).toBeVisible()
  await first.getByRole('button',{name:'5타 선택',exact:true}).click()
  await expect(page.getByRole('button',{name:'1셀 확인 · 스코어카드에 적용',exact:true})).toBeEnabled()
  await first.getByRole('button',{name:'card-5.png 카드 전체 보기',exact:true}).click()
  const original=page.getByRole('figure',{name:'대조할 사진 원본'})
  await expect(original).toBeFocused()
  await expect(original).toBeInViewport()
  await expect(page.getByLabel('대조할 사진',{exact:true})).toHaveValue('1')
  await page.getByRole('button',{name:'선택한 사진 제거',exact:true}).click()
  await expect(page.getByRole('img',{name:'card-4.png 카드 전체',exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:'0셀 확인 · 스코어카드에 적용',exact:true})).toBeDisabled()
  const remaining=page.locator('section.card').filter({has:page.getByRole('heading',{name:'1번 홀 · 선수 1',exact:true})})
  await expect(remaining).not.toContainText('card-5.png')
  await remaining.getByRole('button',{name:'4타 선택',exact:true}).click()
  await page.getByRole('button',{name:'1셀 확인 · 스코어카드에 적용',exact:true}).click()
  await page.getByLabel('점수 표기',{exact:true}).selectOption('gross')
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('4')
})

test('photo correction keeps source images and reopens review after another tab changes the round',async({page,context})=>{
  await photoRound(page)
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles(await card(page,4))
  await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
  const first=page.locator('#photo-cell-0-0')
  await first.getByRole('button',{name:'4타 선택',exact:true}).click()
  const other=await context.newPage();await other.goto(page.url().replace('/photo/','/live/'))
  await other.getByRole('button',{name:'선수 1 한 타 늘리기',exact:true}).click()
  await expect(other.getByLabel('선수 1 타수',{exact:true})).toHaveValue('+1')
  const conflict=page.getByRole('region',{name:'기록 변경 안내',exact:true})
  if(!await conflict.isVisible())await page.getByRole('button',{name:'1셀 확인 · 스코어카드에 적용',exact:true}).click()
  await expect(conflict).toBeVisible();await expect(first).toContainText('기존 기록 5')
  await expect(page.getByRole('button',{name:'1셀 확인 · 스코어카드에 적용',exact:true})).toBeDisabled()
  await page.getByRole('button',{name:'최신 기록 기준으로 다시 검토',exact:true}).click()
  await expect(page.getByRole('img',{name:'card-4.png 카드 전체',exact:true})).toBeVisible()
  await expect(first).toHaveCount(0)
  await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
  await expect(first).toContainText('기존 기록 5');await expect(page.getByRole('button',{name:'0셀 확인 · 스코어카드에 적용',exact:true})).toBeDisabled()
  await first.getByRole('button',{name:'4타 선택',exact:true}).click()
  await expect(page.getByRole('button',{name:'1셀 확인 · 스코어카드에 적용',exact:true})).toBeEnabled()
  await page.getByRole('button',{name:'1셀 확인 · 스코어카드에 적용',exact:true}).click()
  await expect(page).toHaveURL(/#\/live\//);await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('E')
  await other.close()
})
