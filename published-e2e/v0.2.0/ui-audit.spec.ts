// Published 0.2.0 UI contract (c001274); candidate UI tests live in e2e/.
import {test,expect} from '@playwright/test'
import {fillOnEntry} from './first-input'

test('Stableford shows named game scores separately from settlement points',async({page})=>{
  await page.goto('/#/presets')
  await page.getByRole('button',{name:'스테이블포드',exact:true}).click()
  await fillOnEntry(page,'새 라운드','코스 이름','스테이블포드 검수')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await page.getByLabel('점수 표기',{exact:true}).selectOption('gross')
  const first=page.getByLabel('선수 1 타수',{exact:true})
  await first.fill('3');await first.press('Enter');await expect(first).toHaveValue('3')
  // First player: birdie3 + eight pars(8*2) = 19 game points.
  // Second player: nine pars(9*2) = 18. Stableford alone transfers no P.
  for(let hole=1;hole<=9;hole++){
    await page.getByRole('button',{name:hole<9?'저장하고 다음 홀':'현재 홀 저장·결과 보기',exact:true}).click()
    if(hole<9)await expect(page.getByRole('heading',{name:String(hole+1).padStart(2,'0')+'번 홀',exact:true})).toBeVisible()
  }
  const game=page.getByRole('region',{name:'스테이블포드 경기점수',exact:true})
  await expect(game.getByRole('row').filter({hasText:'선수 1'})).toHaveText('1선수 119점')
  await expect(game.getByRole('row').filter({hasText:'선수 2'})).toHaveText('2선수 218점')
  const money=page.locator('section.rank-panel').filter({has:page.getByRole('heading',{name:'선수별 정산포인트 (P)',exact:true})})
  await expect(money.getByRole('row').filter({hasText:'선수 1'}).getByRole('cell').last()).toHaveText('0')
  await expect(money.getByRole('row').filter({hasText:'선수 2'}).getByRole('cell').last()).toHaveText('0')
  await expect(page.locator('.hero h2')).toHaveText('스테이블포드 경기점수')
})

test('the builder exposes only the scoring settings each game uses',async({page})=>{
  await page.goto('/#/builder')
  await page.getByLabel('추가할 게임',{exact:true}).selectOption('stableford')
  await page.getByRole('button',{name:'게임 추가',exact:true}).click()
  const stable=page.getByRole('group',{name:'스테이블포드',exact:true})
  await expect(stable.getByLabel('기준 포인트 P',{exact:true})).toHaveCount(0)
  await expect(stable).toContainText('파 2점')
  await page.getByLabel('추가할 게임',{exact:true}).selectOption('nassau')
  await page.getByRole('button',{name:'게임 추가',exact:true}).click()
  const nassau=page.getByRole('group',{name:'나소',exact:true})
  await expect(nassau.getByLabel('기준 포인트 P',{exact:true})).toHaveCount(0)
  for(const name of ['전반 P','후반 P','전체 P'])await expect(nassau.getByLabel(name,{exact:true})).toBeVisible()
  await expect(page.getByRole('group',{name:'스트로크',exact:true}).getByLabel('타당 기준 P',{exact:true})).toBeVisible()
})
