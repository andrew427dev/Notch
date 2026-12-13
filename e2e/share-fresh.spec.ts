import {test,expect,type Page} from '@playwright/test'

const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})
const tap=(page:Page,name:string)=>button(page,name).click()
const preview=(page:Page)=>page.getByLabel('공유할 결과 미리보기',{exact:true})
const total=(page:Page)=>page.locator('.qr-person .qr-total').first()
const toggle=(page:Page)=>page.locator('.result-share > summary').click()
type Probe=typeof window&{sent:string[],finishImage?:()=>void,failRead?:boolean}

async function prepare(page:Page,{missed=false,final=false}={}){
  await page.addInitScript(missed=>{
    if(missed){
      const stop=(event:Event)=>event.stopImmediatePropagation()
      window.addEventListener('storage',stop,true)
      window.addEventListener('pageshow',stop,true)
      window.addEventListener('focus',event=>{if(event.target===window)stop(event)},true)
      document.addEventListener('visibilitychange',stop,true)
    }
    const probe=window as Probe
    probe.sent=[]
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async(text:string)=>probe.sent.push(text)}})
    Object.defineProperty(navigator,'share',{configurable:true,value:async({text}:{text:string})=>probe.sent.push(text)})
    const click=HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click=function(){
      if(this.download)probe.sent.push(this.download)
      else click.call(this)
    }
  },missed)
  await page.goto('/')
  await tap(page,'3홀')
  await page.getByLabel('참가 인원',{exact:true}).selectOption('2')
  for(const name of ['3홀 시작','A 한 타 줄이기','1번 홀 저장하고 다음 홀','2번 홀 저장하고 다음 홀','저장하고 결과 보기'])await tap(page,name)
  if(final){
    await tap(page,'결과 확정')
    await expect(button(page,'정산 금액 정정')).toBeVisible()
  }
  await toggle(page)
  await expect(preview(page)).toHaveValue(/\+7,000원/)
  const other=await page.context().newPage()
  await other.goto(page.url())
  await expect(total(other)).toContainText('+7,000원')
  return other
}

async function change(page:Page,bonus:number,final=false){
  await tap(page,final?'정산 금액 정정':'정산 금액 수정')
  const dialog=page.getByRole('dialog')
  await dialog.getByLabel('버디 보너스',{exact:true}).fill(String(bonus))
  await tap(page,final?'금액 정정 사본 만들기':'변경 금액 저장')
  await expect(dialog).toHaveCount(0)
  await expect(total(page)).toContainText('+'+(bonus+2000).toLocaleString('ko-KR')+'원')
}

test('result and private preview refresh across tabs, discard PNG and require review',async({page})=>{
  const other=await prepare(page)
  await page.getByLabel('참가자 이름 포함').uncheck()
  await page.getByLabel('코스명 포함').uncheck()
  await page.getByLabel('날짜 포함').uncheck()
  await tap(page,'이미지 미리보기')
  await expect(page.locator('.share-image img')).toBeVisible()
  await change(other,10000)
  await expect(total(page)).toContainText('+12,000원')
  await expect(preview(page)).toHaveValue(/참가자 1 .*\+12,000원/)
  const comparison=page.getByRole('region',{name:'공유 전 변경 내역'})
  await expect(comparison.locator('dt')).toHaveText(['참가자 1','참가자 2'])
  await expect(comparison.locator('dd')).toHaveText(['+7,000원 → +12,000원','-7,000원 → -12,000원'])
  await expect(comparison).not.toContainText(/라운드|[0-9]{4}-[0-9]{2}-[0-9]{2}/)
  await expect(page.locator('.share-image')).toHaveCount(0)
  await expect(button(page,'텍스트 복사')).toBeDisabled()
  await toggle(page)
  await expect(preview(page)).toHaveCount(0)
  await toggle(page)
  await expect(button(page,'텍스트 기기 공유')).toBeDisabled()
  await tap(page,'최신 결과 확인')
  await expect(comparison).toHaveCount(0)
  await tap(page,'텍스트 복사')
  await tap(page,'텍스트 기기 공유')
  const text=await preview(page).inputValue()
  await expect.poll(()=>page.evaluate(()=>(window as Probe).sent)).toEqual([text,text])
})

test('with notifications missed, each export checks the saved result again',async({page})=>{
  const other=await prepare(page,{missed:true})
  for(const [i,action] of ['텍스트 복사','텍스트 기기 공유','이미지 미리보기','PNG 이미지 저장'].entries()){
    if(action==='PNG 이미지 저장'){
      await tap(page,'이미지 미리보기')
      await expect(page.locator('.share-image img')).toBeVisible()
    }
    await change(other,10000+i*1000)
    await expect(button(page,action)).toBeEnabled()
    await tap(page,action)
    await expect(total(page)).toContainText('+'+(12+i)+',000원')
    await expect(page.locator('.share-image')).toHaveCount(0)
    await expect(button(page,'텍스트 복사')).toBeDisabled()
    expect(await page.evaluate(()=>(window as Probe).sent)).toEqual([])
    await tap(page,'최신 결과 확인')
    await expect(button(page,'텍스트 복사')).toBeEnabled()
  }
})

test('a correction in another tab leaves the original final intact and invites opening the new result',async({page})=>{
  const other=await prepare(page,{final:true})
  const original=page.url()
  await change(other,10000,true)
  await expect(button(page,'텍스트 복사')).toBeDisabled()
  await expect(preview(page)).toHaveValue(/확정 결과/)
  await expect(page.locator('.share-changes')).toHaveCount(0)
  await expect(total(page)).toContainText('+7,000원')
  await expect(page).toHaveURL(original)
  await page.getByRole('link',{name:'최신 정정 사본 보기'}).click()
  await expect(page).toHaveURL(other.url())
  await expect(total(page)).toContainText('+12,000원')
})

test('a slow PNG is checked again after encoding even when all notifications were missed',async({page})=>{
  const other=await prepare(page,{missed:true})
  await page.evaluate(()=>{
    const encode=HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob=function(callback,type,quality){
      encode.call(this,blob=>{(window as Probe).finishImage=()=>callback(blob)},type,quality)
    }
  })
  await tap(page,'이미지 미리보기')
  await page.waitForFunction(()=>typeof (window as Probe).finishImage==='function')
  await change(other,10000)
  await page.evaluate(()=>(window as Probe).finishImage!())
  await expect(total(page)).toContainText('+12,000원')
  await expect(button(page,'이미지 미리보기')).toBeDisabled()
  await expect(page.locator('.share-image')).toHaveCount(0)
})

test('failed read blocks sharing and hides the obsolete preview until retry',async({page})=>{
  await prepare(page,{missed:true})
  await page.evaluate(()=>{
    const get=IDBObjectStore.prototype.get
    ;(window as Probe).failRead=true
    IDBObjectStore.prototype.get=function(key){
      if(key==='current'&&(window as Probe).failRead)throw new DOMException('unavailable')
      return get.call(this,key)
    }
  })
  await tap(page,'텍스트 복사')
  await expect(preview(page)).toHaveCount(0)
  await expect(button(page,'텍스트 복사')).toBeDisabled()
  expect(await page.evaluate(()=>(window as Probe).sent)).toEqual([])
  await page.evaluate(()=>{(window as Probe).failRead=false})
  await tap(page,'기록 다시 확인')
  await expect(preview(page)).toHaveValue(/\+7,000원/)
  await expect(button(page,'텍스트 복사')).toBeEnabled()
})
