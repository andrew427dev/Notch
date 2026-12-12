import {expect,test,type Page} from '@playwright/test'
import {defaults,ENGINE} from '../src/engine'

async function seed(page:Page){
  const rules=defaults()
  rules.games.push({id:'second',type:'stroke',unit:10})
  rules.factors=[{id:'manual',targets:['second'],trigger:'manual',basis:'gross',timing:'current',factor:2,holes:[12]}]
  const preset={id:'late',name:'후반 배판',revisions:[{version:1,rules}],deleted:false}
  const matchRules=defaults()
  matchRules.games=[{id:'match',type:'match',pair:[0,1],unit:10}]
  matchRules.bonus.birdie=1
  const match={id:'pending',engine:ENGINE,title:'매치 정산',date:'2026-12-13',revision:0,events:[],
    players:['가람','하나'].map((name,seat)=>({id:'p'+seat,name,handicap:0})),
    holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),scores:Array.from({length:9},()=>[null,null]),
    rules:matchRules,concessions:{match:{1:0,2:0,3:0,4:0,5:0}}}
  const backup={format:'golf-ledger',schemaVersion:1,data:{version:1,revision:0,presets:[preset],rounds:[match]}}
  await page.goto('/#/backup')
  await page.locator('input[type=file]').setInputFiles({name:'advanced.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))})
  await page.getByRole('button',{name:'병합 확인',exact:true}).click()
  await expect(page.locator('.restore-preview')).toHaveCount(0)
}

test('the result and anonymous share separate a closed match from pending bonus points',async({page})=>{
  await seed(page)
  await page.goto('/#/result/pending')
  await expect(page.locator('.hero h2')).toHaveText('정산 대기')
  await expect(page.getByText(/매치 종료 · 보너스 정산 대기/).first()).toBeVisible()
  await expect(page.getByRole('button',{name:'결과 확정',exact:true})).toBeDisabled()
  await expect(page.locator('.result-settlement')).toHaveCount(0)
  await page.getByText('적용한 게임과 정산 규칙',{exact:true}).click()
  await expect(page.locator('.result-rules')).toContainText('가람 대 하나')
  await page.getByText('결과 공유',{exact:true}).click()
  await page.getByLabel('참가자 이름 포함').uncheck()
  const preview=page.getByLabel('공유할 결과 미리보기')
  await expect(preview).toHaveValue(/참가자 1 대 참가자 2/)
  await expect(preview).toHaveValue(/매치 종료 · 보너스 정산 대기/)
  await expect(preview).not.toHaveValue(/가람|하나|주고받을 포인트가 없습니다| · 0 P/)
})

test('direct preset launch chooses 18 holes and identifies the second stroke game',async({page})=>{
  await seed(page)
  await page.goto('/#/presets')
  const card=page.getByRole('region',{name:'후반 배판',exact:true})
  await expect(card).toContainText('게임 2 스트로크(10 P) ×2')
  await card.getByRole('button',{name:'이 룰로 시작',exact:true}).click()
  await expect(page.getByLabel('홀 수',{exact:true})).toHaveValue('18')
  await expect(page.locator('#setup-course')).toContainText('12번 홀 지정 배판')
  await expect(page.locator('#setup-rules')).toContainText('게임 2 스트로크(10 P) ×2')
  await page.getByLabel('코스 이름').fill('후반 검증')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(page).toHaveURL(/#\/live\//)
})

test('choosing a preset in the setup draft permits cancellation and retains the reserved back nine',async({page})=>{
  await seed(page)
  await page.goto('/#/setup')
  const count=page.getByLabel('홀 수',{exact:true})
  await page.getByLabel('코스 이름').fill('초안 코스')
  await page.getByLabel('1번 선수 이름',{exact:true}).fill('하나')
  await count.selectOption('18')
  await page.getByText('홀별 파와 난도',{exact:true}).click()
  await page.getByRole('button',{name:'1번 홀 파 3',exact:true}).click()
  await page.getByRole('button',{name:'12번 홀 파 5',exact:true}).click()
  await count.selectOption('9')
  const choices=page.getByLabel('저장된 프리셋 적용',{exact:true})
  page.once('dialog',dialog=>dialog.dismiss())
  await choices.selectOption('late')
  await expect(count).toHaveValue('9')
  await expect(choices).toHaveValue('')
  page.once('dialog',dialog=>dialog.accept())
  await choices.selectOption('late')
  await expect(count).toHaveValue('18')
  await expect(choices).toHaveValue('late')
  await expect(page.getByLabel('1번 선수 이름',{exact:true})).toHaveValue('하나')
  await expect(page.getByLabel('코스 이름')).toHaveValue('초안 코스')
  await expect(page.getByLabel('1번 파',{exact:true})).toHaveValue('3')
  await expect(page.getByLabel('12번 파',{exact:true})).toHaveValue('5')
})

test('applying an advanced rule with a fixed back-nine handicap expands the course',async({page})=>{
  await page.goto('/#/setup')
  await page.getByLabel('코스 이름').fill('후반 적용')
  await page.getByRole('button',{name:'룰 편집',exact:true}).click()
  await page.getByRole('button',{name:'고급 설정',exact:true}).click()
  await page.getByText('핸디캡 · 후핸디',{exact:true}).click()
  await page.getByLabel('후핸디 방식',{exact:true}).selectOption('fixed')
  await page.getByLabel('시작 홀',{exact:true}).fill('10')
  await expect(page.getByText(/10번 홀부터 적용하는 후핸디 규칙을 적용하면/)).toBeVisible()
  page.once('dialog',dialog=>dialog.accept())
  await page.getByRole('button',{name:'이번 라운드에만 적용',exact:true}).click()
  await expect(page.getByLabel('홀 수',{exact:true})).toHaveValue('18')
  await expect(page.getByLabel('코스 이름')).toHaveValue('후반 적용')
})
