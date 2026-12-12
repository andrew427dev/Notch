import {test,expect} from '@playwright/test'

// Independent source digits are fixed before OCR; degraded variants measure
// incorrect/omitted candidates instead of blessing OCR output as its own truth.
test('measure local OCR on independently labelled synthetic card transformations',async({page},info)=>{
  test.setTimeout(180000)
  await page.addInitScript(()=>{
    const NativeWorker=window.Worker
    window.Worker=class extends NativeWorker{
      constructor(url:string|URL,options?:WorkerOptions){super(url,options);this.addEventListener('message',event=>{if(Array.isArray(event.data.cells))(window as any).measuredPhotoCells=event.data.cells})}
    }
  })
  await page.goto('/#/setup');await page.getByLabel('코스 이름').fill('독립 정답 OCR 측정')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await page.getByRole('button',{name:'사진에서 가져오기',exact:true}).click()
  const measurements=[]
  for(const variant of ['clean','scaled','compressed','blurred','low-contrast','rotated','skewed','edge-cut','mixed','relative']){
    const fixture=await page.evaluate(kind=>{
      const source=document.createElement('canvas');source.width=901;source.height=161
      const ctx=source.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,901,161);ctx.fillStyle='black';ctx.font='40px Arial'
      for(let j=0;j<=9;j++)ctx.fillRect(j*100,0,1,161)
      for(let i=0;i<=2;i++)ctx.fillRect(0,i*80,901,1)
      const truth=[]
      // Keep the first row out of the printed hole-header detection pattern.
      const mixed=['8','6','3','2','1','9','7','5','4','10','11','12','','5','4','10','8','']
      const relative=['E','+1','-1','+2','-2','0','','+3','-3','+1','E','+2','-1','0','E','-2','+1','']
      for(let seat=0;seat<2;seat++)for(let hole=0;hole<9;hole++){
        const index=seat*9+hole
        const token=kind==='mixed'?mixed[index]:kind==='relative'?relative[index]:String(4+seat)
        const value=!token?null:kind==='relative'?4+(token==='E'?0:Number(token)):Number(token)
        truth.push({seat,hole,value})
        if(token)ctx.fillText(token,hole*100+(token.length>1?24:37),seat*80+55)
      }
      const output=document.createElement('canvas'),scale=kind==='scaled'?.55:1
      output.width=kind==='rotated'?161:Math.round(901*scale);output.height=kind==='rotated'?901:kind==='edge-cut'?152:Math.round(161*scale)
      const out=output.getContext('2d')!;out.fillStyle='white';out.fillRect(0,0,output.width,output.height)
      if(kind==='blurred')out.filter='blur(1px)'
      if(kind==='low-contrast')out.globalAlpha=.2
      if(kind==='rotated'){out.translate(161,0);out.rotate(Math.PI/2)}
      if(kind==='skewed')out.transform(1,.035,0,1,0,0)
      out.drawImage(source,0,0,Math.round(901*scale),Math.round(161*scale))
      const mime=kind==='compressed'?'image/jpeg':'image/png'
      return {base64:output.toDataURL(mime,.25).split(',')[1],mime,truth}
    },variant)
    await page.evaluate(()=>{(window as any).measuredPhotoCells=null})
    await page.getByLabel('스코어카드 사진 여러 장').setInputFiles({name:variant+(variant==='compressed'?'.jpg':'.png'),mimeType:fixture.mime,buffer:Buffer.from(fixture.base64,'base64')})
    if(variant==='rotated'){
      await page.getByText('1 · rotated.png',{exact:true}).click()
      await page.getByText('인식 영역·고급 매핑',{exact:true}).click()
      for(const angle of [0,90,180])await page.getByRole('button',{name:`오른쪽 회전 · ${angle}°`,exact:true}).click()
    }
    if(variant==='relative'){
      await page.getByText('1 · relative.png',{exact:true}).click()
      await page.getByLabel('원본 점수 표기',{exact:true}).selectOption('relative')
    }
    const start=Date.now()
    await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
    await expect.poll(()=>page.evaluate(()=>(window as any).measuredPhotoCells!==null)).toBe(true)
    const cells=await page.evaluate(()=>(window as any).measuredPhotoCells as {hole:number,seat:number,value:number|null,confidence:number}[])
    const metrics={variant,expected:fixture.truth.length,candidates:cells.length,correct:0,wrong:0,missing:0,highConfidenceWrong:0,elapsedMs:Date.now()-start}
    for(const truth of fixture.truth){
      const observed=cells.find(cell=>cell.hole===truth.hole&&cell.seat===truth.seat)
      if(!observed||(observed.value===null&&truth.value!==null))metrics.missing++
      else if(observed.value===truth.value)metrics.correct++
      else{metrics.wrong++;if(observed.confidence>=.82)metrics.highConfidenceWrong++}
    }
    expect(metrics.correct+metrics.wrong+metrics.missing).toBe(18)
    const label=JSON.stringify(metrics)
    expect(metrics.highConfidenceWrong,label).toBe(0)
    if(variant==='skewed'||variant==='edge-cut'){
      const warning=page.getByRole('region',{name:'사진 판독 주의'})
      await expect(warning).toBeVisible()
      await expect(warning.getByRole('button',{name:'다시 찍은 사진 추가'})).toBeEnabled()
      await warning.getByRole('button',{name:'영역 다시 잡기'}).click()
      await expect(page.getByLabel('위 %',{exact:true})).toBeVisible()
      await warning.getByRole('button',{name:'총타 직접 입력'}).click()
      await expect(page.locator('section.card input:focus')).toHaveCount(1)
      if(variant==='edge-cut')expect(metrics.correct,label).toBeGreaterThanOrEqual(12)
    }else if(variant==='mixed'||variant==='relative'){
      expect(metrics.correct,label).toBeGreaterThanOrEqual(13)
      for(const blank of fixture.truth.filter(t=>t.value===null)){
        expect(cells.find(c=>c.hole===blank.hole&&c.seat===blank.seat)?.value,label).toBeNull()
      }
    }else expect(metrics.correct,label).toBe(18)
    measurements.push(metrics)
    await expect(page.getByRole('button',{name:'0셀 확인 · 스코어카드에 적용',exact:true})).toBeDisabled()
    await page.getByRole('button',{name:'선택한 사진 제거',exact:true}).click()
  }
  await info.attach('ocr-quality.json',{body:JSON.stringify({browser:info.project.name,scope:'synthetic 2-player ruled card only; real card variants unavailable',measurements},null,2),contentType:'application/json'})
})
