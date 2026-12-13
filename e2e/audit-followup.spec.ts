import {test,expect,type Page} from '@playwright/test'
import {captureState} from './capture-state'
import {readFile} from 'node:fs/promises'
import {defaults} from '../src/engine'

function backup(ids=['constructor','__proto__','toString','safe-round~1']){
  return {format:'golf-ledger',schemaVersion:1,data:{version:1,revision:0,presets:[],rounds:ids.map(id=>({
    id,title:'QA '+id,date:'2026-11-28',revision:0,events:[],engine:'2.1.0',
    players:[0,1].map(i=>({id:String(i),name:'선수 '+i,handicap:0})),
    holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),scores:[[5,4],...Array.from({length:8},()=>[null,null])],rules:defaults()
  }))}}
}
async function importBackup(page:Page,data=backup()){
  await page.goto('/#/backup')
  await page.getByRole('heading',{name:'백업과 복원',exact:true}).waitFor()
  await page.locator('input[type=file]').setInputFiles({name:'safe.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
  await page.getByRole('button',{name:'병합 확인',exact:true}).click()
  await expect(page.getByText('복원을 완료했습니다. 복원 전 보관본으로 되돌릴 수 있습니다.',{exact:true})).toBeVisible()
}
test('backup IDs reopen through home and history, retaining saved and future scores',async({page})=>{
  const errors:Error[]=[];page.on('pageerror',e=>errors.push(e))
  await importBackup(page)
  for(const id of ['constructor','__proto__','toString','safe-round~1']){
    await page.goto('/#/history');await page.locator('[id="round-'+id+'"]').click()
    await expect(page.getByRole('heading',{name:'02번 홀',exact:true})).toBeVisible()
    await page.getByRole('button',{name:'1번 홀',exact:true}).click()
    await expect(page.getByLabel('선수 0 타수',{exact:true})).toHaveValue('+1')
    await page.reload();await expect(page.getByRole('heading',{name:'01번 홀',exact:true})).toBeVisible()
    await page.getByRole('button',{name:'9번 홀',exact:true}).click()
    await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('E')
    await expect(page.getByText('E · 저장 전',{exact:true})).toHaveCount(2)
  }
  await page.goto('/#/home');await expect(page.getByRole('button',{name:'9번 홀 이어서 입력',exact:true})).toBeVisible()
  expect(errors).toEqual([])
})
test('late backup file cannot replace a newer preview or reappear after cancellation',async({page})=>{
  await page.goto('/#/backup');await page.getByRole('heading',{name:'백업과 복원',exact:true}).waitFor()
  await page.evaluate(()=>{
    function delayed<T>(original:(this:File)=>Promise<T>){
      return function(this:File){
        if(this.name==='slow.json')return new Promise<T>(resolve=>{(window as any).finishOld=async()=>resolve(await original.call(this))})
        return original.call(this)
      }
    }
    File.prototype.arrayBuffer=delayed(File.prototype.arrayBuffer)
    File.prototype.text=delayed(File.prototype.text) // Previously published builds
  })
  const data=backup(['normal'])
  await page.locator('input[type=file]').setInputFiles({name:'slow.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
  await expect(page.getByText('slow.json 읽는 중…')).toBeVisible()
  await page.locator('input[type=file]').setInputFiles({name:'new.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup([])))})
  await expect(page.locator('.restore-preview')).toContainText('선택한 자료: new.json')
  await page.evaluate(async()=>{await (window as any).finishOld()})
  await expect(page.locator('.restore-preview')).toContainText('선택한 자료: new.json')
  await expect(page.locator('.restore-preview')).toContainText('0 라운드 · 0 프리셋')
  await page.locator('input[type=file]').setInputFiles({name:'slow.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
  await page.getByRole('button',{name:'파일 선택 취소',exact:true}).click();await page.evaluate(async()=>{await (window as any).finishOld()})
  await expect(page.locator('.restore-preview')).toHaveCount(0)
})
test('leaving during initial photo preparation warns and creates no late object URL',async({page})=>{
  await importBackup(page,backup(['normal']));await page.goto('/#/photo/normal')
  await page.getByRole('heading',{name:'사진 점수 교정',exact:true}).waitFor()
  await page.evaluate(()=>{
    const original=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){return new Promise(resolve=>{(window as any).finishPhoto=async()=>resolve(await original.call(this))})}
    const create=URL.createObjectURL;(window as any).allocated=[];URL.createObjectURL=function(blob){const url=create.call(URL,blob);(window as any).allocated.push(url);return url}
  })
  await page.locator('input[type=file]').setInputFiles({name:'slow.png',mimeType:'image/png',buffer:Buffer.from([1,2,3])})
  let warned=false;page.once('dialog',async dialog=>{warned=true;await dialog.accept()})
  await page.getByRole('link',{name:'Notch 홈',exact:true}).click();await expect(page).toHaveURL(/#\/home$/)
  await page.evaluate(async()=>{await (window as any).finishPhoto()})
  expect(warned).toBe(true);expect(await page.evaluate(()=>(window as any).allocated)).toEqual([])
})
test('render failures expose a recovery path without deleting stored scores',async({page})=>{
  const healthy=backup(['normal'])
  await importBackup(page,healthy)
  async function downloadFrom(button:string) {
    const downloading=page.waitForEvent('download')
    await page.getByRole('button',{name:button,exact:true}).click()
    return JSON.parse(await readFile((await(await downloading).path())!,'utf8'))
  }
  await page.evaluate(async()=>{
    const db=await new Promise<IDBDatabase>(resolve=>{const q=indexedDB.open('golf-ledger',1);q.onsuccess=()=>resolve(q.result)})
    await new Promise<void>((resolve,reject)=>{const tx=db.transaction('library','readwrite'),store=tx.objectStore('library'),q=store.get('current');q.onsuccess=()=>{q.result.rounds[0].title={broken:true};store.put(q.result,'current')};tx.oncomplete=()=>{db.close();resolve()};tx.onabort=()=>reject(tx.error)})
  })
  await page.goto('/#/home');await page.reload()
  await expect(page.getByRole('heading',{name:'화면을 열지 못했습니다',exact:true})).toBeVisible()
  await captureState(page,'91:1337')
  const emergency=await downloadFrom('저장된 기록 내려받기')
  expect(emergency.data.rounds).toEqual([{...healthy.data.rounds[0],title:{broken:true}}])
  await page.getByRole('button',{name:'기록 복구 화면 열기',exact:true}).click()
  await expect(page.getByRole('heading',{name:'백업과 복원',exact:true})).toBeVisible()
  expect(await downloadFrom('백업 내려받기')).toEqual(emergency)
  await captureState(page,'95:1619')
  await page.locator('input[type=file]').setInputFiles({name:'healthy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(healthy))})
  await page.getByLabel('복원 방식').selectOption('replace')
  await page.getByText('영향받는 항목 보기',{exact:true}).click()
  await expect(page.getByText('이름을 읽을 수 없는 라운드',{exact:false})).toBeVisible()
  await captureState(page,'91:1346')
  await page.getByRole('button',{name:'현재 기록 전체 교체 확인',exact:true}).click()
  await expect(page.getByText('복원을 완료했습니다. 복원 전 보관본으로 되돌릴 수 있습니다.',{exact:true})).toBeVisible()
  expect((await downloadFrom('백업 내려받기')).data.rounds).toEqual(healthy.data.rounds)
  await page.getByText('복원 전 보관본',{exact:true}).click()
  expect(await downloadFrom('복원 전 보관본 내려받기')).toEqual(emergency)
})
