import {expect,test,type Page} from '@playwright/test'
import {defaults,ENGINE} from '../src/engine'
import type {Saved} from '../src/records'

test.use({viewport:{width:375,height:812}})
const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})

function fixture(id:string,title:string,count=9):Saved{
  return {
    id,title,date:'2026-12-13',revision:0,events:[],engine:ENGINE,
    players:['가람','하나'].map((name,seat)=>({name,id:'p'+seat,handicap:0})),
    holes:Array.from({length:count},(_,i)=>({par:4,si:i+1})),
    scores:Array.from({length:count},()=>[4,4]),rules:defaults()
  }
}

async function seed(page:Page,...rounds:Saved[]){
  await page.goto('/#/backup')
  const data={version:1,revision:0,presets:[],rounds}
  const backup={format:'golf-ledger',schemaVersion:1,data}
  await page.locator('input[type=file]').setInputFiles({name:'input.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))})
  await button(page,'병합 확인').click()
  await expect(page.locator('.restore-preview')).toHaveCount(0)
}

test('a concession in game 2 settles at 1 P even with the same pair playing game 3 for 10 P',async({page})=>{
  const r=fixture('matches','매치 구분')
  r.rules.games.push({id:'m1',type:'match',pair:[0,1],unit:1},{id:'m2',type:'match',pair:[0,1],unit:10})
  await seed(page,r)
  await page.goto('/#/live/matches')
  await button(page,'1번 홀').click()
  const game2='게임 2 · 매치플레이 · 가람 대 하나 · 1 P'
  const first=page.getByLabel(game2+' · 홀 컨시드',{exact:true})
  const second=page.getByLabel('게임 3 · 매치플레이 · 가람 대 하나 · 10 P · 홀 컨시드',{exact:true})
  await first.selectOption('0')
  await expect(first).toHaveValue('0')
  await expect(second).toHaveValue('')
  await button(page,'현재 홀 저장·결과 보기').click()
  await expect(page.locator('.ledger-box > strong')).toHaveText('+1 P')
  await page.locator('.ledger-line summary').click()
  await expect(page.locator('.ledger-line p')).toContainText(game2)
  await page.locator('details.result-share > summary').click()
  const share=page.getByRole('textbox',{name:'공유할 결과 미리보기'})
  await expect(share).toHaveValue(/게임 2 · .*매치 9번 홀 종료 · .*1홀 차 승리 · 컨시드 승자 .* · 기준 1 P/)
  await expect(share).toHaveValue(/게임 3 · .*매치 9번 홀 종료 · 무승부 · 기준 10 P/)
})

test('a missing front-nine score links back to the conceded hole',async({page})=>{
  const r=fixture('front','후핸디',18)
  r.rules.games=[{id:'m',type:'match',pair:[0,1],unit:1}]
  r.rules.after.mode='front'
  r.scores[0]=[null,4]
  r.concessions={m:{1:0}}
  await seed(page,r)
  await page.goto('/#/result/front')
  await expect(page.locator('.save-hint[role=status]')).toHaveText(/전반.*1번 홀.*가람/)
  await button(page,'1개 미입력 홀 확인').click()
  await expect(page.locator('.live-position')).toContainText('1번 홀')
  await expect(page.getByLabel('매치플레이 홀 컨시드',{exact:true})).toHaveValue('0')
})

test('the task menu names the specific round each action opens',async({page})=>{
  const active=fixture('current','새 경기')
  active.scores=active.holes.map(()=>[null,null])
  await seed(page,fixture('played','이전 경기'),active)
  await page.goto('/#/help')
  await page.locator('.route-menu summary').click()
  for(const action of ['스코어카드','사진 교정']){
    await expect(button(page,action)).toHaveAccessibleDescription('새 경기')
  }
  await expect(button(page,'결과 장부')).toHaveAccessibleDescription('이전 경기')
  await button(page,'결과 장부').click()
  await expect(page).toHaveURL(/#\/result\/played$/)
})

async function start(page:Page){
  await page.goto('/')
  await button(page,'3홀').click()
  await button(page,'3홀 시작').click()
  await button(page,'A 한 타 줄이기').click()
}

for(const cancel of [false,true])test('one confirmation per back attempt from a bare root, browser cancel = '+cancel,async({page})=>{
  await start(page)
  const live=page.url()
  let count=0
  page.on('dialog',async dialog=>{
    count++
    if(cancel&&count===1)await dialog.dismiss()
    else await dialog.accept()
  })
  if(cancel){
    await page.evaluate(()=>history.back())
    await expect.poll(()=>count).toBe(1)
    await expect(page).toHaveURL(live)
    await expect(page.getByLabel('A 타수',{exact:true})).toHaveValue('3')
  }
  await button(page,'이전 화면').click()
  await expect(page.getByRole('heading',{name:'나의 라운드',exact:true})).toBeVisible()
  expect(count).toBe(cancel?2:1)
})

test('a saved quick hole moves keyboard focus and announces par and completion',async({page})=>{
  await start(page)
  await button(page,'1번 홀 저장하고 다음 홀').click()
  await expect(page.locator('.ql-open-map')).toBeFocused()
  await expect(page.getByLabel('A 타수',{exact:true})).toHaveAccessibleDescription(/2번 홀.*파 4.*미완료/)
  await page.locator('.ql-open-map').press('Enter')
  await expect(button(page,'1번 홀 편집')).toHaveAccessibleDescription(/파 4.*완료/)
  await expect(button(page,'2번 홀 편집')).toHaveAccessibleDescription(/파 4.*미완료/)
})
