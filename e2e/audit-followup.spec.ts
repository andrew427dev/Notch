import {test,expect,type Page} from '@playwright/test'
import {defaults,ENGINE} from '../src/engine'

function backup(ids=['constructor','__proto__','toString','safe-round~1']){
  return {format:'golf-ledger',schemaVersion:1,data:{version:1,revision:0,presets:[],rounds:ids.map(id=>({
    id,title:'QA '+id,date:'2026-11-28',revision:0,events:[],engine:ENGINE,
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
  await page.evaluate(()=>{const original=File.prototype.text;File.prototype.text=function(){if(this.name==='slow.json')return new Promise(resolve=>{(window as any).finishOld=async()=>resolve(await original.call(this))});return original.call(this)}})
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
  await importBackup(page,backup(['normal']))
  await page.evaluate(async()=>{
    const db=await new Promise<IDBDatabase>(resolve=>{const q=indexedDB.open('golf-ledger',1);q.onsuccess=()=>resolve(q.result)})
    await new Promise<void>((resolve,reject)=>{const tx=db.transaction('library','readwrite'),store=tx.objectStore('library'),q=store.get('current');q.onsuccess=()=>{q.result.rounds[0].title={broken:true};store.put(q.result,'current')};tx.oncomplete=()=>{db.close();resolve()};tx.onabort=()=>reject(tx.error)})
  })
  await page.goto('/#/home');await page.reload()
  await expect(page.getByRole('heading',{name:'화면을 열지 못했습니다',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'기록 복구 화면 열기',exact:true}).click()
  await expect(page.getByRole('heading',{name:'백업과 복원',exact:true})).toBeVisible()
  const downloaded=page.waitForEvent('download');await page.getByRole('button',{name:'백업 내려받기',exact:true}).click()
  const {readFile}=await import('node:fs/promises'),raw=JSON.parse(await readFile((await(await downloaded).path())!,'utf8'))
  expect(raw.data.rounds[0].scores[0]).toEqual([5,4]);expect(raw.data.rounds).toHaveLength(1)
})
