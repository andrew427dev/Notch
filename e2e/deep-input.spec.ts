import {test,expect,type Page} from '@playwright/test'

async function saved(page:Page){
  return page.evaluate(async()=>{
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('golf-ledger',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
    return new Promise<any>((resolve,reject)=>{const r=db.transaction('library').objectStore('library').get('current');r.onsuccess=()=>{resolve(r.result.rounds[0]);db.close()};r.onerror=()=>reject(r.error)})
  })
}
async function create(page:Page){
  await page.goto('/#/setup');await page.getByLabel('코스 이름').fill('기본 파 검증')
  await page.getByText('홀별 파와 난도',{exact:true}).click()
  await page.getByLabel('1번 파',{exact:true}).fill('3')
  await page.getByLabel('2번 파',{exact:true}).fill('5')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(page.getByLabel('점수 표기',{exact:true})).toHaveValue('relative')
}
test('untouched E confirms only the current hole, preserves edited scores and leaves skipped holes empty',async({page})=>{
  await create(page)
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('E')
  await expect(page.getByText('E · 저장 전',{exact:true})).toHaveCount(2)
  expect((await saved(page)).scores[0]).toEqual([null,null])
  await page.getByRole('button',{name:/^(?:다음 홀|파로 채우고 다음 홀)$/,exact:true}).click()
  await expect(page.getByRole('heading',{name:'02번 홀',exact:true})).toBeVisible()
  expect((await saved(page)).scores.slice(0,2)).toEqual([[3,3],[null,null]])
  const input=page.getByLabel('선수 1 타수',{exact:true})
  await input.fill('+2')
  await page.getByRole('button',{name:/^(?:다음 홀|파로 채우고 다음 홀)$/,exact:true}).click()
  await expect(page.getByRole('heading',{name:'03번 홀',exact:true})).toBeVisible()
  const round=await saved(page)
  expect(round.scores[1]).toEqual([7,5])
  expect(round.scores.slice(2).every((row:any[])=>row.every(v=>v===null))).toBe(true)
  expect(round.events.filter((e:any)=>e.source==='default-par')).toHaveLength(3)
  await page.getByRole('button',{name:'5번 홀',exact:true}).click()
  expect((await saved(page)).scores[4]).toEqual([null,null])
  await page.getByRole('button',{name:/^(?:현재 홀 저장·결과 보기|파로 채우고 결과 보기|결과 보기)$/,exact:true}).click()
  expect((await saved(page)).scores[4]).toEqual([4,4])
  expect((await saved(page)).scores[3]).toEqual([null,null])
  await expect(page.getByRole('button',{name:'결과 확정',exact:true})).toBeDisabled()
})
test('invalid input blocks confirmation and cannot silently become default par',async({page})=>{
  await create(page)
  await page.getByLabel('점수 표기',{exact:true}).selectOption('gross')
  const input=page.getByLabel('선수 1 타수',{exact:true})
  await input.fill('0');await input.press('Enter')
  await expect(page.locator('.score-error')).toBeInViewport()
  await expect(page.locator('.score-error')).toContainText('1~99')
  if (test.info().project.metadata.hasDataFixes !== false) {
    await expect(page.getByRole('alert')).toContainText('1~99')
    await expect(input).toBeFocused()
  }
  await page.getByRole('button',{name:/^(?:다음 홀|파로 채우고 다음 홀)$/,exact:true}).click()
  await expect(page.getByRole('heading',{name:'01번 홀',exact:true})).toBeVisible()
  expect((await saved(page)).scores[0]).toEqual([null,null])
  await input.fill('4');await page.getByRole('button',{name:/^(?:다음 홀|파로 채우고 다음 홀)$/,exact:true}).click()
  await expect(page.getByRole('heading',{name:'02번 홀',exact:true})).toBeVisible()
  expect((await saved(page)).scores[0]).toEqual([4,3])
})
test('Net default represents gross par even with a handicap and last-hole confirmation saves before results',async({page})=>{
  await page.goto('/#/setup');await page.getByLabel('코스 이름').fill('Net 기본 파')
  await page.locator('.player-handicap summary').first().click()
  await page.getByLabel('1번 선수 플레이 핸디',{exact:true}).fill('9')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await page.getByLabel('점수 표기',{exact:true}).selectOption('net')
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('3')
  for(let h=1;h<9;h++){
    await page.getByRole('button',{name:/^(?:다음 홀|파로 채우고 다음 홀)$/,exact:true}).click()
    await expect(page.getByRole('heading',{name:String(h+1).padStart(2,'0')+'번 홀',exact:true})).toBeVisible()
  }
  await page.getByRole('button',{name:/^(?:현재 홀 저장·결과 보기|파로 채우고 결과 보기|결과 보기)$/,exact:true}).click()
  await expect(page).toHaveURL(/#\/result\//)
  expect((await saved(page)).scores.every((row:any[])=>row.every(v=>v===4))).toBe(true)
  await expect(page.getByRole('button',{name:'결과 확정',exact:true})).toBeEnabled()
  await page.reload();await expect(page.getByRole('button',{name:'결과 확정',exact:true})).toBeEnabled()
})
test('failed score save preserves the draft and blocks default confirmation until retry succeeds',async({page})=>{
  await create(page)
  await page.evaluate(()=>{
    const original=IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put=function(...args:Parameters<IDBObjectStore['put']>){
      IDBObjectStore.prototype.put=original
      throw new DOMException('저장 공간','QuotaExceededError')
    }
  })
  const input=page.getByLabel('선수 1 타수',{exact:true})
  await input.fill('+2');await input.press('Enter')
  await expect(page.getByRole('alert')).toContainText('저장 공간')
  await expect(page.locator('.score-row').first().locator('.score-error')).toContainText('저장 공간')
  await expect(input).toHaveValue('+2')
  expect((await saved(page)).scores[0]).toEqual([null,null])
  for(let n=0;n<2;n++)await page.getByRole('button',{name:/^(?:다음 홀|파로 채우고 다음 홀)$/,exact:true}).click()
  await expect(page.getByRole('heading',{name:'01번 홀',exact:true})).toBeVisible()
  expect((await saved(page)).scores[0]).toEqual([null,null])
  await input.fill('');await input.fill('+2');await input.press('Enter')
  await expect.poll(async()=>(await saved(page)).scores[0][0]).toBe(5)
  await page.getByRole('button',{name:/^(?:다음 홀|파로 채우고 다음 홀)$/,exact:true}).click()
  await expect(page.getByRole('heading',{name:'02번 홀',exact:true})).toBeVisible()
  expect((await saved(page)).scores[0]).toEqual([5,3])
})
test('confirmation locks score editing and both hole selectors while storage completion is pending',async({page})=>{
  await create(page)
  await page.evaluate(()=>{
    const descriptor=Object.getOwnPropertyDescriptor(IDBTransaction.prototype,'oncomplete')!
    Object.defineProperty(IDBTransaction.prototype,'oncomplete',{
      configurable:true,get:descriptor.get,
      set(handler){
        Object.defineProperty(IDBTransaction.prototype,'oncomplete',descriptor)
        descriptor.set!.call(this,function(this:IDBTransaction,event:Event){setTimeout(()=>handler.call(this,event),1200)})
      }
    })
  })
  const input=page.getByLabel('선수 1 타수',{exact:true})
  await input.fill('+2');await input.press('Enter')
  await expect(input).toBeDisabled()
  await page.getByRole('button',{name:/^(?:다음 홀|파로 채우고 다음 홀)$/,exact:true}).click()
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toBeDisabled()
  await expect(page.getByRole('button',{name:'선수 1 한 타 늘리기',exact:true})).toBeDisabled()
  await expect(page.getByRole('button',{name:'5번 홀',exact:true})).toBeDisabled()
  await expect(page.locator('.course-board button[aria-label="5번 홀 편집"]')).toBeDisabled()
  await expect(page.getByRole('heading',{name:'02번 홀',exact:true})).toBeVisible()
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toBeEnabled()
  expect((await saved(page)).scores.slice(0,2)).toEqual([[5,3],[null,null]])
})
