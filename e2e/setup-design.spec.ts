import {test,expect,type Locator,type Page} from '@playwright/test'

async function tabTo(page:Page,target:Locator){
  for(let i=0;i<160;i++){
    if(await target.evaluate(el=>el===document.activeElement))return
    await page.keyboard.press('Tab')
  }
  throw Error('Keyboard navigation did not reach '+await target.getAttribute('aria-label'))
}

test('setup summaries update and keyboard actions reach field errors and section headings',async({page})=>{
  await page.goto('/#/setup')
  const start=page.getByRole('button',{name:'라운드 시작',exact:true})
  await tabTo(page,start);await page.keyboard.press('Enter')
  await expect(page.getByLabel('코스 이름',{exact:true})).toBeFocused()
  await expect(page.getByLabel('코스 이름',{exact:true})).toHaveAttribute('aria-invalid','true')
  await page.keyboard.type('Keyboard course')
  await tabTo(page,page.getByRole('button',{name:'선수 확인',exact:true}));await page.keyboard.press('Enter')
  await expect(page.getByRole('region',{name:'참가 선수 2명',exact:true})).toBeFocused()
  await page.keyboard.press('Tab');await expect(page.getByLabel('1번 선수 이름')).toBeFocused()
  await page.keyboard.press('ControlOrMeta+A');await page.keyboard.type('Keyboard player')
  const overview=page.getByRole('region',{name:'시작 전 설정 요약'})
  await expect(overview).toContainText('Keyboard course');await expect(overview).toContainText('Keyboard player')
  await expect(overview).toContainText('스트로크 · 총타')
  await tabTo(page,start);await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/live\//)
})

test('simple rules retain effective advanced summary and hide unusable game removal',async({page})=>{
  await page.goto('/#/builder')
  await expect(page.getByRole('button',{name:'게임 제외',exact:true})).toHaveCount(0)
  await page.getByRole('button',{name:'고급 설정',exact:true}).click()
  await page.getByText('한도와 결과 환산',{exact:true}).click()
  await page.getByLabel('선수쌍 홀 한도 (빈칸은 무제한)',{exact:true}).fill('0')
  await page.getByLabel('1 P당 결과 환산값',{exact:true}).fill('100')
  await page.getByRole('button',{name:'간편 설정',exact:true}).click()
  const summary=page.getByRole('region',{name:'적용 중인 추가 규칙'})
  await expect(summary).toContainText('선수쌍 홀 한도 0 P');await expect(summary).toContainText('1 P당 환산값 100')
  await expect(page.locator('.rule-preview details')).not.toHaveAttribute('open','')
  await page.getByText('룰 설명과 계산 예시',{exact:true}).click()
  await expect(page.locator('.rule-preview details')).toHaveAttribute('open','')
})

for(const width of [640,320])for(const colorScheme of ['light','dark'] as const){
  test(`setup reflows at ${width}px (1280px at ${1280/width}× zoom equivalent), ${colorScheme}`,async({page})=>{
    await page.setViewportSize({width,height:720});await page.emulateMedia({colorScheme})
    await page.goto('/#/setup')
    await page.getByLabel('코스 이름').fill('긴 코스 이름을 표시하는 라운드 설정 화면')
    for(let i=2;i<8;i++)await page.getByRole('button',{name:'선수 추가',exact:true}).click()
    await page.getByLabel('8번 선수 이름').fill('여덟번째참가자의아주긴이름')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1)
    await page.getByRole('button',{name:'룰 확인',exact:true}).click()
    await expect(page.locator('#setup-rules')).toBeFocused()
    await page.getByRole('button',{name:'룰 편집',exact:true}).click()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1)
  })
}
