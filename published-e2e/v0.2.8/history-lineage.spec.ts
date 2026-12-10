import {test,expect} from '@playwright/test'
import {defaults} from '../../src/engine'
import {empty,exportBackup,finalize,type Saved} from '../../src/records'

test('a reversed backup opens its latest correction and pages older records with return focus',async({page})=>{
  const rounds:Saved[]=[]
  for(let i=0;i<54;i++){
    const round:Saved={id:'version-'+i,previous:i?'version-'+(i-1):undefined,title:'정정 이력 '+i,
      date:'2026-12-01',engine:'2.1.0',rules:defaults(),revision:0,events:[],
      players:[{id:'a',name:'가',handicap:0},{id:'b',name:'나',handicap:0}],
      holes:Array.from({length:9},(_,h)=>({par:4,si:h+1})),scores:Array.from({length:9},()=>[4,4])}
    if(i===53)round.scores[0][0]=3
    finalize(round)
    rounds.push(round)
  }
  await page.goto('/#/backup')
  await page.locator('input[type=file]').setInputFiles({name:'history.json',mimeType:'application/json',
    buffer:Buffer.from(exportBackup({...empty(),rounds:rounds.reverse()}))})
  await page.getByLabel('복원 방식').selectOption('replace')
  await page.getByRole('button',{name:'현재 기록 전체 교체 확인',exact:true}).click()
  await expect(page.getByText('복원을 완료했습니다. 복원 전 보관본으로 되돌릴 수 있습니다.',{exact:true})).toBeVisible()
  await page.goto('/#/history')
  const family=page.locator('.record-family')
  await expect(family.locator(':scope > .record-button')).toHaveAttribute('id','round-version-53')
  await expect(family.locator('details .record-button')).toHaveCount(0)
  await family.getByText('원본·정정 이력 54개',{exact:true}).click()
  await expect(family.locator('details .record-button')).toHaveCount(50)
  await family.getByRole('button',{name:'다음 이력'}).click()
  await expect(family.locator('details .record-button')).toHaveCount(3)
  await family.locator('#round-version-0').click()
  await page.getByRole('button',{name:'이전 화면',exact:true}).click()
  await expect(family.locator('#round-version-0')).toBeFocused()
  await page.getByRole('button',{name:'통계 보기',exact:true}).click()
  await page.getByText('집계한 라운드 1개',{exact:true}).click()
  await expect(page.getByRole('button',{name:'정정 이력 53 · 2026-12-01 · 정정 확정본',exact:true})).toBeVisible()
})
