import {expect,test,type Page} from '@playwright/test'

const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})
const playerNames=Array.from({length:8},(_,i)=>(i+1)+(i%2?'골프친구':'Notch').repeat(10).slice(0,39))

async function openHome(page:Page,width:number,height:number) {
  await page.setViewportSize({width,height})
  await page.goto('/')
  await expect(page.locator('#launch')).toHaveCount(0)
  await expect(button(page,'18홀 시작')).toBeVisible()
}
async function fits(page:Page,width:number) {
  // Only the scorecard table is allowed its own horizontal scroll area.
  // Check the CSS viewport too, since a mobile browser may instead zoom out.
  await expect.poll(()=>page.evaluate(()=>window.innerWidth)).toBe(width)
  await expect.poll(()=>page.evaluate(()=>
    Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-innerWidth
  )).toBeLessThanOrEqual(1)
}

for(const width of [320,1280]){
  test('8 long names and 18 separate all-par saves fit at '+width+' CSS pixels',async({page})=>{
    // This is one uninterrupted 18-hole round with 144 player scores.
    // Allow two minutes for WebKit on a shared runner, while bounding
    // each save and retaining the per-hole layout and progress checks.
    test.setTimeout(120000)
    await openHome(page,width,width===320?568:900)
    await page.getByLabel('참가 인원',{exact:true}).selectOption('8')
    for(const [seat,name] of playerNames.entries()){
      await page.getByLabel((seat+1)+'번 선수 이름',{exact:true}).fill(name)
    }
    await button(page,'필드 · 코스 설정').click()
    const course='필드라운드'.repeat(12)
    await page.getByLabel('코스 이름 (선택)',{exact:true}).fill(course)
    await fits(page,width)
    await button(page,'18홀 시작').click()
    await expect(page).toHaveURL(/#\/live\//)
    const live=page.locator('.quick-live')
    await expect(live).toBeVisible()
    await expect(live.locator('.ql-person b')).toHaveText(playerNames)
    for(let hole=1;hole<=18;hole++){
      await expect(live.locator('h2')).toHaveText(hole+'번 홀 / 18')
      await expect(live.getByRole('progressbar',{name:'입력한 홀'})).toHaveAttribute('value',String(hole-1))
      await expect(live.getByRole('button',{name:/ 기본 파로$/,pressed:true})).toHaveCount(8)
      if(hole===1){
        const summary=live.getByText('전체 홀 보기 · 점수 정정',{exact:true})
        await summary.click()
        const card=live.getByRole('region',{name:'전체 스코어카드'})
        await expect(card.getByRole('row')).toHaveCount(19)
        await fits(page,width)
        await summary.click()
        await expect(card).toBeHidden()
      }
      await fits(page,width)
      const save=live.getByRole('button',{name:hole===18?'저장하고 결과 보기':hole+'번 홀 저장하고 다음 홀',exact:true})
      await expect(save).toBeEnabled()
      await save.click({timeout:10000})
    }
    await expect(page).toHaveURL(/#\/result\//)
    const result=page.getByRole('region',{name:'간편 정산 결과'})
    await expect(result.getByRole('heading',{name:course,exact:true})).toBeVisible()
    await expect(result).toContainText('18/18홀 정산')
    await expect(result.locator('.qr-person summary')).toContainText(playerNames)
    await expect(result.locator('.qr-person summary')).toContainText(playerNames.map(()=>'72타'))
    await expect(result.locator('.qr-person .qr-total[data-sign="0"]')).toHaveCount(8)
    await fits(page,width)
    await result.getByText('홀별 정산 근거 · 점수 수정',{exact:true}).click()
    await expect(result.locator('.qr-hole')).toHaveCount(18)
    await result.getByText('18번 홀 · 파4 · 1배',{exact:true}).click()
    await expect(result.locator('.qr-hole').last().getByText('4타 · 파',{exact:true})).toHaveCount(8)
    await fits(page,width)
  })
}

test('1280px desktop reflows to a 400% equivalent viewport and keeps point-game setup separate',async({page})=>{
  await openHome(page,1280,1024)
  await expect(page.getByRole('complementary',{name:'라운드 메뉴'})).toBeVisible()
  await page.getByLabel('1번 선수 이름',{exact:true}).fill('간편 초안')
  await button(page,'6홀').click()
  await fits(page,1280)

  // 1280 × 1024 at 400% has a 320 × 256 CSS viewport. Avoid CSS transforms,
  // which magnify pixels without testing the narrow-screen media queries.
  await page.setViewportSize({width:1280/4,height:1024/4})
  await expect(page.getByRole('navigation',{name:'주요 메뉴'})).toBeVisible()
  await expect(button(page,'6홀 시작')).toBeVisible()
  await fits(page,320)
  await button(page,test.info().project.metadata.legacyHome?'새 라운드':'고급 경기 · 포인트').click()
  await expect(page).toHaveURL(/#\/setup$/)
  await expect(page.getByRole('heading',{name:'새 라운드',exact:true})).toBeVisible()
  await expect(button(page,'룰 편집')).toBeVisible()
  await expect(button(page,'라운드 시작')).toBeVisible()
  await fits(page,320)
  await page.getByRole('link',{name:'Notch 홈',exact:true}).click()
  await expect(page).toHaveURL(/#\/home$/)
  await expect(button(page,'6홀 시작')).toBeVisible()
  await expect(page.getByLabel('1번 선수 이름',{exact:true})).toHaveValue('간편 초안')
  await fits(page,320)
})
