import {expect,test,type Page} from '@playwright/test'
import {empty,exportBackup,type Saved} from '../src/records'

async function storedRound(page:Page){
  return page.evaluate(async()=>{
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{
      const request=indexedDB.open('golf-ledger',1)
      request.onsuccess=()=>resolve(request.result)
      request.onerror=()=>reject(request.error)
    })
    try{
      return await new Promise<Saved>((resolve,reject)=>{
        const request=db.transaction('library').objectStore('library').get('current')
        request.onsuccess=()=>resolve(request.result.rounds[0])
        request.onerror=()=>reject(request.error)
      })
    }finally{db.close()}
  })
}

// Stay in the same document. Reloading or opening through History clears
// the in-memory undo action independently of the backup restore handler.
async function navigate(page:Page,hash:string){
  await page.evaluate(value=>{location.hash=value},hash)
}

test('restoring a different scorecard with the same ID, revision and score invalidates the previous undo',async({page})=>{
  await page.goto('/#/setup')
  await page.getByLabel('코스 이름',{exact:true}).fill('교체 전 코스')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  const original=page.getByLabel('선수 1 타수',{exact:true})
  const undo=page.getByRole('button',{name:'직전 입력 복구',exact:true})
  await original.fill('+1')
  await original.press('Enter')
  await expect(undo).toBeEnabled()
  const saved=await storedRound(page)
  expect(saved.scores[0][0]).toBe(5)
  const live='#/live/'+saved.id

  // The old undo would change the new player's saved 5 to null.
  const replacement=structuredClone(saved)
  replacement.title='복원한 코스'
  replacement.players[0]={...replacement.players[0],id:'restored-player',name:'새 선수'}
  const backup=exportBackup({...empty(),rounds:[replacement]})
  async function preview(){
    await navigate(page,'#/backup')
    await page.locator('input[type=file]').evaluate((input:HTMLInputElement,json)=>{
      const selection=new DataTransfer()
      selection.items.add(new File([json],'replacement.json',{type:'application/json'}))
      input.files=selection.files
      input.dispatchEvent(new Event('change',{bubbles:true}))
    },backup)
    await page.getByLabel('복원 방식').selectOption('replace')
  }

  // A cancelled preview must leave the valid undo action available.
  await preview()
  await page.locator('.restore-preview').getByRole('button',{name:'취소',exact:true}).click()
  await navigate(page,live)
  await expect(original).toHaveValue('+1')
  await expect(undo).toBeEnabled()

  await preview()
  await page.getByRole('button',{name:'현재 기록 전체 교체 확인',exact:true}).click()
  await expect(page.locator('.restore-preview')).toHaveCount(0)
  await navigate(page,live)
  const restored=page.getByLabel('새 선수 타수',{exact:true})
  await expect(restored).toHaveValue('+1')
  await expect(undo).toBeDisabled()
  expect(await storedRound(page)).toEqual(replacement)

  // Only new edits may become undoable, and their baseline is the restore.
  await restored.fill('+2')
  await restored.press('Enter')
  await expect(undo).toBeEnabled()
  await expect.poll(async()=>(await storedRound(page)).scores[0][0]).toBe(6)
  await undo.click()
  await expect(restored).toHaveValue('+1')
  await expect(undo).toBeDisabled()
  await expect.poll(async()=>(await storedRound(page)).scores).toEqual(replacement.scores)
})
