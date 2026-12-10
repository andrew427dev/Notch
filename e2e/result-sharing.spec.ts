import {test,expect} from '@playwright/test'
import {defaults,ENGINE} from '../src/engine'

function fixture(count=4,holes=9){
  const round={id:'qa-share',engine:ENGINE,title:'공유 검토 코스',date:'2026-12-10',environment:'screen',revision:0,events:[],
    players:Array.from({length:count},(_,seat)=>({id:'share-player-'+seat,name:'공유 선수 '+(seat+1),handicap:0})),
    holes:Array.from({length:holes},(_,index)=>({par:4,si:index+1})),scores:Array.from({length:holes},(_,index)=>Array.from({length:count},(_,seat)=>index===0?4+seat:null)),rules:defaults()}
  return round
}

async function importRound(page:import('@playwright/test').Page,round:ReturnType<typeof fixture>){
  await page.goto('/#/backup')
  await page.locator('input[type=file]').setInputFiles({name:'qa-result-sharing.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'golf-ledger',schemaVersion:1,data:{version:1,revision:0,presets:[],rounds:[round]}}))})
  await page.getByRole('button',{name:'병합 확인',exact:true}).click()
  await expect(page.locator('.restore-preview')).toHaveCount(0)
  await page.goto('/#/result/'+round.id)
}

test('selected player ledger states receiving and paying with labeled operands',async({page})=>{
  await importRound(page,fixture())
  const ledger=page.getByRole('region',{name:'선택한 선수의 상대별 장부'})
  await page.getByLabel('장부를 볼 선수').selectOption('share-player-3')
  await expect(ledger.getByRole('heading')).toHaveText('공유 선수 4')
  await expect(ledger.locator(':scope > strong')).toHaveText('-6 P')
  const pair=ledger.locator('details').filter({hasText:'공유 선수 1 상대'})
  await pair.locator('summary').click()
  await expect(pair).toContainText('상대에게 줄 포인트')
  await expect(pair).toContainText('타차 3 × 기준 1 P × 배수 1 = -3 P')
})

test('sharing is previewed, anonymized, copied locally and saved as a PNG',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async(text:string)=>{(window as unknown as {copiedResult:string}).copiedResult=text}}})
  })
  await importRound(page,fixture())
  const share=page.locator('details.result-share')
  await share.locator('summary').click()
  const preview=page.getByRole('textbox',{name:'공유할 결과 미리보기'})
  await expect(preview).toHaveValue(/잠정 결과/)
  await expect(preview).toHaveValue(/정산 반영 1\/9홀/)
  await page.getByLabel('참가자 이름 포함').uncheck()
  await expect(preview).toHaveValue(/참가자 4 → 참가자 1: 3 P/)
  await expect(preview).not.toHaveValue(/공유 선수/)
  await share.getByRole('button',{name:'텍스트 복사',exact:true}).click()
  await expect(share.getByRole('status')).toHaveText('결과 텍스트를 복사했습니다.')
  expect(await page.evaluate(()=>(window as unknown as {copiedResult:string}).copiedResult)).toBe(await preview.inputValue())
  await share.getByRole('button',{name:'이미지 미리보기',exact:true}).click()
  const image=share.getByRole('img')
  await expect(image).toBeVisible({timeout:15000})
  expect(await image.evaluate(node=>(node as HTMLImageElement).naturalWidth)).toBe(1000)
  const [download]=await Promise.all([page.waitForEvent('download'),share.getByRole('button',{name:'PNG 이미지 저장',exact:true}).click()])
  expect(download.suggestedFilename()).toMatch(/Notch-2026-12-10-.*-잠정\.png$/)
  expect(await download.failure()).toBeNull()
  await expect(share.getByRole('status')).toContainText('이미지 저장을 요청했습니다')
})

