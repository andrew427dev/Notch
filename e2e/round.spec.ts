import {test,expect,type Page} from '@playwright/test'
async function create(page:Page){
  await page.goto('/');await page.getByRole('button',{name:'새 라운드',exact:true}).click()
  await page.getByLabel('코스 이름').fill('검증 코스');await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(page.getByRole('heading',{name:'실시간 스코어카드'})).toBeVisible()
}
async function printCard(page:Page,first:number){
  const png=await page.evaluate(n=>{const c=document.createElement('canvas');c.width=901;c.height=161;const x=c.getContext('2d')!;x.fillStyle='white';x.fillRect(0,0,c.width,c.height);x.fillStyle='black';x.font='40px Arial'
    for(let j=0;j<=9;j++)x.fillRect(j*100,0,1,161)
    for(let i=0;i<=2;i++)x.fillRect(0,i*80,901,1)
    for(let r=0;r<2;r++)for(let h=0;h<9;h++)x.fillText(String(r===0&&h===0?n:4+r),h*100+37,r*80+55)
    return c.toDataURL('image/png').split(',')[1]},first)
  return {name:'card-'+first+'.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')}
}
test('preset reuse, snapshot, offline reload, frozen report and backup restore',async({page,context,browser})=>{
  await page.goto('/');await page.getByRole('button',{name:'나만의 프리셋',exact:true}).click()
  await page.getByRole('button',{name:'프리셋 만들기'}).click()
  await page.getByLabel('타당 기준 P').fill('10');await page.getByLabel('프리셋 이름').fill('주말 10P')
  await page.getByRole('button',{name:'프리셋 저장'}).click();await page.getByRole('button',{name:'이 룰로 시작'}).click()
  await page.getByLabel('코스 이름').fill('한빛');await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(page.getByText('오프라인 준비됨')).toBeVisible()
  await page.evaluate(()=>navigator.serviceWorker.controller?Promise.resolve():new Promise<void>(ok=>navigator.serviceWorker.addEventListener('controllerchange',()=>ok(),{once:true})))
  await context.setOffline(true);await page.reload()
  for(let h=1;h<=9;h++){
    for(const [i,v] of [[1,'4'],[2,'5']] as const){const input=page.getByLabel('선수 '+i+' 타수',{exact:true});await input.fill(v);await input.press('Enter');await expect(input).toHaveValue(v)}
    if(h<9)await page.getByRole('button',{name:'다음 홀',exact:true}).click()
  }
  await page.getByRole('button',{name:'실시간 결과',exact:true}).click();await expect(page.getByRole('heading',{name:'선수 1 +90 P'})).toBeVisible()
  await page.getByRole('button',{name:'결과 확정'}).click();await expect(page.getByRole('button',{name:'정정 사본 만들기'})).toBeVisible()
  await page.getByRole('button',{name:'라운드 기록',exact:true}).click();await page.getByRole('button',{name:'백업 및 복원'}).click()
  const download=page.waitForEvent('download');await page.getByRole('button',{name:'백업 내려받기'}).click();const path=await (await download).path()
  const fresh=await browser.newContext();try{const p=await fresh.newPage();await p.goto('http://127.0.0.1:4173/#/backup');await p.locator('input[type=file]').setInputFiles(path!);await p.getByRole('button',{name:'병합 확인'}).click();await expect(p.getByText('복원을 완료했습니다.')).toBeVisible();await p.goto('http://127.0.0.1:4173/#/history');await p.getByRole('button',{name:/한빛.*확정/}).click();await expect(p.getByRole('heading',{name:'선수 1 +90 P'})).toBeVisible()}finally{await fresh.close()}
})
test('multiple local OCR images require review before atomic score import',async({page})=>{
  await create(page);await page.getByRole('button',{name:'사진에서 가져오기'}).click()
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles([await printCard(page,4),await printCard(page,5)])
  await page.getByRole('button',{name:'점수 후보 읽기'}).click()
  const target=page.locator('section.card').filter({has:page.getByRole('heading',{name:/^1번 홀 · 선수 1 · 충돌/})})
  await expect(target).toBeVisible();await expect(page.getByRole('button',{name:'0셀 확인 · 스코어카드에 적용'})).toBeDisabled()
  await target.getByRole('button',{name:'5타 선택'}).click();await page.getByRole('button',{name:'1셀 확인 · 스코어카드에 적용'}).click()
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('5');await expect(page.getByLabel('선수 2 타수',{exact:true})).toHaveValue('')
})
test('320 pixel viewport and unloaded score are distinct',async({page})=>{
  await page.setViewportSize({width:320,height:650});await create(page)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('')
  await page.getByRole('button',{name:'실시간 결과',exact:true}).click();await expect(page.getByRole('button',{name:'결과 확정'})).toBeDisabled()
})
