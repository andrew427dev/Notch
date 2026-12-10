import {test,expect,type Page} from '@playwright/test'

async function openPhoto(page:Page){
  await page.goto('/#/setup')
  await page.getByLabel('코스 이름').fill('사진 보호 검증')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await page.getByRole('button',{name:'사진에서 가져오기',exact:true}).click()
}
async function card(page:Page,name='scores.png'){
  const png=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=901;canvas.height=161
    const ctx=canvas.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,901,161);ctx.fillStyle='black';ctx.font='40px Arial'
    for(let j=0;j<=9;j++)ctx.fillRect(j*100,0,1,161)
    for(let i=0;i<=2;i++)ctx.fillRect(0,i*80,901,1)
    for(let seat=0;seat<2;seat++)for(let hole=0;hole<9;hole++)ctx.fillText(String(4+seat),hole*100+37,seat*80+55)
    return canvas.toDataURL().split(',')[1]
  })
  return {name,mimeType:'image/png',buffer:Buffer.from(png,'base64')}
}

test('preparation can be cancelled while an image read hangs, preserving existing photos',async({page})=>{
  await page.addInitScript(()=>{
    const original=Blob.prototype.arrayBuffer
    Blob.prototype.arrayBuffer=function(){return (this as File).name==='slow.png'?new Promise<ArrayBuffer>(()=>{}):original.call(this)}
  })
  await openPhoto(page)
  const picker=page.getByLabel('스코어카드 사진 여러 장')
  await picker.setInputFiles(await card(page))
  await expect(page.getByRole('img',{name:'scores.png 카드 전체',exact:true})).toBeVisible()
  await picker.setInputFiles(await card(page,'slow.png'))
  await page.getByRole('button',{name:'사진 준비 취소',exact:true}).click()
  await expect(page.getByText('사진 준비를 취소했습니다. 기존 사진은 유지됩니다.',{exact:true})).toBeVisible()
  await expect(picker).toBeEnabled()
  await expect(page.getByRole('img',{name:'scores.png 카드 전체',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
  await expect(page.locator('#photo-cell-0-0')).toBeVisible()
  await expect(page.getByRole('button',{name:'0셀 확인 · 스코어카드에 적용',exact:true})).toBeDisabled()
})

test('OCR timeout terminates the worker and allows a retry without writing scores',async({page})=>{
  await page.addInitScript(()=>{
    const NativeWorker=window.Worker,nativeTimeout=window.setTimeout
    const state=window as typeof window&{stallPhoto:boolean,terminatedPhoto:number}
    state.stallPhoto=true;state.terminatedPhoto=0
    window.Worker=class extends NativeWorker{
      postMessage(message:unknown){if(!state.stallPhoto)super.postMessage(message)}
      terminate(){state.terminatedPhoto++;super.terminate()}
    }
    window.setTimeout=((handler:TimerHandler,delay?:number,...args:unknown[])=>nativeTimeout(handler,state.stallPhoto&&delay===30000?30:delay,...args)) as typeof window.setTimeout
  })
  await openPhoto(page)
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles(await card(page))
  await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
  await expect(page.getByText(/사진 한 장의 판독 시간이 30초를 넘었습니다/)).toBeVisible()
  expect(await page.evaluate(()=>(window as any).terminatedPhoto)).toBeGreaterThanOrEqual(1)
  await expect(page.locator('[id^="photo-cell-"]')).toHaveCount(0)
  await page.evaluate(()=>{(window as any).stallPhoto=false})
  await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
  await expect(page.locator('#photo-cell-0-0')).toBeVisible()
  await expect(page.getByRole('button',{name:'0셀 확인 · 스코어카드에 적용',exact:true})).toBeDisabled()
})

test('crop keyboard controls use the displayed rotated image coordinates and score fields name their cell',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await openPhoto(page)
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles(await card(page))
  await page.getByText('1 · scores.png',{exact:true}).click()
  await page.getByText('인식 영역·고급 매핑',{exact:true}).click()
  const corner=page.getByRole('button',{name:/^왼쪽 위 꼭짓점/})
  await corner.focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('Shift+ArrowDown')
  await expect(page.getByLabel('왼쪽 %',{exact:true})).toHaveValue('1')
  await expect(page.getByLabel('위 %',{exact:true})).toHaveValue('5')
  await page.getByRole('button',{name:'오른쪽 회전 · 0°',exact:true}).click()
  await corner.focus();await page.keyboard.press('ArrowRight')
  await expect(page.getByLabel('왼쪽 %',{exact:true})).toHaveValue('2')
  await expect(corner).toBeFocused()
  const layout=await page.evaluate(()=>{
    const read=()=>document.documentElement.scrollWidth,scrollWidth=read()
    const controls=[...document.querySelectorAll('select')].map(element=>({label:element.labels?.[0]?.textContent,selected:element.selectedOptions[0]?.textContent,scroll:element.scrollWidth,client:element.clientWidth,rect:element.getBoundingClientRect().toJSON()}))
    const probes=scrollWidth>innerWidth?[...document.querySelectorAll('select')].map(element=>{
      const css=element.style.cssText,option=element.selectedOptions[0],text=option?.textContent??''
      if(option)option.textContent='짧은 값'
      const shorterText=read();if(option)option.textContent=text
      element.style.appearance='none';const noAppearance=read();element.style.cssText=css
      element.style.overflow='hidden';const hiddenOverflow=read();element.style.cssText=css
      return {label:element.labels?.[0]?.textContent,shorterText,noAppearance,hiddenOverflow}
    }):[]
    return {width:innerWidth,scrollWidth,controls,probes,overflow:[...document.querySelectorAll('body *')].flatMap(element=>{const box=element.getBoundingClientRect();return box.right>innerWidth||box.left<0?[{tag:element.tagName,className:element.getAttribute('class'),left:box.left,right:box.right,width:box.width}]:[]})}
  })
  expect(layout.scrollWidth,JSON.stringify(layout)).toBeLessThanOrEqual(layout.width)
  await page.getByLabel('왼쪽 %',{exact:true}).fill('0');await page.getByLabel('위 %',{exact:true}).fill('0')
  for(const angle of [90,180,270])await page.getByRole('button',{name:`오른쪽 회전 · ${angle}°`,exact:true}).click()
  await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
  const input=page.getByLabel('1번 홀 · 선수 1 · 적용할 타수 (빈칸은 건너뜀)',{exact:true})
  await input.fill('7')
  await expect(page.locator('#photo-cell-0-0')).toContainText('선택 완료 · 7타 · 직접 입력')
  await expect(page.getByRole('button',{name:'1셀 확인 · 스코어카드에 적용',exact:true})).toBeEnabled()
})
