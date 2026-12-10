import {test,expect,type Page} from '@playwright/test'

async function library(page:Page){
  return page.evaluate(async()=>{
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{const request=indexedDB.open('golf-ledger',1);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})
    return new Promise<any>((resolve,reject)=>{const request=db.transaction('library').objectStore('library').get('current');request.onsuccess=()=>{db.close();resolve(request.result)};request.onerror=()=>{db.close();reject(request.error)}})
  })
}
async function fourPlayers(page:Page){
  await page.goto('/#/setup')
  await page.getByLabel('코스 이름',{exact:true}).fill('4인 편집 위치')
  await page.getByRole('button',{name:'선수 추가',exact:true}).click()
  await page.getByRole('button',{name:'선수 추가',exact:true}).click()
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(page.getByRole('heading',{name:'01번 홀',exact:true})).toBeVisible()
}
async function par(page:Page,seat:number){
  await page.getByRole('button',{name:`선수 ${seat} 파로 입력`,exact:true}).click()
  await expect(page.locator('.score-row').nth(seat-1)).toContainText('저장됨')
}
async function restoreAt(page:Page,completed:number){
  const data=await library(page)
  data.rounds[0].scores=data.rounds[0].holes.map((_:unknown,h:number)=>Array(4).fill(h<completed?4:null))
  await page.evaluate(async data=>{
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{const request=indexedDB.open('golf-ledger',1);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})
    await new Promise<void>((resolve,reject)=>{const tx=db.transaction('library','readwrite');tx.objectStore('library').put(data,'current');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}})
    sessionStorage.removeItem('notch-positions')
  },data)
  await page.reload()
  await expect(page.getByRole('heading',{name:String(completed+1).padStart(2,'0')+'번 홀',exact:true})).toBeVisible()
}

test('new four-player input stays on the same hole for the final player’s consecutive plus clicks',async({page})=>{
  await fourPlayers(page)
  await expect(page.getByRole('button',{name:'파로 채우고 다음 홀',exact:true})).toBeVisible()
  for(let seat=1;seat<=3;seat++)await par(page,seat)
  const plus=page.getByRole('button',{name:'선수 4 한 타 늘리기',exact:true})
  await plus.click()
  await expect(page.getByLabel('선수 4 타수',{exact:true})).toHaveValue('+1')
  await expect(page.getByRole('heading',{name:'01번 홀',exact:true})).toBeVisible()
  await plus.click()
  await expect.poll(async()=>(await library(page)).rounds[0].scores[0]).toEqual([4,4,4,6])
  expect((await library(page)).rounds[0].scores[1]).toEqual([null,null,null,null])
  await expect(page.getByRole('button',{name:'다음 홀',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'다음 홀',exact:true}).click()
  await expect(page.getByRole('heading',{name:'02번 홀',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'미입력으로 다음 홀',exact:true}).click()
  await expect(page.getByRole('heading',{name:'03번 홀',exact:true})).toBeVisible()
  expect((await library(page)).rounds[0].scores[1]).toEqual([null,null,null,null])
})

test('direct/restored entry pins a recovered hole through direct input, reload, and another-tab refresh',async({page})=>{
  await fourPlayers(page)
  await restoreAt(page,1)
  for(let seat=1;seat<=3;seat++)await par(page,seat)
  const last=page.getByLabel('선수 4 타수',{exact:true})
  await last.fill('+2');await last.press('Enter')
  await expect.poll(async()=>(await library(page)).rounds[0].scores[1]).toEqual([4,4,4,6])
  await expect(page.getByRole('heading',{name:'02번 홀',exact:true})).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading',{name:'02번 홀',exact:true})).toBeVisible()
  const writer=await page.context().newPage()
  await writer.goto(page.url())
  await expect(writer.getByRole('heading',{name:'03번 홀',exact:true})).toBeVisible()
  await writer.getByRole('button',{name:'선수 1 한 타 늘리기',exact:true}).click()
  await expect.poll(async()=>(await library(writer)).rounds[0].scores[2][0]).toBe(5)
  await page.bringToFront()
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
  await expect(last).toHaveValue('+2')
  await expect(page.getByRole('heading',{name:'02번 홀',exact:true})).toBeVisible()
  await page.locator('.mobile-score-table summary').click()
  await expect(page.locator('.mobile-score-table tbody tr').first().locator('td').nth(2)).toHaveText('5')
  expect((await library(page)).rounds[0].scores[2]).toEqual([5,null,null,null])
  await writer.close()
})

test('last-hole completion stays on the last hole until explicit result navigation',async({page})=>{
  await fourPlayers(page)
  await restoreAt(page,8)
  await expect(page.getByRole('button',{name:'파로 채우고 결과 보기',exact:true})).toBeVisible()
  for(let seat=1;seat<=4;seat++)await par(page,seat)
  await expect(page.getByRole('heading',{name:'09번 홀',exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:'결과 보기',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'선수 4 한 타 늘리기',exact:true}).click()
  await expect.poll(async()=>(await library(page)).rounds[0].scores[8][3]).toBe(5)
  await expect(page.getByRole('heading',{name:'09번 홀',exact:true})).toBeVisible()
  const round=(await library(page)).rounds[0]
  expect(round.scores[0]).toEqual([4,4,4,4]);expect(round.final).toBeUndefined()
  await page.getByRole('button',{name:'결과 보기',exact:true}).click()
  await expect(page).toHaveURL(/#\/result\//)
  await page.getByRole('button',{name:'스코어카드 계속',exact:true}).click()
  await expect(page.getByRole('heading',{name:'09번 홀',exact:true})).toBeVisible()
})

test('last player save failure retains the hole and the intended value until retry succeeds',async({page})=>{
  await fourPlayers(page)
  for(let seat=1;seat<=3;seat++)await par(page,seat)
  await page.evaluate(()=>{
    const original=IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put=function(...args:Parameters<IDBObjectStore['put']>){IDBObjectStore.prototype.put=original;throw new DOMException('저장 공간','QuotaExceededError')}
  })
  const last=page.getByLabel('선수 4 타수',{exact:true})
  await last.fill('+2');await last.press('Enter')
  await expect(page.locator('.score-row').nth(3).locator('.score-error')).toContainText('저장 공간')
  await expect(last).toHaveValue('+2')
  await expect(page.getByRole('heading',{name:'01번 홀',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'파로 채우고 다음 홀',exact:true}).click()
  expect((await library(page)).rounds[0].scores[0]).toEqual([4,4,4,null])
  await page.getByRole('button',{name:'내 입력 다시 저장',exact:true}).click()
  await expect.poll(async()=>(await library(page)).rounds[0].scores[0]).toEqual([4,4,4,6])
  await expect(page.getByRole('heading',{name:'01번 홀',exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:'다음 홀',exact:true})).toBeVisible()
})
