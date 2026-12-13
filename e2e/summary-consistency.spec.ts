import {expect,test,type Page} from '@playwright/test'
import {defaults,ENGINE} from '../src/engine'
import {QUICK_ENGINE} from '../src/quick-engine'
import type {Saved} from '../src/records'

function fixture(id:string,scores:(number|null)[][]):Saved{
  return {
    id,title:'결과 검토',date:'2026-12-13',revision:0,events:[],engine:ENGINE,
    players:['가람','하나'].map((name,seat)=>({name,id:'p'+seat,handicap:0})),
    holes:scores.map((_,index)=>({par:4,si:index+1})),scores,rules:defaults(),
    ...(scores.length===3?{engine:QUICK_ENGINE,
      quick:{unit:1000,birdie:5000,near:5000,handicap:500,nearest:{},autoPar:{},blocked:{},applied:false}}:{})
  }
}

async function seed(page:Page,...rounds:Saved[]){
  await page.goto('/#/backup')
  const backup={format:'golf-ledger',schemaVersion:1,data:{version:1,revision:0,presets:[],rounds}}
  await page.locator('input[type=file]').setInputFiles({name:'summary.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))})
  await page.getByRole('button',{name:'병합 확인',exact:true}).click()
  await expect(page.locator('.restore-preview')).toHaveCount(0)
  await page.goto('/#/result/'+rounds[0].id)
}

async function preview(page:Page){
  await page.locator('details.result-share > summary').click()
  const text=page.getByRole('textbox',{name:'공유할 결과 미리보기'})
  await expect(text).toBeVisible()
  return text
}

test('a quick result distinguishes pending, partial and real zero balances on a narrow screen',async({page})=>{
  await page.setViewportSize({width:320,height:820})
  await seed(page,fixture('unscored',[[null,null],[3,4],[4,4]]),
    fixture('partial',[[4,4],[null,null],[3,4]]),fixture('tied',[[4,4],[4,4],[4,4]]))
  const players=page.locator('.qr-players .qr-person')
  await expect(players).toHaveCount(2)
  await expect(players.first()).toContainText('7타')
  await expect(players.first()).toContainText('정산 대기')
  await expect(players.locator('summary')).toHaveCount(0)
  await expect(players.locator('.qr-total')).toHaveCount(0)
  const pending=await preview(page)
  await expect(pending).toHaveValue(/1번 홀부터 비어 있는 타수를 입력하세요/)
  await expect(pending).toHaveValue(/가람 · 7타 \(2\/3홀 입력\) · 정산 대기/)
  await expect(pending).not.toHaveValue(/ · 0원|상대별 장부|주고받을 금액이 없습니다/)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  await page.getByRole('button',{name:'1번 홀 입력하기',exact:true}).click()
  await expect(page).toHaveURL(/#\/live\/unscored$/)

  await page.goto('/#/result/partial')
  await expect(page.getByRole('button',{name:'2번 홀 입력하기',exact:true})).toBeVisible()
  await expect(players.first()).toContainText(/순액 균형\s*0원/)
  await expect(await preview(page)).toHaveValue(/누적 순액은 1번 홀만 반영합니다. 2번 홀부터/)
  await page.goto('/#/result/tied')
  await expect(players.locator('.qr-total[data-sign="0"]')).toHaveCount(2)
  const tied=await preview(page)
  await expect(tied).toHaveValue(/가람 · 12타 \(3\/3홀 입력\) · 0원/)
  await expect(tied).not.toHaveValue(/정산 대기/)
})

test('a full scorecard and an anonymous mixed match share retain the deciding concessions',async({page})=>{
  const r=fixture('mixed-match',Array.from({length:9},()=>[5,4]))
  r.rules.games.push({id:'hidden-game',type:'match',pair:[0,1],unit:10})
  r.concessions={'hidden-game':{1:0,2:0,3:0,4:0,5:0,6:1}}
  await seed(page,r)
  await expect(page.getByText(/매치 5번 홀 종료 · 가람 5홀 차 승리 · 컨시드 승자/).first()).toBeVisible()
  const text=await preview(page)
  await page.getByLabel('참가자 이름 포함').uncheck()
  await expect(text).toHaveValue(/매치 5번 홀 종료 · 참가자 1 5홀 차 승리 · 컨시드 승자 참가자 1\(1, 2, 3, 4, 5번 홀\)/)
  await expect(text).toHaveValue(/참가자 1 · 45타 \(9\/9홀 입력\) · \+1 P/)
  await expect(text).not.toHaveValue(/가람|하나|6번 홀|hidden-game/)
})

test('concessions advance the match without skipping required bonus scores or blocking a finished zero-point match',async({page})=>{
  const partial=fixture('bonus-gap',Array.from({length:9},()=>[null,null]))
  partial.rules.games=[{id:'m',type:'match',pair:[0,1],unit:10}]
  partial.rules.bonus.birdie=1
  partial.scores[0]=[3,4]
  partial.scores[2]=[4,3]
  partial.concessions={m:{2:0}}
  const finished=fixture('zero-match',Array.from({length:9},()=>[null,null]))
  finished.rules.games=[{id:'m',type:'match',pair:[0,1],unit:0}]
  finished.concessions={m:{1:0,2:0,3:0,4:0,5:0}}
  await seed(page,partial,finished)
  await expect(page.locator('.hero h2')).toHaveText('정산 대기')
  const pending=page.getByRole('status').filter({hasText:'보너스 정산 대기'})
  await expect(pending).toContainText('2번 홀부터 비어 있는 선수별 타수')
  await expect(pending).toContainText('순포인트는 1번 홀만 반영합니다.')
  const text=await preview(page)
  await expect(text).toHaveValue(/매치 3번 홀 진행 중/)
  await expect(text).toHaveValue(/순포인트는 1번 홀만 반영합니다/)
  await expect(text).toHaveValue(/하나 → 가람: 1 P/)
  await page.goto('/#/result/zero-match')
  await expect(page.locator('.hero h2')).toHaveText('결과 검토')
  await expect(page.getByRole('button',{name:'결과 확정',exact:true})).toBeEnabled()
  await expect(page.locator('.ledger-box > strong')).toHaveText('0 P')
})

test('Stableford tables and shared scores follow the same global game numbers as the multiplier',async({page})=>{
  const r=fixture('mixed-stableford',Array.from({length:9},()=>[4,5]))
  r.rules.games.push({id:'s1',type:'stableford',unit:0},{id:'s2',type:'stableford',unit:0})
  r.rules.factors=[{id:'double',trigger:'manual',targets:['s2'],basis:'gross',timing:'current',factor:2,holes:[1]}]
  await seed(page,r)
  for(const [number,first,second] of [[2,18,9],[3,20,10]]){
    const table=page.getByRole('region',{name:'스테이블포드 경기점수 · 게임 '+number,exact:true})
    await expect(table.getByRole('row').filter({hasText:'가람'})).toContainText(first+'점')
    await expect(table.getByRole('row').filter({hasText:'하나'})).toContainText(second+'점')
  }
  const text=await preview(page)
  await expect(text).toHaveValue(/게임 3 스테이블포드 ×2/)
  await expect(text).toHaveValue(/스테이블포드 경기점수 · 게임 2\n가람: 18점\n하나: 9점/)
  await expect(text).toHaveValue(/스테이블포드 경기점수 · 게임 3\n가람: 20점\n하나: 10점/)
})

test('pending mixed matches keep Stableford scores visible and show only posted match awards',async({page})=>{
  function mixed(id:string,through:number){
    const r=fixture(id,Array.from({length:9},(_,i)=>i<through?[4,4]:[null,null]))
    r.rules.games=[{id:'m',type:'match',pair:[0,1],unit:10},{id:'s',type:'stableford',unit:0}]
    r.concessions={m:{1:0,2:0,3:0,4:0,5:0}}
    return r
  }
  await seed(page,mixed('waiting',1),mixed('posted',5))
  const scores=page.getByRole('region',{name:'스테이블포드 경기점수 · 게임 2',exact:true})
  const ledger=page.getByRole('region',{name:'선택한 선수의 상대별 장부'})
  await expect(page.locator('.hero h2')).toHaveText('정산 대기')
  await expect(scores).toContainText('1번 홀까지 반영')
  await expect(scores.getByRole('row').filter({hasText:'가람'})).toContainText('2점')
  await expect(scores.getByRole('row').filter({hasText:'하나'})).toContainText('2점')
  await expect(ledger).toHaveCount(0)
  await expect(page.locator('.result-settlement')).toHaveCount(0)
  const text=await preview(page)
  await expect(text).toHaveValue(/스테이블포드 경기점수 · 게임 2\n가람: 2점\n하나: 2점/)
  await expect(text).not.toHaveValue(/ · 0 P|상대별 장부/)
  await page.goto('/#/result/posted')
  await expect(scores).toContainText('5번 홀까지 반영')
  await expect(scores.getByRole('row').filter({hasText:'가람'})).toContainText('10점')
  await expect(ledger.locator(':scope > strong')).toHaveText('+10 P')
})
