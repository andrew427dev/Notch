import {expect,test} from '@playwright/test'
import {defaults,ENGINE} from '../../src/engine'

test('removing an unused seat unlinks the preset, and a won match keeps its partial stroke count after finalization',async({page})=>{
  const rules=defaults()
  rules.games=[{id:'match',type:'match',unit:7,pair:[0,2]}]
  rules.bonus.targets=[]
  rules.bonus.birdie=1
  const preset={id:'qa-seat-preset',name:'QA 세 자리 매치',revisions:[{version:1,rules}],deleted:false}
  const capture=defaults()
  capture.games=[{id:'match',type:'match',unit:7,pair:[0,1]}]
  capture.bonus={...rules.bonus}
  const match={
    id:'qa-five-up',engine:ENGINE,title:'QA 컨시드',date:'2026-12-01',revision:0,events:[],
    players:['가','나'].map((name,seat)=>({id:'p'+seat,name,handicap:0})),
    holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),
    scores:[[4,5],...Array.from({length:8},()=>[null,null])],rules:capture,
    concessions:{match:{2:0,3:0,4:0,5:0}}
  }
  const backup={format:'golf-ledger',schemaVersion:1,data:{version:1,revision:0,presets:[preset],rounds:[match]}}
  await page.goto('/#/backup')
  await page.locator('input[type=file]').setInputFiles({name:'qa-match.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))})
  await page.getByRole('button',{name:'병합 확인',exact:true}).click()
  await expect(page.locator('.restore-preview')).toHaveCount(0)
  await page.goto('/#/presets')
  await page.getByRole('button',{name:'이 룰로 시작',exact:true}).click()
  const presetSelect=page.getByLabel('저장된 프리셋 적용')
  await expect(presetSelect).toHaveValue(preset.id)
  await page.getByRole('button',{name:'선수 2 제외',exact:true}).click()
  await expect(presetSelect).toHaveValue('')
  await expect(page.getByLabel('2번 선수 이름')).toHaveValue('선수 3')
  await page.goto('/#/result/qa-five-up')
  await page.getByRole('button',{name:'결과 확정',exact:true}).click()
  await expect(page.getByRole('button',{name:'정정 사본 만들기',exact:true})).toBeVisible()
  const rows=page.locator('.ranking tbody tr')
  await expect(rows.first().getByRole('cell').nth(1)).toHaveText('4입력분 1/9홀')
  await expect(rows.nth(1).getByRole('cell').nth(1)).toHaveText('5입력분 1/9홀')
})
