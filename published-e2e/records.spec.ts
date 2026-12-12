import {test,expect,type Page} from '@playwright/test'

async function navigate(page:Page,name:string){
  const direct=page.getByRole('button',{name,exact:true})
  if(!await direct.count()){
    await page.locator('.route-menu summary').click()
    await page.locator('.route-menu').getByRole('button',{name,exact:true}).click()
  }else await direct.click()
}
async function create(page:Page){
  await page.goto('/');await page.getByRole('button',{name:test.info().project.metadata.legacyHome?'새 라운드':'고급 경기 · 포인트',exact:true}).click()
  await page.getByLabel('코스 이름').fill('검증 코스');await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(page.getByRole('heading',{name:'실시간 스코어카드'})).toBeVisible()
  await page.getByLabel('점수 표기',{exact:true}).selectOption('gross')
}
test('published preset, frozen result, correction and backup restore',async({page,browser,baseURL})=>{
  await page.goto(baseURL!);await page.getByRole('button',{name:'나만의 프리셋',exact:true}).click()
  await page.getByRole('button',{name:'프리셋 만들기'}).click()
  await expect(page.getByRole('heading',{name:'모임 룰 편집',level:1})).toBeFocused()
  const unit=page.getByLabel('타당 기준 P',{exact:true})
  await expect(unit).toHaveValue('1')
  await unit.fill('')
  await unit.pressSequentially('10')
  await expect(unit).toHaveValue('10')
  await page.locator('.rule-preview').getByText('룰 설명과 계산 예시',{exact:true}).click()
  await expect(page.getByText('스트로크 10 P',{exact:true})).toBeVisible()
  await page.getByLabel('프리셋 이름').fill('주말 10P')
  await page.getByRole('button',{name:'프리셋 저장'}).click()
  const saved=page.getByRole('region',{name:'주말 10P',exact:true})
  await saved.getByText('룰 설명과 계산 예시',{exact:true}).click()
  await expect(saved.locator('details[open]').getByText('스트로크 10 P',{exact:true})).toBeVisible()
  await saved.getByRole('button',{name:'이 룰로 시작'}).click()
  await page.getByLabel('코스 이름').fill('한빛');await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(page.getByRole('heading',{name:'실시간 스코어카드'})).toBeVisible();await expect(page).toHaveURL(/#\/live\//)
  await page.evaluate(()=>navigator.serviceWorker.controller?Promise.resolve():new Promise<void>(ok=>navigator.serviceWorker.addEventListener('controllerchange',()=>ok(),{once:true})))
  await page.reload();await expect(page.getByRole('heading',{name:'실시간 스코어카드'})).toBeVisible()
  await page.getByLabel('점수 표기',{exact:true}).selectOption('gross')
  for(let h=1;h<=9;h++){
    for(const [i,v] of [[1,'4'],[2,'5']] as const){const input=page.getByLabel('선수 '+i+' 타수',{exact:true});await input.fill(v);await input.press('Enter');await expect(input).toHaveValue(v)}
    if(h<9)await page.getByRole('button',{name:/^(?:저장하고 다음 홀|다음 홀|파로 채우고 다음 홀)$/,exact:true}).click()
  }
  await page.getByRole('button',{name:/^(?:현재 홀 저장·결과 보기|파로 채우고 결과 보기|결과 보기)$/,exact:true}).click();await expect(page.getByRole('region',{name:'선택한 선수의 상대별 장부'}).locator(':scope > strong')).toHaveText('+90 P')
  await page.getByRole('button',{name:'결과 확정'}).click();await expect(page.getByRole('button',{name:'정정 사본 만들기'})).toBeVisible()
  const finalUrl=page.url()
  await navigate(page,'사진 교정')
  await expect(page).toHaveURL(finalUrl.replace('/result/','/photo/'))
  await expect(page.getByRole('heading',{name:'확정된 라운드'})).toBeVisible()
  await page.getByRole('button',{name:'정정 사본에서 사진 교정'}).click()
  await expect(page.getByLabel('스코어카드 사진 여러 장')).toBeVisible()
  expect(page.url()).not.toBe(finalUrl.replace('/result/','/photo/'))
  await navigate(page,'라운드 기록');await page.getByRole('button',{name:'백업 및 복원'}).click()
  const download=page.waitForEvent('download');await page.getByRole('button',{name:'백업 내려받기'}).click();const path=await (await download).path()
  const fresh=await browser.newContext();try{const p=await fresh.newPage();await p.goto(baseURL+'/#/backup');await p.locator('input[type=file]').setInputFiles(path!);await p.getByRole('button',{name:'병합 확인'}).click();await expect(p.getByText('복원을 완료했습니다. 복원 전 보관본으로 되돌릴 수 있습니다.',{exact:true})).toBeVisible();await p.goto(baseURL+'/#/history');await p.getByRole('button',{name:test.info().project.metadata.legacyHome?'최신 확정본 보기':'통계 반영본 보기',exact:true}).click();await expect(p.getByRole('region',{name:'선택한 선수의 상대별 장부'}).locator(':scope > strong')).toHaveText('+90 P')}finally{await fresh.close()}
})
test('a damaged backup is rejected without losing existing scores',async({page})=>{
  await create(page);await page.getByRole('button',{name:'선수 1 한 타 늘리기'}).click()
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('5')
  await navigate(page,'라운드 기록');await page.getByRole('button',{name:'백업 및 복원'}).click()
  const download=page.waitForEvent('download');await page.getByRole('button',{name:'백업 내려받기'}).click();const validPath=await (await download).path()
  await page.locator('input[type=file]').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"format":"golf-ledger","schemaVersion":9}')})
  await expect(page.getByRole('alert')).toContainText('지원하지 않는')
  await expect(page.getByRole('button',{name:'병합 확인'})).toHaveCount(0)
  await page.locator('input[type=file]').setInputFiles(validPath!)
  await expect(page.getByRole('group',{name:'복원 미리보기'})).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'병합 확인'})).toBeDisabled()
  await expect(page.getByText('이미 같은 기록입니다. 이전 복구 지점이 유지됩니다.',{exact:true})).toBeVisible()
  await navigate(page,'스코어카드');await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('5')
})
