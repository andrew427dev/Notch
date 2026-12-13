import {readFile} from 'node:fs/promises'
import {expect,test} from '@playwright/test'
import {defaults,ENGINE} from '../src/engine'
import {empty,exportBackup,finalize,mergeBackup,parseBackup,savePreset,type Library,type Saved} from '../src/records'

for(const legacy of [false,true])test('independent preset edits restore the new revision without doubling the old round or its statistics '+(legacy?'with legacy confirmation':'with proven aliases'),async({page})=>{
  const local=empty()
  savePreset(local,'기본',defaults()).id='rule'
  const remote=structuredClone(local)
  const game:Saved={id:'round',title:'두 기기 병합',date:'2026-12-13',engine:ENGINE,revision:0,events:[],
    preset:{id:'rule',version:1},rules:defaults(),players:['가','나'].map((name,i)=>({id:'p'+i,name,handicap:0})),
    holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),scores:Array.from({length:9},()=>[4,5])}
  finalize(game)
  remote.rounds.push(game)
  function edit(db:Library,unit:number){
    const rules=defaults()
    rules.games[0].unit=unit
    savePreset(db,'기본',rules,'rule')
  }
  const preview=page.locator('.restore-preview')
  const confirm=page.getByRole('button',{name:'병합 확인',exact:true})
  async function select(db:Library){
    await expect(page.getByRole('button',{name:'백업 파일 열기',exact:true})).toBeEnabled()
    await page.locator('input[type=file]').setInputFiles({
      name:'notch.json',mimeType:'application/json',buffer:Buffer.from(exportBackup(db))
    })
    await expect(preview).toBeVisible()
  }
  async function apply(){
    await confirm.click()
    await expect(preview).toHaveCount(0)
    await expect(page.getByText('복원을 완료했습니다. 복원 전 보관본으로 되돌릴 수 있습니다.',{exact:true})).toBeVisible()
  }
  await page.goto('/#/backup')
  edit(local,10)
  if(legacy){
    const old=mergeBackup(local,remote).data
    delete old.presets[1].mergeSourceId
    await select(old)
    await apply()
  }else{
    await select(local)
    await apply()
    await select(remote)
    await apply()
  }
  edit(remote,20)
  await select(remote)
  const keep=page.getByRole('checkbox',{name:'중복 의심 경기를 기존 기록으로 유지'})
  if(legacy){
    await expect(preview).toContainText('중복 의심 경기 1건')
    await preview.getByText('중복 의심 경기 확인',{exact:true}).click()
    await expect(preview.locator('details p')).toContainText('두 기기 병합 · 2026-12-13 · 9홀')
    await expect(preview.locator('details p')).toContainText('가 / 나')
    await expect(preview).toContainText('추가되는 기록·프리셋2')
    await expect(keep).not.toBeChecked()
    await keep.check()
  }else await expect(keep).toHaveCount(0)
  await expect(preview).toContainText('추가되는 기록·프리셋1')
  await expect(preview).toContainText('이미 같은 항목1')
  await apply()
  await page.reload()
  await select(remote)
  if(legacy){
    await expect(keep).not.toBeChecked()
    await keep.check()
  }
  await expect(confirm).toBeDisabled()
  await expect(preview).toContainText('현재 보관함1 라운드 · 3 프리셋')
  await expect(preview).toContainText('이미 같은 기록입니다. 이전 복구 지점이 유지됩니다.')
  const saving=page.waitForEvent('download')
  await page.getByRole('button',{name:'백업 내려받기',exact:true}).click()
  const file=await (await saving).path()
  const saved=parseBackup(await readFile(file!,'utf8'))
  expect(saved.rounds).toEqual([{...game,preset:{id:'rule~1',version:1}}])
  expect(saved.presets.map(p=>p.revisions.at(-1)!.rules.games[0].unit)).toEqual([10,1,20])
  await page.goto('/#/history')
  await expect(page.getByText('1개 라운드 묶음',{exact:true})).toBeVisible()
  const round=page.getByRole('button',{name:/두 기기 병합/})
  await expect(round).toContainText('통계 반영본')
  await round.click()
  await expect(page.getByRole('region',{name:'선택한 선수의 상대별 장부'}).locator(':scope > strong')).toHaveText('+9 P')
})

test('the final owner can retain a legacy draft without counting its renamed final twice',async({page})=>{
  const final:Saved={id:'round',title:'두 기기 경기',date:'2026-12-13',engine:ENGINE,revision:0,events:[],
    rules:defaults(),players:['가','나'].map((name,i)=>({id:'p'+i,name,handicap:0})),
    holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),scores:Array.from({length:9},()=>[4,5])}
  finalize(final)
  const draft=structuredClone(final)
  delete draft.final
  draft.scores[1][0]=null
  const alias={...final,id:'round~1'}
  const preview=page.locator('.restore-preview')
  const confirm=page.getByRole('button',{name:'병합 확인',exact:true})
  async function select(rounds:Saved[]){
    await expect(page.getByRole('button',{name:'백업 파일 열기',exact:true})).toBeEnabled()
    await page.locator('input[type=file]').setInputFiles({
      name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(exportBackup({...empty(),rounds}))
    })
    await expect(preview).toBeVisible()
  }
  await page.goto('/#/backup')
  await select([final])
  await confirm.click()
  await expect(preview).toHaveCount(0)
  await select([alias,draft])
  await expect(preview).toContainText('중복 의심 경기 1건')
  await expect(preview).toContainText('추가되는 기록·프리셋2')
  const keep=page.getByRole('checkbox',{name:'중복 의심 경기를 기존 기록으로 유지'})
  await expect(keep).not.toBeChecked()
  await keep.check()
  await expect(preview).toContainText('추가되는 기록·프리셋1')
  await confirm.click()
  await expect(preview).toHaveCount(0)
  await page.reload()
  await select([draft,alias])
  await expect(keep).not.toBeChecked()
  await keep.check()
  await expect(confirm).toBeDisabled()
  const saving=page.waitForEvent('download')
  await page.getByRole('button',{name:'백업 내려받기',exact:true}).click()
  const file=await (await saving).path()
  const raw=await readFile(file!,'utf8')
  const archived=JSON.parse(raw).data
  expect(archived.rounds).toEqual([final,{...draft,id:'round~2'}])
  expect(archived.mergeOrigins).toEqual([{kind:'round',id:'round~2',sourceId:'round'}])
  expect(parseBackup(raw).rounds).toEqual([final,{...draft,id:'round~2',mergeSourceId:'round'}])
  // Older tabs read the actual object store without running our JSON parser.
  const stored=await page.evaluate(()=>new Promise((resolve,reject)=>{
    const request=indexedDB.open('golf-ledger',1)
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>{
      const db=request.result,tx=db.transaction('library'),store=tx.objectStore('library')
      const current=store.get('current'),point=store.get('before-restore')
      tx.oncomplete=()=>{db.close();resolve({current:current.result,before:point.result.data.rounds})}
      tx.onabort=()=>{db.close();reject(tx.error)}
    }
  }))
  expect(stored).toEqual({current:archived,before:[final]})
})
