import {test,expect} from '@playwright/test'

// Independent source digits are fixed before OCR; degraded variants measure
// incorrect/omitted candidates instead of blessing OCR output as its own truth.
test('measure local OCR on independently labelled synthetic card transformations',async({page},info)=>{
  test.setTimeout(180000)
  await page.addInitScript(()=>{
    const NativeWorker=window.Worker
    window.Worker=class extends NativeWorker{
      constructor(url:string|URL,options?:WorkerOptions){super(url,options);this.addEventListener('message',event=>{
        if(Array.isArray(event.data.cells)){
          (window as any).measuredPhotoCells=event.data.cells
          ;(window as any).measuredPhotoQuality=event.data.quality
        }
      })}
    }
  })
  await page.goto('/#/setup');await page.getByLabel('코스 이름').fill('독립 정답 OCR 측정')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await page.getByRole('button',{name:'사진에서 가져오기',exact:true}).click()
  const measurements=[]
  for(const variant of ['clean','scaled','compressed','blurred','low-contrast','rotated','skewed','reverse-skew','edge-cut','mixed','relative','mismatch']){
    const fixture=await page.evaluate(kind=>{
      const source=document.createElement('canvas');source.width=kind==='mismatch'?1001:901;source.height=161
      const ctx=source.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,source.width,161);ctx.fillStyle='black';ctx.font='40px Arial'
      for(let x=0;x<source.width;x+=100)ctx.fillRect(x,0,1,161)
      for(let i=0;i<=2;i++)ctx.fillRect(0,i*80,source.width,1)
      if(kind==='mismatch')for(let row=0;row<2;row++)ctx.fillText('9',937,55+row*80)
      const truth=[]
      // Header-like scores are checked independently below.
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
      output.width=kind==='rotated'?161:Math.round(source.width*scale);output.height=kind==='rotated'?901:kind==='edge-cut'?152:Math.round(161*scale)
      const out=output.getContext('2d')!;out.fillStyle='white';out.fillRect(0,0,output.width,output.height)
      if(kind==='blurred')out.filter='blur(1px)'
      if(kind==='low-contrast')out.globalAlpha=.2
      if(kind==='rotated'){out.translate(161,0);out.rotate(Math.PI/2)}
      if(kind==='skewed')out.transform(1,.035,0,1,0,0)
      if(kind==='reverse-skew')out.transform(1,-.02,0,1,0,0)
      out.drawImage(source,0,0,Math.round(source.width*scale),Math.round(161*scale))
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
    if(variant==='mismatch'){
      await page.getByText('1 · mismatch.png',{exact:true}).click()
      await page.getByText('인식 영역·고급 매핑',{exact:true}).click()
      await page.getByLabel('표 열 수',{exact:true}).fill('10')
      await page.getByLabel('마지막 열은 합계 · 타수와 대조').check()
    }
    const start=Date.now()
    await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
    await expect.poll(()=>page.evaluate(()=>(window as any).measuredPhotoCells!==null)).toBe(true)
    const cells=await page.evaluate(()=>(window as any).measuredPhotoCells as {hole:number,seat:number,value:number|null,confidence:number,bbox:number[]}[])
    const quality=await page.evaluate(()=>(window as any).measuredPhotoQuality)
    const metrics={variant,expected:fixture.truth.length,candidates:cells.length,correct:0,wrong:0,missing:0,highConfidenceWrong:0,quality,elapsedMs:Date.now()-start}
    for(const truth of fixture.truth){
      const observed=cells.find(cell=>cell.hole===truth.hole&&cell.seat===truth.seat)
      if(!observed||(observed.value===null&&truth.value!==null))metrics.missing++
      else if(observed.value===truth.value)metrics.correct++
      else{metrics.wrong++;if(observed.confidence>=.82)metrics.highConfidenceWrong++}
    }
    expect(metrics.correct+metrics.wrong+metrics.missing).toBe(18)
    const label=JSON.stringify(metrics)
    expect(metrics.highConfidenceWrong,label).toBe(0)
    expect(cells,label).toHaveLength(18)
    if(variant==='skewed'||variant==='reverse-skew'||variant==='edge-cut'){
      const warning=page.getByRole('region',{name:'사진 판독 주의'})
      await expect(warning).toBeVisible()
      if(variant!=='edge-cut'){
        expect(quality,label).toMatchObject({skewed:true,corrected:true,partial:true})
        await expect(warning).toContainText('가로선 기울기를 보정했습니다')
        expect(metrics.wrong,label).toBe(0)
        // In the original +.035 fixture, the last two digits touch the
        // bottom edge. A cut glyph must remain available for manual entry.
        expect(metrics.correct,label).toBeGreaterThanOrEqual(variant==='skewed'?16:18)
        if(variant==='skewed')expect(cells.at(-1)?.value,label).toBeNull()
        for(const {bbox:[x,y,w,h],hole,seat} of cells){
          const centerX=hole*100+50,centerY=seat*80+40+centerX*(variant==='skewed'?.035:-.02)
          expect(x>=0&&y>=0&&x+w<=901&&y+h<=161&&x<centerX&&x+w>centerX&&y<centerY&&y+h>centerY,label).toBe(true)
        }
      }
      await expect(warning.getByRole('button',{name:'다시 찍은 사진 추가'})).toBeEnabled()
      await warning.getByRole('button',{name:'영역 다시 잡기'}).click()
      await expect(page.getByLabel('위 %',{exact:true})).toBeVisible()
      await warning.getByRole('button',{name:'총타 직접 입력'}).click()
      await expect(page.locator('section.card input:focus')).toHaveCount(1)
      if(variant==='edge-cut')expect(metrics.correct,label).toBeGreaterThanOrEqual(12)
    }else if(variant==='mismatch'){
      expect(metrics.correct,label).toBe(18)
      expect(quality.uncheckedTotals,label).toBe(2)
      await expect(page.getByRole('region',{name:'사진 판독 주의'})).toContainText('합계와 대조하지 못한 구간이 2개')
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

  // Exact same player rows, with and without a header. A crop that removes
  // a player from the printed version must never move scores to another seat.
  const front=[1,2,3,4,5,6,7,8,9],first=[1,2,3,4,4,4,4,4,4],second=Array(9).fill(5)
  const par=[4,4,3,5,4,3,4,5,4],last=Array(9).fill(6)
  for(const rows of [[first,second],[front,first,second],[front,second],
    [['',...front.slice(1)],second],[[1,'',...front.slice(2)],second],[front,par,second],[front,par,second,last]]){
    const png=await page.evaluate(lines=>{
      ;(window as any).measuredPhotoCells=null
      const canvas=document.createElement('canvas')
      canvas.width=901;canvas.height=80*lines.length+1
      const ctx=canvas.getContext('2d')!
      ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.fillStyle='black';ctx.font='40px Arial'
      for(let x=0;x<canvas.width;x+=100)ctx.fillRect(x,0,1,canvas.height)
      for(let y=0;y<canvas.height;y+=80)ctx.fillRect(0,y,canvas.width,1)
      lines.forEach((line,y)=>line.forEach((n,x)=>ctx.fillText(String(n),x*100+37,y*80+55)))
      return canvas.toDataURL().split(',')[1]
    },rows)
    await page.getByLabel('스코어카드 사진 여러 장').setInputFiles({name:'rows.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
    await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
    await expect.poll(()=>page.evaluate(()=>(window as any).measuredPhotoCells!==null)).toBe(true)
    const cells=await page.evaluate(()=>(window as any).measuredPhotoCells as {seat:number,hole:number,value:number|null}[])
    if(rows.includes(par)&&rows.length===3){
      // A PAR row followed by just one player looks like two score rows.
      // Block application until the user checks the row order against the card.
      const confirm=page.getByRole('checkbox',{name:/선수 행 순서를 확인했습니다/})
      await expect(confirm).not.toBeChecked()
      await page.getByRole('button',{name:'4타 선택',exact:true}).click()
      await expect(page.getByRole('button',{name:/스코어카드에 적용/})).toBeDisabled()
      await page.getByRole('button',{name:'선수 행 확인으로 이동',exact:true}).click()
      await expect(confirm).toBeFocused()
      await confirm.check()
      await expect(page.getByRole('button',{name:'1셀 확인 · 스코어카드에 적용',exact:true})).toBeEnabled()
      await confirm.uncheck()
    }else if(rows.includes(first)){
      expect(cells.map(c=>[c.seat,c.hole,c.value])).toEqual([first,second].flatMap((line,seat)=>line.map((n,hole)=>[seat,hole,n])))
    }else{
      expect(cells).toHaveLength(0)
      await expect(page.getByText(/홀 번호와 선수 행을 구분할 수 없어/)).toBeVisible()
      if(rows.length===4){
        await page.getByRole('button',{name:'영역 다시 잡기'}).click()
        await page.getByLabel('첫 선수 행 (1부터)',{exact:true}).fill('2')
        await page.evaluate(()=>{(window as any).measuredPhotoCells=null})
        await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
        await expect.poll(()=>page.evaluate(()=>(window as any).measuredPhotoCells?.map((c:any)=>[c.seat,c.hole,c.value])))
          .toEqual([second,last].flatMap((line,seat)=>line.map((n,hole)=>[seat,hole,n])))
      }
    }
    await expect(page.getByRole('button',{name:'0셀 확인 · 스코어카드에 적용',exact:true})).toBeDisabled()
    await page.getByRole('button',{name:'선택한 사진 제거',exact:true}).click()
  }
})
