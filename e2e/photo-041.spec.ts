import {test,expect,type Page} from '@playwright/test'

async function start(page:Page,twoCards=false){
  await page.addInitScript(()=>{
    const state=window as typeof window&{scan:'ready'|'hold'|'error'|'changed'|'timeout'}
    state.scan='ready'
    const original=window.setTimeout
    window.setTimeout=((handler:TimerHandler,delay?:number,...args:unknown[])=>original(handler,state.scan==='timeout'&&delay===30000?35:delay,...args)) as typeof window.setTimeout
    class PhotoWorker{
      onmessage?:(event:{data:unknown})=>void
      postMessage({file}:{file:File}){
        if(state.scan==='hold'||state.scan==='timeout')return
        const par=file.name==='a.png'?5:4
        const cells=[{hole:0,seat:0,notation:'gross',raw:'5',par,value:5,confidence:.98,bbox:[0,0,1,1]},
          {hole:0,seat:1,notation:'gross',raw:'3',value:state.scan==='changed'?6:3,confidence:.95,bbox:[0,0,1,1]}]
        const data=state.scan==='error'?{error:'시험 판독 실패'}:{cells,preview:file,width:1,height:1,notes:[]}
        queueMicrotask(()=>this.onmessage?.({data}))
      }
      terminate(){}
    }
    Object.defineProperty(window,'Worker',{value:PhotoWorker,configurable:true})
  })
  await page.goto('/#/setup')
  await page.getByLabel('코스 이름').fill('사진 재판독')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await page.getByRole('button',{name:'사진에서 가져오기',exact:true}).click()
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC','base64')
  const files=[{name:'a.png',mimeType:'image/png',buffer:png}]
  if(twoCards)files.push({name:'b.png',mimeType:'image/png',buffer:Buffer.concat([png,Buffer.from([0])])})
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles(files)
  const read=page.getByRole('button',{name:'점수 후보 읽기',exact:true})
  await read.click()
  const first=page.locator('#photo-cell-0-0'),second=page.locator('#photo-cell-0-1')
  await expect(first).toBeVisible()
  return {first,second,read,manual:first.getByRole('spinbutton')}
}

test('manual values survive cancelled, failed, timed-out and successful rescans while changed OCR needs review',async({page})=>{
  const {first,second,read,manual}=await start(page)
  await manual.fill('7')
  await second.getByRole('button',{name:'3타 선택',exact:true}).click()
  const apply=page.getByRole('button',{name:'2셀 확인 · 스코어카드에 적용',exact:true})
  await expect(apply).toBeEnabled()
  for(const mode of ['hold','error','timeout','ready','changed']){
    await page.evaluate(value=>{(window as any).scan=value},mode)
    await read.click()
    if(mode==='hold'){
      await expect(manual).toBeDisabled()
      await expect(first.getByRole('button',{name:'5타 선택',exact:true})).toBeDisabled()
      await expect(apply).toBeDisabled()
      await page.getByRole('button',{name:'판독 취소',exact:true}).click()
      await expect(page.getByText(/판독을 취소했습니다/)).toBeVisible()
    }else if(mode==='error')await expect(page.getByText(/시험 판독 실패/)).toBeVisible()
    else if(mode==='timeout')await expect(page.getByText(/사진 한 장의 판독 시간이/)).toBeVisible()
    await expect(manual).toBeEnabled()
    await expect(manual).toHaveValue('7')
    if(mode!=='changed')await expect(apply).toBeEnabled()
  }
  await expect(second.getByRole('spinbutton')).toHaveValue('')
  await expect(second.getByRole('button',{name:'6타 선택',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'1셀 확인 · 스코어카드에 적용',exact:true}).click()
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('+3')
})

test('a selected source resolves a shared gross score and entering a gross manually keeps the round par',async({page})=>{
  const {first,manual}=await start(page,true)
  const apply=page.getByRole('button',{name:'1셀 확인 · 스코어카드에 적용',exact:true})
  const pick=first.getByRole('button',{name:'5타 선택',exact:true})
  const fixed=test.info().project.metadata.hasPhotoReviewFixes!==false
  const incomplete=fixed?page.getByRole('button',{name:'0셀 확인 · 스코어카드에 적용',exact:true}):apply
  await pick.click()
  await expect(incomplete).toBeDisabled()
  if(fixed){
    await expect(page.locator('.photo-progress')).toContainText('확인 0/2셀 · 미확인 2셀')
    await expect(first).toHaveAttribute('data-reviewed','false')
    await expect(first).toContainText('파 출처 선택 필요')
    await page.getByLabel('교정 필터',{exact:true}).selectOption('pending')
    await expect(first).toBeVisible()
  }
  await first.getByRole('button',{name:'b.png · 파 4 · 5타 사용',exact:true}).click()
  await expect(apply).toBeEnabled()
  if(fixed){
    await expect(first).toHaveCount(0)
    await page.getByLabel('교정 필터',{exact:true}).selectOption('all')
  }
  await pick.click()
  await first.getByRole('button',{name:'a.png · 파 5 · 5타 사용',exact:true}).click()
  await expect(incomplete).toBeDisabled()
  if(fixed){
    await expect(first).toContainText('파 변경 확인 필요')
    await expect(manual).not.toHaveAttribute('aria-invalid','true')
    const confirm=page.getByLabel(/홀의 파를 원본으로 변경/)
    await confirm.check()
    await expect(apply).toBeEnabled()
    await expect(first).toHaveAttribute('data-reviewed','true')
    await confirm.uncheck()
    await expect(incomplete).toBeDisabled()
  }
  await first.getByRole('button',{name:'현재 파 유지 · 총타 5타만 사용',exact:true}).click()
  await expect(apply).toBeEnabled()
  await manual.fill('4')
  await expect(page.getByLabel(/홀의 파를 원본으로 변경/)).toHaveCount(0)
  await apply.click()
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('E')
})

test('manual gross survives refreshing the same players after a concurrent score change',async({page,context})=>{
  const {first,manual,read}=await start(page)
  await manual.fill('7')
  const other=await context.newPage()
  try{
    await other.goto(page.url().replace('/photo/','/live/'))
    await other.getByRole('button',{name:'선수 1 한 타 늘리기',exact:true}).click()
    await expect(other.getByLabel('선수 1 타수',{exact:true})).toHaveValue('+1')
    await expect(other.locator('.score-row').first()).toContainText('저장됨')
    const review=page.getByRole('button',{name:'최신 기록 기준으로 다시 검토',exact:true})
    await page.bringToFront()
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
    await expect(review).toBeVisible()
    await review.click()
    await expect(page.getByText(/직접 입력한 타수 1개를 보관 중/)).toBeVisible()
    await read.click()
    await expect(manual).toHaveValue('7')
    await expect(first).toContainText('기존 기록 5')
  }finally{await other.close()}
})