test('eight long-name players render a complete share image at 320px without document overflow',async({page})=>{
  await page.setViewportSize({width:320,height:840})
  const round=fixture(8,18)
  round.players.forEach((player,seat)=>{player.name='아주 긴 한국어 이름 선수 '+(seat+1)+' 함께하는 골프 모임'})
  await importRound(page,round)
  await page.locator('details.result-share > summary').click()
  await page.getByRole('button',{name:'이미지 미리보기',exact:true}).click()
  const image=page.locator('.share-image img')
  await expect(image).toBeVisible({timeout:15000})
  expect(await image.evaluate(node=>(node as HTMLImageElement).naturalHeight)).toBeGreaterThan(1500)
  const overflow=await page.evaluate(()=>{
    const result={width:innerWidth,documentWidth:document.documentElement.scrollWidth,
      elements:[...document.querySelectorAll('main *')].filter(element=>{const box=element.getBoundingClientRect();return box.width>0&&(box.right>innerWidth+1||box.left< -1)}).map(element=>({tag:element.tagName,class:element.className,width:element.getBoundingClientRect().width,text:element.textContent?.slice(0,60)})),
      internal:[...document.querySelectorAll('select,summary,textarea')].map(element=>({tag:element.tagName,text:element instanceof HTMLSelectElement?element.selectedOptions[0]?.text:element.textContent?.slice(0,45),client:element.clientWidth,scroll:element.scrollWidth})),probes:{} as Record<string,number>}
    if(result.documentWidth>innerWidth){
      // Diagnose anonymous WebKit overflow; restore every probe and retain the
      // original assertion below. These styles cannot turn a failure into a pass.
      for(const [name,css] of Object.entries({select:'select{display:none!important}',native:'select{appearance:none!important}',marker:'summary::marker{content:""!important}summary::-webkit-details-marker{display:none!important}',details:'details[open]{display:block!important}',preview:'.result-share{display:none!important}',ledger:'.result-settlement{display:none!important}',menu:'.route-menu{display:none!important}'})){
        const style=document.createElement('style');style.textContent=css;document.head.append(style);result.probes[name]=document.documentElement.scrollWidth;style.remove()
      }
    }
    return result
  })
  expect(overflow.documentWidth,JSON.stringify(overflow)).toBeLessThanOrEqual(overflow.width)
  for(const player of round.players)await expect(page.getByRole('textbox',{name:'공유할 결과 미리보기'})).toHaveValue(new RegExp(player.name))
})

test('clipboard failure selects the preview and native-share denial keeps manual alternatives available',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new DOMException('denied','NotAllowedError')}}})
    Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{throw new DOMException('denied','NotAllowedError')}})
  })
  await importRound(page,fixture(2))
  await page.locator('details.result-share > summary').click()
  await page.getByRole('button',{name:'텍스트 복사',exact:true}).click()
  const preview=page.getByRole('textbox',{name:'공유할 결과 미리보기'})
  await expect(preview).toBeFocused()
  expect(await preview.evaluate(node=>{const field=node as HTMLTextAreaElement;return field.selectionEnd-field.selectionStart})).toBe((await preview.inputValue()).length)
  await page.getByRole('button',{name:'텍스트 기기 공유',exact:true}).click()
  await expect(page.locator('.result-share [role=alert]')).toContainText('텍스트 복사 또는 이미지 저장')
  await expect(page.getByRole('button',{name:'이미지 미리보기',exact:true})).toBeEnabled()
})

test('a late provisional image is discarded after the round is finalized',async({page})=>{
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob=function(callback,type,quality){
      const canvas=this
      ;(window as unknown as {finishResultImage:()=>Promise<void>}).finishResultImage=()=>new Promise(resolve=>original.call(canvas,blob=>{callback(blob);resolve()},type,quality))
    }
  })
  const round=fixture(2);round.scores=round.scores.map(()=>[4,5])
  await importRound(page,round)
  await page.locator('details.result-share > summary').click()
  await page.getByRole('button',{name:'이미지 미리보기',exact:true}).click()
  await expect.poll(()=>page.evaluate(()=>typeof (window as unknown as {finishResultImage?:()=>void}).finishResultImage)).toBe('function')
  await page.getByRole('button',{name:'결과 확정',exact:true}).click()
  await expect(page.getByRole('textbox',{name:'공유할 결과 미리보기'})).toHaveValue(/확정 결과/)
  await page.evaluate(()=>(window as unknown as {finishResultImage:()=>Promise<void>}).finishResultImage())
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve())))
  await expect(page.locator('.share-image')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'이미지 미리보기',exact:true})).toBeEnabled()
})
