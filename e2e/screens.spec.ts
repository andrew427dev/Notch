import {test,expect,type Page} from '@playwright/test'
import {mkdir} from 'node:fs/promises'

async function dateFitsField(page:Page){
  const input=page.getByLabel('라운드 날짜 필터',{exact:true})
  const bounds=await input.evaluate(el=>{
    const field=el.closest('.field')!.getBoundingClientRect(),control=el.getBoundingClientRect()
    return {left:control.left-field.left,right:control.right-field.right}
  })
  expect(bounds.left).toBeGreaterThanOrEqual(-1)
  expect(bounds.right).toBeLessThanOrEqual(1)
  await input.fill('2026-12-10');await expect(input).toHaveValue('2026-12-10');await input.clear()
}

for(const width of [390,1360]){
  test('nine task screens share navigation and use their task layouts at '+width,async({page},info)=>{
    await page.setViewportSize({width,height:width===390?844:830})
    await page.emulateMedia({colorScheme:width===390?'dark':'light'})
    const errors:string[]=[]
    page.on('pageerror',e=>errors.push(e.message))
    async function visit(hash:string){await page.goto('/#/'+hash)}
    async function capture(route:string){
      const layout=page.locator('.view-'+route)
      await expect(layout).toBeVisible()
      const rail=layout.getByRole('complementary')
      if(width>=850)await expect(rail).toBeVisible()
      else await expect(rail).toBeHidden()
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1)
      if(info.project.name==='mobile-chromium'){
        await mkdir('qa-screens',{recursive:true})
        await page.evaluate(()=>window.scrollTo(0,0))
        await page.screenshot({path:'qa-screens/'+width+'-'+route+'.png'})
      }
    }
    await visit('setup')
    await page.getByRole('radio',{name:'스크린',exact:true}).check()
    await page.getByLabel('코스 이름').fill('검수 라운드')
    await page.getByLabel('홀 수',{exact:true}).selectOption('18')
    await capture('setup')
    await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
    await page.getByLabel('점수 표기',{exact:true}).selectOption('gross')
    await expect(page).toHaveURL(/#\/live\//)
    const id=page.url().split('/').at(-1)
    const board=page.getByRole('region',{name:'홀 선택용 전체 스코어카드'})
    if(width>=850){
      await expect(board.getByRole('table')).toHaveCount(2)
      await board.getByRole('button',{name:'10번 홀 편집',exact:true}).click()
      await expect(page.getByRole('heading',{name:'10번 홀',exact:true})).toBeVisible()
      await board.getByRole('button',{name:'1번 홀 편집',exact:true}).click()
    }
    for(const [seat,n] of [[1,'4'],[2,'5']] as const){
      const input=page.getByLabel('선수 '+seat+' 타수',{exact:true});await input.fill(n);await input.press('Enter');await expect(input).toHaveValue(n)
    }
    await capture('live')
    await page.getByRole('button',{name:/^(?:현재 홀 저장·결과 보기|파로 채우고 결과 보기|결과 보기)$/,exact:true}).click()
    await page.getByRole('button',{name:'선수 2 상대별 장부'}).click()
    const ledger=page.getByRole('region',{name:'선택한 선수의 상대별 장부'})
    await expect(ledger.getByRole('heading')).toHaveText('선수 2')
    await expect(ledger.locator('.ledger-line')).toContainText('선수 1 상대')
    await expect(ledger.locator('strong')).toHaveText('-1 P')
    await capture('result')
    await visit('photo/'+id)
    await expect(page.getByLabel('스코어카드 사진 여러 장')).toBeVisible()
    await capture('photo')
    await visit('presets');await page.getByRole('button',{name:'프리셋 만들기'}).click()
    await page.getByLabel('타당 기준 P').fill('20')
    await expect(page.locator('.rule-preview')).toContainText('20 P')
    await page.getByRole('button',{name:'고급 설정',exact:true}).click()
    await page.getByText('배판 조건 · 중복 배수',{exact:true}).click()
    await page.getByRole('button',{name:'배판 추가'}).click()
    await page.getByLabel('프리셋 이름').fill('주말 스트로크');await capture('builder')
    await page.getByRole('button',{name:'프리셋 저장'}).click()
    await expect(page.locator('.preset-list h3').first()).toHaveText('주말 스트로크')
    await capture('presets');await visit('history');await dateFitsField(page);await capture('history')
    await page.getByRole('button',{name:'백업 및 복원'}).click();await capture('backup')
    await visit('stats');await capture('stats')
    expect(errors).toEqual([])
  })
}

test('eight players and long names remain usable on a 320px phone',async({page})=>{
  await page.setViewportSize({width:320,height:568})
  await page.goto('/#/setup')
  await page.getByLabel('코스 이름').fill('좁은 화면에서 여덟 명이 진행하는 라운드')
  for(let n=2;n<8;n++)await page.getByRole('button',{name:'선수 추가',exact:true}).click()
  await page.getByLabel('8번 선수 이름').fill('마지막으로등록한긴이름의선수')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
    await page.getByLabel('점수 표기',{exact:true}).selectOption('gross')
  const input=page.getByLabel('마지막으로등록한긴이름의선수 타수',{exact:true})
  await input.fill('5');await input.press('Enter');await expect(input).toHaveValue('5')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1)
  await page.getByRole('button',{name:/^(?:다음 홀|파로 채우고 다음 홀)$/,exact:true}).click()
  await expect(page.getByRole('heading',{name:'02번 홀',exact:true})).toBeVisible()
  await page.goto('/#/history');await dateFitsField(page)
})
