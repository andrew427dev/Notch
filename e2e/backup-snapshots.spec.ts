import {expect,test,type Page} from '@playwright/test'
import {defaults} from '../src/engine'
import {empty,exportBackup,finalize,type Saved} from '../src/records'

function game(id:string):Saved{
  return {id,title:'보관 시험 '+id,date:'2026-12-13',engine:'2.1.0',revision:0,events:[],rules:defaults(),
    players:['가','나'].map((name,i)=>({id:'p'+i,name,handicap:0})),
    holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),scores:Array.from({length:9},()=>[4,5])}
}
const records=(count:number)=>Array.from({length:count},(_,i)=>game('Round-'+i))
const confirm=(p:Page)=>p.getByRole('button',{name:'현재 기록 전체 교체 확인',exact:true})
const preview=(p:Page)=>p.getByRole('button',{name:'복원 전 기록 복구 미리보기',exact:true})
async function replace(page:Page,rounds:Saved[]){
  await page.goto('/#/backup')
  const raw=exportBackup({...empty(),rounds})
  await page.locator('input[type=file]').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(raw)})
  await page.getByLabel('복원 방식').selectOption('replace')
  await confirm(page).click()
  await expect(page.locator('.restore-preview')).toHaveCount(0)
  await expect(page.getByText('복원을 완료했습니다. 복원 전 보관본으로 되돌릴 수 있습니다.',{exact:true})).toBeVisible()
}
async function counts(page:Page){
  return page.evaluate(()=>new Promise<number[]>((resolve,reject)=>{
    const request=indexedDB.open('golf-ledger',1)
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>{
      const db=request.result,tx=db.transaction('library'),store=tx.objectStore('library')
      const current=store.get('current'),point=store.get('before-restore')
      tx.oncomplete=()=>{db.close();resolve([current.result.rounds.length,point.result.data.rounds.length])}
      tx.onabort=()=>{db.close();reject(tx.error)}
    }
  }))
}
async function seedPreview(page:Page){
  await replace(page,records(1))
  await page.getByText('복원 전 보관본',{exact:true}).click()
  await preview(page).click()
  await expect(page.locator('.restore-preview')).toContainText('보관본 내용0 라운드')
  await expect(confirm(page)).toBeEnabled()
}

for(const missedEvents of [false,true]){
  test('a second-window replacement invalidates a stale preview '+(missedEvents?'inside the write transaction':'on return'),async({page,context})=>{
    if(missedEvents)await page.addInitScript(()=>{
      // Install on this page before application listeners. Suppress only
      // notifications, not the actual write, IndexedDB read or confirm click.
      const stop=(event:Event)=>event.stopImmediatePropagation()
      window.addEventListener('storage',stop,true)
      window.addEventListener('pageshow',stop,true)
      window.addEventListener('focus',event=>{if(event.target===window)stop(event)},true)
      document.addEventListener('visibilitychange',stop,true)
    })
    await seedPreview(page)
    const other=await context.newPage()
    await replace(other,records(3))
    await page.bringToFront()
    if(missedEvents){
      await expect(confirm(page)).toBeEnabled()
      await confirm(page).click()
    }else await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
    await expect(page.getByRole('alert')).toContainText('복원할 자료를 다시 선택하세요')
    await expect(confirm(page)).toHaveCount(0)
    await expect(page.locator('.restore-preview')).toHaveCount(0)
    expect(await counts(page)).toEqual([3,1])
    await expect(page.getByText(/· 1라운드 · 0프리셋/)).toBeVisible()
    await preview(page).click()
    await expect(page.locator('.restore-preview')).toContainText('현재 보관함3 라운드')
    await expect(page.locator('.restore-preview')).toContainText('보관본 내용1 라운드')
    await confirm(page).click()
    await expect.poll(()=>counts(page)).toEqual([1,3])
  })
}

test('a changed checkpoint alone is detected even when its timestamp and library revision are unchanged',async({page})=>{
  await seedPreview(page)
  await page.evaluate(rounds=>new Promise<void>((resolve,reject)=>{
    const request=indexedDB.open('golf-ledger',1)
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>{
      const db=request.result,tx=db.transaction('library','readwrite'),store=tx.objectStore('library')
      const point=store.get('before-restore')
      point.onsuccess=()=>{
        const value=point.result
        value.data.rounds=rounds
        store.put(value,'before-restore')
      }
      tx.oncomplete=()=>{db.close();resolve()}
      tx.onabort=()=>{db.close();reject(tx.error)}
    }
  }),records(2))
  await confirm(page).click()
  await expect(page.getByRole('alert')).toContainText('다시 선택하세요')
  await expect(page.locator('.restore-preview')).toHaveCount(0)
  expect(await counts(page)).toEqual([1,2])
})

test('history indicates exactly the statistics representative even when filters show another sibling',async({page})=>{
  const root=game('root'),first=game('first'),second=game('second'),draft=game('draft')
  first.previous=root.id;second.previous=root.id;draft.previous=first.id
  for(const r of [root,second,first])finalize(r)
  await replace(page,[root,first,second,draft])
  await page.goto('/#/history')
  await page.getByLabel('라운드 검색').fill('first')
  await expect(page.locator('#round-first')).not.toContainText('통계 반영본')
  await expect(page.getByRole('button',{name:'통계 반영본 보기',exact:true})).toBeVisible()
  await page.getByText('원본·정정 이력 4개',{exact:true}).click()
  await expect(page.locator('.record-button').filter({hasText:'통계 반영본'})).toHaveCount(1)
  await expect(page.locator('#round-second')).toContainText('통계 반영본')
  await page.getByRole('button',{name:'통계 보기',exact:true}).click()
  await page.getByText('집계한 라운드 1개',{exact:true}).click()
  await expect(page.getByRole('button',{name:/보관 시험 second/})).toBeVisible()
})
