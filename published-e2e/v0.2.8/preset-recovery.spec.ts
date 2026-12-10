import {readFile} from 'node:fs/promises'
import {expect,test,type Page} from '@playwright/test'
import {defaults} from '../../src/engine'
import {empty,exportBackup,finalize,parseBackup,savePreset,setScore,type Library,type Saved} from '../../src/records'

async function chooseBackup(page:Page,library:Library){
  await page.locator('input[type=file]').setInputFiles({
    name:'notch-synthetic.json',mimeType:'application/json',buffer:Buffer.from(exportBackup(library))
  })
  await expect(page.getByRole('group',{name:'복원 미리보기'})).toBeVisible()
}
async function apply(page:Page,button:string){
  await page.getByRole('button',{name:button,exact:true}).click()
  await expect(page.getByRole('group',{name:'복원 미리보기'})).toHaveCount(0)
  await expect(page.getByText('복원을 완료했습니다. 복원 전 보관본으로 되돌릴 수 있습니다.',{exact:true})).toBeVisible()
}
async function downloadLibrary(page:Page){
  const saving=page.waitForEvent('download')
  await page.getByRole('button',{name:'백업 내려받기',exact:true}).click()
  const path=await (await saving).path()
  if(!path)throw Error('백업 다운로드 누락')
  const raw=await readFile(path,'utf8')
  // Check the bytes as exported, before any import-time repair.
  const library=JSON.parse(raw).data as Library
  expect(parseBackup(raw)).toEqual(library)
  return library
}
test('replacing the library before resuming a preset setup still exports a restorable round',async({page})=>{
  const data=empty(),rules=defaults()
  rules.games[0].unit=10
  savePreset(data,'10P 프리셋',rules)
  await page.goto('/#/backup')
  await chooseBackup(page,data)
  await apply(page,'병합 확인')
  await page.goto('/#/presets')
  await page.getByRole('button',{name:'이 룰로 시작',exact:true}).click()
  await page.getByLabel('코스 이름').fill('프리셋 초안 회귀')
  await page.goto('/#/backup')
  await chooseBackup(page,empty())
  await page.getByLabel('복원 방식').selectOption('replace')
  await apply(page,'현재 기록 전체 교체 확인')
  await page.goto('/#/home')
  await page.getByRole('button',{name:'라운드 설정 이어서 작성',exact:true}).click()
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(page.getByRole('heading',{name:'01번 홀',exact:true})).toBeVisible()
  await page.goto('/#/backup')
  const exported=await downloadLibrary(page)
  expect(exported.presets).toHaveLength(0)
  expect(exported.rounds).toHaveLength(1)
  expect(exported.rounds[0].rules).toEqual(rules)
  expect(exported.rounds[0].preset).toBeUndefined()
  await chooseBackup(page,exported)
  await expect(page.getByRole('button',{name:'병합 확인',exact:true})).toBeDisabled()
})
test('legacy missing preset preview can be cancelled and restored with its original frozen ledger',async({page})=>{
  const archived:Saved={
    id:'legacy-preset-link',engine:'2.1.0',title:'기존 라운드',date:'2026-12-01',revision:0,events:[],
    preset:{id:'missing-preset',version:1},rules:defaults(),
    players:['가','나'].map((name,i)=>({id:'player'+i,name,handicap:0})),
    holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),scores:Array.from({length:9},()=>[null,null])
  }
  for(let h=0;h<9;h++){setScore(archived,h,0,4);setScore(archived,h,1,5)}
  finalize(archived)
  const archive={...empty(),rounds:[archived]}
  await page.goto('/#/backup')
  await chooseBackup(page,archive)
  await expect(page.locator('.restore-preview')).toContainText('라운드 1개의 원래 프리셋 버전을 확인할 수 없어 연결을 해제합니다.')
  await page.getByRole('button',{name:'취소',exact:true}).click()
  expect((await downloadLibrary(page)).rounds).toHaveLength(0)
  await chooseBackup(page,archive)
  await apply(page,'병합 확인')
  const expected=structuredClone(archived)
  delete expected.preset
  expect((await downloadLibrary(page)).rounds).toEqual([expected])
  // An older release can also leave the same broken link in the live library.
  await page.evaluate(async library=>{
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{
      const request=indexedDB.open('golf-ledger',1)
      request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)
    })
    try{
      await new Promise<void>((resolve,reject)=>{
        const tx=db.transaction('library','readwrite')
        tx.objectStore('library').put(library,'current')
        tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error)
      })
    }finally{db.close()}
  },archive)
  await page.reload()
  await page.getByRole('button',{name:'라운드 기록 복구하기',exact:true}).click()
  await expect(page.getByRole('button',{name:'라운드 기록 복구하기',exact:true})).toHaveCount(0)
  expect((await downloadLibrary(page)).rounds).toEqual([expected])
  await page.getByText('복원 전 보관본',{exact:true}).click()
  const downloading=page.waitForEvent('download')
  await page.getByRole('button',{name:'복원 전 보관본 내려받기',exact:true}).click()
  const beforePath=await (await downloading).path()
  if(!beforePath)throw Error('복구 전 보관본 다운로드 누락')
  expect(JSON.parse(await readFile(beforePath,'utf8')).data.rounds).toEqual([archived])
  await page.getByRole('button',{name:'복원 전 기록 복구 미리보기',exact:true}).click()
  await expect(page.locator('.restore-preview')).toContainText('라운드 1개의 원래 프리셋 버전을 확인할 수 없어 연결을 해제합니다.')
  await expect(page.getByRole('button',{name:'현재 기록 전체 교체 확인',exact:true})).toBeDisabled()
})
