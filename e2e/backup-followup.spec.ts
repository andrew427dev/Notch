import {test,expect,type Page} from '@playwright/test'
import {readFile} from 'node:fs/promises'

async function backup(page:Page){
  const pending=page.waitForEvent('download')
  await page.getByRole('button',{name:'백업 내려받기',exact:true}).click()
  const download=await pending
  return readFile((await download.path())!)
}
test('backup status compares content after other-tab changes and ignores replacement revision',async({page,context})=>{
  await page.goto('/#/backup')
  await expect(page.getByText('아직 내보내기를 요청하지 않았습니다.',{exact:true})).toBeVisible()
  await backup(page)
  const current=page.getByText('현재 기록은 마지막 내보내기 요청 내용과 같습니다.',{exact:true})
  await expect(current).toBeVisible()
  const writer=await context.newPage()
  await writer.goto('/#/setup')
  await writer.getByLabel('코스 이름',{exact:true}).fill('변경 확인 라운드')
  await writer.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(writer.getByRole('heading',{name:'실시간 스코어카드',exact:true})).toBeVisible()
  await page.bringToFront()
  await page.evaluate(()=>dispatchEvent(new Event('focus')))
  await expect(page.getByText('내보내기 이후 기록이 변경됐습니다. 다시 백업하세요.',{exact:true})).toBeVisible()
  const file=await backup(page)
  await expect(current).toBeVisible()
  // A restore changes the library revision, but identical records are still covered.
  await page.evaluate(()=>new Promise<void>((resolve,reject)=>{
    const open=indexedDB.open('golf-ledger',1)
    open.onsuccess=()=>{const db=open.result,tx=db.transaction('library','readwrite'),store=tx.objectStore('library'),req=store.get('current');req.onsuccess=()=>store.put({...req.result,revision:req.result.revision+1},'current');tx.oncomplete=()=>{db.close();resolve()};tx.onabort=()=>reject(tx.error)}
  }))
  await page.reload()
  await expect(current).toBeVisible()
  await page.locator('input[type=file]').setInputFiles({name:'same.json',mimeType:'application/json',buffer:file})
  await expect(page.getByText('이미 같은 기록입니다. 이전 복구 지점이 유지됩니다.',{exact:true})).toBeVisible()
  await expect(current).toBeVisible()
})
test('failed export keeps prior coverage metadata without claiming a new backup',async({page})=>{
  await page.goto('/#/backup');await backup(page)
  const previous=await page.evaluate(()=>localStorage.getItem('notch:backup-activity'))
  await page.evaluate(()=>{IDBDatabase.prototype.transaction=function(){throw new DOMException('읽기 실패','InvalidStateError')}})
  await page.getByRole('button',{name:'백업 내려받기',exact:true}).click()
  await expect(page.getByRole('alert')).toContainText('기록 저장소를 열지 못했습니다')
  expect(await page.evaluate(()=>localStorage.getItem('notch:backup-activity'))).toBe(previous)
})
