import {test,expect} from '@playwright/test'
import {mkdir} from 'node:fs/promises'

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
        await page.screenshot({path:'qa-screens/'+width+'-'+route+'.png'})
      }
    }
    await visit('setup')
    await page.getByRole('radio',{name:'스크린',exact:true}).check()
    await page.getByLabel('코스 이름').fill('검수 라운드')
    await page.getByLabel('홀 수',{exact:true}).selectOption('18')
    await capture('setup')
    await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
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
    await page.getByRole('button',{name:'실시간 결과',exact:true}).click()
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
    await capture('presets');await visit('history');await capture('history')
    await page.getByRole('button',{name:'백업 및 복원'}).click();await capture('backup')
    await visit('stats');await capture('stats')
    expect(errors).toEqual([])
  })
}
