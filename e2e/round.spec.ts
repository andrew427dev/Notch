import {test as base,expect,type Page} from '@playwright/test'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import type {AddressInfo} from 'node:net'
// A disconnected origin tests a real browser cache path in both engines.
const test=base.extend<{origin:{url:string,available:boolean,legacy:boolean}}>({
  origin:async({},use)=>{
    const state={url:'',available:true,legacy:false}
    const server=createServer(async(req,res)=>{
      if(!state.available){req.socket.destroy();return}
      const path=new URL(req.url!,'http://localhost').pathname;
      // Match the canonical index redirect used by Cloudflare Pages.
      if(path==='/index.html'){res.writeHead(308,{Location:'/'}).end();return}
      if(!/^\/(?:assets\/[a-zA-Z0-9_.-]+|(?:index\.html|sw\.js|manifest\.webmanifest|notch\.svg|icon-[0-9]+\.png)?)$/.test(path)){res.writeHead(404).end();return}
      try{const file=path==='/'?'/index.html':path;
        const mime:Record<string,string>={js:'application/javascript',css:'text/css',png:'image/png',svg:'image/svg+xml',html:'text/html',webmanifest:'application/manifest+json'}
        let bytes=await readFile('dist'+file)
        if(state.legacy && file==='/index.html')bytes=Buffer.from(bytes.toString().replace('<head>','<head><meta name="build-generation" content="legacy">'))
        if(state.legacy && file==='/sw.js')bytes=Buffer.from(`
          self.addEventListener('install',e=>e.waitUntil(caches.open('golf-ledger-legacy').then(c=>c.add('/'))))
          self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
          self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith(caches.open('golf-ledger-legacy').then(c=>c.match('/')))})
        `)
        res.writeHead(200,{'Content-Type':mime[file.split('.').at(-1)!],'Cache-Control':'no-store'}).end(bytes)
      }catch{res.writeHead(404).end()}
    })
    await new Promise<void>(ok=>server.listen(0,'127.0.0.1',ok))
    state.url='http://127.0.0.1:'+(server.address() as AddressInfo).port
    try{await use(state)}finally{server.closeAllConnections();await new Promise<void>(ok=>server.close(()=>ok()))}
  }
})
async function navigate(page:Page,name:string){
  const direct=page.getByRole('button',{name,exact:true})
  if(!await direct.count()){
    await page.locator('.route-menu summary').click()
    await page.locator('.route-menu').getByRole('button',{name,exact:true}).click()
  }else await direct.click()
}
async function create(page:Page){
  await page.goto('/');await page.getByRole('button',{name:'새 라운드',exact:true}).click()
  await page.getByLabel('코스 이름').fill('검증 코스');await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(page.getByRole('heading',{name:'실시간 스코어카드'})).toBeVisible()
  await page.getByLabel('점수 표기',{exact:true}).selectOption('gross')
}
test('stepper uses pending typed score and undo restores the immediate prior value',async({page})=>{
  await create(page)
  const input=page.getByLabel('선수 1 타수',{exact:true})
  const plus=page.getByRole('button',{name:'선수 1 한 타 늘리기',exact:true})
  const minus=page.getByRole('button',{name:'선수 1 한 타 줄이기',exact:true})
  // Do not blur explicitly: the pointer click must first commit the typed value.
  await input.fill('6');await plus.click();await expect(input).toHaveValue('7')
  await page.getByRole('button',{name:'직전 입력 복구',exact:true}).click();await expect(input).toHaveValue('6')
  await input.fill('9');await minus.click();await expect(input).toHaveValue('8')
  await page.getByLabel('점수 표기',{exact:true}).selectOption('relative')
  await input.fill('+2');await plus.click();await expect(input).toHaveValue('+3')
  await page.getByLabel('점수 표기',{exact:true}).selectOption('net')
  await input.fill('5');await minus.click();await expect(input).toHaveValue('4')
  await page.reload();await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('E')
})
async function printCard(page:Page,first:number){
  const png=await page.evaluate(n=>{const c=document.createElement('canvas');c.width=901;c.height=161;const x=c.getContext('2d')!;x.fillStyle='white';x.fillRect(0,0,c.width,c.height);x.fillStyle='black';x.font='40px Arial'
    for(let j=0;j<=9;j++)x.fillRect(j*100,0,1,161)
    for(let i=0;i<=2;i++)x.fillRect(0,i*80,901,1)
    for(let r=0;r<2;r++)for(let h=0;h<9;h++)x.fillText(String(r===0&&h===0?n:4+r),h*100+37,r*80+55)
    return c.toDataURL('image/png').split(',')[1]},first)
  return {name:'card-'+first+'.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')}
}
test('entering the rule builder keeps a field focused before the next paint',async({page})=>{
  await page.goto('/#/presets')
  const createPreset=page.getByRole('button',{name:'프리셋 만들기'})
  await expect(createPreset).toBeVisible()
  await page.evaluate(()=>{
    const observer=new MutationObserver(()=>{
      const label=Array.from(document.querySelectorAll('label')).find(node=>node.textContent==='타당 기준 P')
      if(!(label?.control instanceof HTMLInputElement))return
      observer.disconnect()
      label.control.focus()
    })
    observer.observe(document.getElementById('root')!,{childList:true,subtree:true})
  })
  await createPreset.click()
  const unit=page.getByLabel('타당 기준 P',{exact:true})
  await expect(unit).toBeVisible()
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  await expect(unit).toBeFocused()
})

test('preset reuse, snapshot, offline reload, frozen report and backup restore',async({page,browser,origin})=>{
  await page.goto(origin.url);await page.getByRole('button',{name:'나만의 프리셋',exact:true}).click()
  await page.getByRole('button',{name:'프리셋 만들기'}).click()
  await expect(page.getByRole('heading',{name:'모임 룰 편집',level:1})).toBeFocused()
  const unit=page.getByLabel('타당 기준 P',{exact:true})
  await expect(unit).toHaveValue('1')
  await unit.fill('')
  await unit.pressSequentially('10')
  await expect(unit).toHaveValue('10')
  await page.locator('.rule-preview').getByText('룰 설명과 계산 예시',{exact:true}).click()
  await expect(page.getByText('스트로크 10 P',{exact:true})).toBeVisible()
  await page.getByLabel('프리셋 이름').fill('주말 10P')
  await page.getByRole('button',{name:'프리셋 저장'}).click()
  const saved=page.getByRole('region',{name:'주말 10P',exact:true})
  await saved.getByText('룰 설명과 계산 예시',{exact:true}).click()
  await expect(saved.locator('details[open]').getByText('스트로크 10 P',{exact:true})).toBeVisible()
  await saved.getByRole('button',{name:'이 룰로 시작'}).click()
  await page.getByLabel('코스 이름').fill('한빛');await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(page.getByRole('heading',{name:'실시간 스코어카드'})).toBeVisible();await expect(page).toHaveURL(/#\/live\//)
  await page.evaluate(()=>navigator.serviceWorker.controller?Promise.resolve():new Promise<void>(ok=>navigator.serviceWorker.addEventListener('controllerchange',()=>ok(),{once:true})))
  await page.reload();await expect(page.getByRole('heading',{name:'실시간 스코어카드'})).toBeVisible()
  origin.available=false;await page.reload();await expect(page.getByRole('heading',{name:'실시간 스코어카드'})).toBeVisible()
  await page.getByLabel('점수 표기',{exact:true}).selectOption('gross')
  for(let h=1;h<=9;h++){
    for(const [i,v] of [[1,'4'],[2,'5']] as const){const input=page.getByLabel('선수 '+i+' 타수',{exact:true});await input.fill(v);await input.press('Enter');await expect(input).toHaveValue(v)}
    if(h<9)await page.getByRole('button',{name:/^(?:다음 홀|파로 채우고 다음 홀)$/,exact:true}).click()
  }
  await page.getByRole('button',{name:/^(?:현재 홀 저장·결과 보기|파로 채우고 결과 보기|결과 보기)$/,exact:true}).click();await expect(page.getByRole('region',{name:'선택한 선수의 상대별 장부'}).locator(':scope > strong')).toHaveText('+90 P')
  await page.getByRole('button',{name:'결과 확정'}).click();await expect(page.getByRole('button',{name:'정정 사본 만들기'})).toBeVisible()
  const finalUrl=page.url()
  await navigate(page,'사진 교정')
  await expect(page).toHaveURL(finalUrl.replace('/result/','/photo/'))
  await expect(page.getByRole('heading',{name:'확정된 라운드'})).toBeVisible()
  await page.getByRole('button',{name:'정정 사본에서 사진 교정'}).click()
  await expect(page.getByLabel('스코어카드 사진 여러 장')).toBeVisible()
  expect(page.url()).not.toBe(finalUrl.replace('/result/','/photo/'))
  await navigate(page,'라운드 기록');await page.getByRole('button',{name:'백업 및 복원'}).click()
  const download=page.waitForEvent('download');await page.getByRole('button',{name:'백업 내려받기'}).click();const path=await (await download).path()
  origin.available=true
  const fresh=await browser.newContext({baseURL:origin.url});try{const p=await fresh.newPage();await p.goto('/#/backup');await p.locator('input[type=file]').setInputFiles(path!);await p.getByRole('button',{name:'병합 확인'}).click();await expect(p.getByText('복원을 완료했습니다. 복원 전 보관본으로 되돌릴 수 있습니다.',{exact:true})).toBeVisible();await p.goto('/#/history');await p.getByRole('button',{name:'최신 확정본 보기',exact:true}).click();await expect(p.getByRole('region',{name:'선택한 선수의 상대별 장부'}).locator(':scope > strong')).toHaveText('+90 P')}finally{await fresh.close()}
})
test('multiple local OCR images require review before atomic score import',async({page})=>{
  await create(page);await page.getByRole('button',{name:'사진에서 가져오기'}).click()
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles([await printCard(page,4),await printCard(page,5)])
  await page.getByRole('button',{name:'점수 후보 읽기'}).click()
  const target=page.locator('section.card').filter({has:page.getByRole('heading',{name:/^1번 홀 · 선수 1 · 충돌/})})
  await expect(target).toBeVisible();await expect(page.getByRole('button',{name:'0셀 확인 · 스코어카드에 적용'})).toBeDisabled()
  await target.getByRole('button',{name:'5타 선택'}).click();await page.getByRole('button',{name:'1셀 확인 · 스코어카드에 적용'}).click()
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('5');await expect(page.getByLabel('선수 2 타수',{exact:true})).toHaveValue('4')
})
test('320 pixel viewport and unloaded score are distinct',async({page})=>{
  await page.setViewportSize({width:320,height:650});await create(page)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('4')
  await page.getByRole('button',{name:/^(?:현재 홀 저장·결과 보기|파로 채우고 결과 보기|결과 보기)$/,exact:true}).click();await expect(page.getByRole('button',{name:'결과 확정'})).toBeDisabled()
})
test('auto-map second-nine headers and warn when the photographed total differs',async({page})=>{
  await page.goto('/');await page.getByRole('button',{name:'새 라운드',exact:true}).click()
  await page.getByLabel('코스 이름').fill('후반');await page.getByLabel('홀 수',{exact:true}).selectOption('18');await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await page.getByRole('button',{name:'사진에서 가져오기'}).click()
  const bytes=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1001;c.height=241;const ctx=c.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='black';ctx.font='40px Arial'
    for(let j=0;j<=10;j++)ctx.fillRect(j*100,0,1,241);for(let i=0;i<=3;i++)ctx.fillRect(0,i*80,1001,1)
    for(let i=0;i<3;i++)for(let j=0;j<10;j++)ctx.fillText(String(j===9?[0,35,45][i]:i===0?j+10:i===1?4:5),j*100+25,i*80+55)
    return c.toDataURL().split(',')[1]})
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles({buffer:Buffer.from(bytes,'base64'),mimeType:'image/png',name:'back-nine.png'})
  await page.getByText('1 · back-nine.png',{exact:true}).click();await page.getByText('인식 영역·고급 매핑',{exact:true}).click();await page.getByLabel('마지막 열은 합계 · 타수와 대조').check()
  await page.getByRole('button',{name:'점수 후보 읽기'}).click();await expect(page.getByText(/셀 합 36 \/ 사진 35/)).toBeVisible()
  await expect(page.getByRole('heading',{name:'10번 홀 · 선수 1',exact:true})).toBeVisible()
})

test('changing or deleting a preset preserves the active round and exported rule',async({page})=>{
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()
  await page.goto('/');await click('나만의 프리셋');await click('프리셋 만들기')
  const presetName=page.getByLabel('프리셋 이름',{exact:true})
  await presetName.fill('모임')
  await expect(presetName).toHaveValue('모임')
  await expect(page.getByRole('heading',{name:'모임',exact:true})).toBeVisible()
  await page.getByLabel('타당 기준 P').fill('3')
  await page.locator('.rule-preview').getByText('룰 설명과 계산 예시',{exact:true}).click()
  await expect(page.getByText('스트로크 3 P',{exact:true})).toBeVisible()
  await click('프리셋 저장')
  const savedPreset=page.getByRole('region',{name:'모임',exact:true})
  await savedPreset.locator('.preset-tools summary').click()
  const file=page.waitForEvent('download');await click('공유 파일');const exported=await (await file).path()
  await click('이 룰로 시작');await page.getByLabel('코스 이름').fill('보호된 라운드');await click('라운드 시작')
  await expect(page.getByRole('heading',{name:'실시간 스코어카드'})).toBeVisible()
  await navigate(page,'프리셋');await page.locator('.preset-tools summary').first().click();await click('수정');await page.getByLabel('타당 기준 P').fill('20');await click('프리셋 저장')
  await page.locator('.preset-tools summary').first().click();await click('복제');await expect(page.getByRole('heading',{name:'모임 복사',exact:true})).toBeVisible()
  const original=page.locator('section.card').filter({has:page.getByRole('heading',{name:'모임',exact:true})})
  await original.getByRole('button',{name:'삭제',exact:true}).click();await original.getByRole('button',{name:'삭제 확인'}).click()
  await expect(original).toHaveCount(0)
  await page.locator('input[type=file]').setInputFiles(exported!);await expect(page.getByLabel('타당 기준 P')).toHaveValue('3')
  await page.getByLabel('프리셋 이름').fill('복원한 룰');await click('프리셋 저장')
  await navigate(page,'스코어카드')
  await page.getByLabel('점수 표기',{exact:true}).selectOption('gross')
  for(const [i,v] of [[1,'4'],[2,'5']] as const){const field=page.getByLabel('선수 '+i+' 타수',{exact:true});await field.fill(v);await field.press('Enter');await expect(field).toHaveValue(v)}
  await click('현재 홀 저장·결과 보기');await expect(page.getByRole('region',{name:'선택한 선수의 상대별 장부'}).locator(':scope > strong')).toHaveText('+3 P')
})
test('a damaged backup is rejected without losing existing scores',async({page})=>{
  await create(page);await page.getByRole('button',{name:'선수 1 한 타 늘리기'}).click()
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('5')
  await navigate(page,'라운드 기록');await page.getByRole('button',{name:'백업 및 복원'}).click()
  const download=page.waitForEvent('download');await page.getByRole('button',{name:'백업 내려받기'}).click();const validPath=await (await download).path()
  await page.locator('input[type=file]').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"format":"golf-ledger","schemaVersion":9}')})
  await expect(page.getByRole('alert')).toContainText('지원하지 않는')
  await expect(page.getByRole('button',{name:'병합 확인'})).toHaveCount(0)
  await page.locator('input[type=file]').setInputFiles(validPath!)
  await expect(page.getByRole('group',{name:'복원 미리보기'})).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'병합 확인'})).toBeDisabled()
  await expect(page.getByText('이미 같은 기록입니다. 이전 복구 지점이 유지됩니다.',{exact:true})).toBeVisible()
  await navigate(page,'스코어카드');await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('5')
})
test('two tabs keep the stored score and let the player discard or explicitly retry a conflicting draft',async({page,context})=>{
  await create(page)
  const url=page.url(), second=await context.newPage()
  const input=(p:Page)=>p.getByLabel('선수 1 타수',{exact:true})
  const row=page.locator('.score-row').first()
  await second.goto(url)
  await expect(input(second)).toHaveValue('E')
  await second.getByLabel('점수 표기',{exact:true}).selectOption('gross')
  await second.getByRole('button',{name:'선수 1 한 타 늘리기'}).click()
  await expect(input(second)).toHaveValue('5')
  await page.getByRole('button',{name:'선수 1 한 타 줄이기'}).click()
  await expect(page.getByRole('alert')).toContainText('다른 탭')
  await expect(input(page)).toHaveValue('3')
  await expect(row).toContainText('보관함에 저장된 총타 5타 · 내 입력 3 (미저장)')

  const observer=await context.newPage()
  await observer.goto(url)
  await observer.getByLabel('점수 표기',{exact:true}).selectOption('gross')
  await expect(input(observer)).toHaveValue('5')
  await navigate(observer,'라운드 기록')
  await observer.getByRole('button',{name:'백업 및 복원'}).click()
  async function exportedScores() {
    const downloaded=observer.waitForEvent('download')
    await observer.getByRole('button',{name:'백업 내려받기',exact:true}).click()
    const path=await (await downloaded).path()
    return JSON.parse(await readFile(path!,'utf8')).data.rounds[0].scores
  }
  expect((await exportedScores()).slice(0,2)).toEqual([[5,null],[null,null]])
  await row.getByRole('button',{name:'저장된 값 사용'}).click()
  await expect(input(page)).toHaveValue('5')
  await expect(input(page)).not.toHaveAttribute('data-dirty','true')
  await page.getByRole('button',{name:'2번 홀',exact:true}).click()
  await expect(page.getByRole('heading',{name:'02번 홀',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'1번 홀',exact:true}).click()
  await input(page).fill('7')
  // Activate the other tab's control without blurring the pending text first.
  await second.getByRole('button',{name:'선수 1 한 타 늘리기'}).dispatchEvent('click')
  await expect(input(second)).toHaveValue('6')
  await input(page).press('Enter')
  await expect(row).toContainText('보관함에 저장된 총타 6타 · 내 입력 7 (미저장)')
  await row.getByRole('button',{name:'내 입력 다시 저장'}).click()
  await expect(row).toContainText('저장됨')
  await page.reload()
  await page.getByLabel('점수 표기',{exact:true}).selectOption('gross')
  await expect(input(page)).toHaveValue('7')
  await observer.reload()
  expect((await exportedScores()).slice(0,2)).toEqual([[7,null],[null,null]])
})

test('screen relative input, assist metadata, theme and local persistence',async({page})=>{
  await page.emulateMedia({colorScheme:'light'})
  await page.goto('/')
  await page.getByRole('button',{name:'새 라운드',exact:true}).click()
  await page.getByRole('radio',{name:'스크린',exact:true}).check()
  await page.getByLabel('코스 이름').fill('스크린 검산')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(page.locator('html')).toHaveCSS('background-color','rgb(246, 246, 253)')
  await page.getByLabel('점수 표기').selectOption('relative')
  for(const [seat,token] of [[1,'E'],[2,'+1']] as const){
    const input=page.getByLabel('선수 '+seat+' 타수',{exact:true})
    await input.fill(token);await input.press('Enter');await expect(input).toHaveValue(token)
  }
  await page.getByText('스크린 보조 기록',{exact:true}).click()
  await page.getByLabel('기브미',{exact:true}).first().check()
  await expect(page.getByText('스크린 보조 기록을 저장했습니다.')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('E')
  await page.getByText('스크린 보조 기록',{exact:true}).click()
  await expect(page.getByLabel('기브미',{exact:true}).first()).toBeChecked()
  await page.getByRole('button',{name:/^(?:현재 홀 저장·결과 보기|파로 채우고 결과 보기|결과 보기)$/,exact:true}).click()
  await expect(page.getByRole('region',{name:'선택한 선수의 상대별 장부'}).locator(':scope > strong')).toHaveText('+1 P')
})

test('dark digital scorecard recognizes E, +1 and -1 as gross candidates',async({page})=>{
  await create(page)
  await page.getByRole('button',{name:'사진에서 가져오기'}).click()
  const png=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=540;c.height=140
    const ctx=c.getContext('2d')!
    ctx.fillStyle='black';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='white';ctx.font='32px Arial'
    for(let y=0;y<2;y++)for(let x=0;x<9;x++)ctx.fillText(['E','+1','-1'][x%3],x*60+10,y*70+45)
    return c.toDataURL('image/png').split(',')[1]
  })
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles({name:'digital.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
  await page.getByText('1 · digital.png',{exact:true}).click()
  await page.getByLabel('원본 점수 표기').selectOption('relative')
  await page.getByLabel('사진 배경').selectOption('dark')
  await page.getByRole('button',{name:'점수 후보 읽기'}).click()
  await page.getByLabel('검토 범위',{exact:true}).selectOption('all')
  for(const [hole,value] of [[1,4],[2,5],[3,3]]){
    const group=page.locator('section.card').filter({has:page.getByRole('heading',{name:hole+'번 홀 · 선수 1',exact:true})})
    await expect(group.getByRole('button',{name:value+'타 선택'})).toBeVisible()
  }
  await expect(page.getByRole('button',{name:'0셀 확인 · 스코어카드에 적용'})).toBeDisabled()
})

test('personal simulator card reads both nines, ignores putts and preserves par until approval',async({page})=>{
  await page.goto('/')
  await page.getByRole('button',{name:'새 라운드',exact:true}).click()
  await page.getByLabel('코스 이름').fill('실물 카드 검산')
  await page.getByRole('radio',{name:'스크린',exact:true}).check()
  await page.getByLabel('홀 수',{exact:true}).selectOption('18')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await page.getByRole('button',{name:'사진에서 가져오기'}).click()
  const file=process.env.GOLF_LOCAL_CARD
  if(file)await page.getByLabel('스코어카드 사진 여러 장').setInputFiles(file)
  else {
    const png=await page.evaluate(()=>{
      const c=document.createElement('canvas');c.width=960;c.height=830
      const ctx=c.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,960,830)
      const pars=[5,4,3,4,4,4,3,4,5,5,3,4,5,3,4,3,4,5]
      const delta=[0,1,3,0,0,2,0,0,1,1,0,2,-1,0,0,1,-1,-1]
      for(let half=0;half<2;half++){const top=15+half*400
        ctx.fillStyle='#465260';ctx.fillRect(20,top,920,72)
        ctx.fillStyle='#666';ctx.font='32px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
        for(let j=0;j<9;j++){const x=20+920*(.12+.793*(j+.5)/9);const i=half*9+j;ctx.fillText(String(pars[i]),x,top+115);ctx.fillText(String(delta[i]),x,top+197);ctx.fillText('2',x,top+279)}
        ctx.fillText(half?'1':'7',900,top+197)
      }return c.toDataURL().split(',')[1]
    })
    await page.getByLabel('스코어카드 사진 여러 장').setInputFiles({name:'generated-table.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
  }
  await page.getByRole('button',{name:'점수 후보 읽기'}).click()
  await expect(page.getByText(/후반 상대타 합/)).toBeVisible()
  await page.getByLabel('검토 범위',{exact:true}).selectOption('all')
  const gross=[5,5,6,4,4,6,3,4,6,6,3,6,4,3,4,4,3,4]
  const pars=[5,4,3,4,4,4,3,4,5,5,3,4,5,3,4,3,4,5]
  const found=page.locator('section.card')
  await expect(found).toHaveCount(18)
  const seen=await found.allTextContents()
  console.log('Personal card:',seen.join('\n'))
  await expect(page.getByRole('button',{name:'0셀 확인 · 스코어카드에 적용'})).toBeDisabled()
  for(let i=0;i<18;i++){
    const group=found.filter({has:page.getByRole('heading',{name:(i+1)+'번 홀 · 선수 1',exact:true})})
    await expect(group).toContainText('PAR '+pars[i]+' · 총타 '+gross[i])
    await group.getByRole('button',{name:gross[i]+'타 선택'}).click()
  }
  await expect(page.getByText(/전반 상대타 합 7 \/ 원본 7 · 일치/)).toBeVisible()
  await expect(page.getByText(/후반 상대타 합 1 \/ 원본 1 · 일치/)).toBeVisible()
  const apply=page.getByRole('button',{name:'18셀 확인 · 스코어카드에 적용'})
  await expect(apply).toBeDisabled()
  await page.getByLabel(/홀의 파를 원본으로 변경/).check()
  await apply.click()
  await page.getByLabel('점수 표기',{exact:true}).selectOption('gross')
  await page.getByText(/전체 스코어카드 · 18홀/).click()
  await expect(page.getByRole('row').filter({hasText:'선수 1'}).getByRole('cell').last()).toHaveText('80')
  await expect(page.getByLabel('선수 2 타수',{exact:true})).toHaveValue('5')
})

test('new offline shell takes over with an older editing tab still open',async({page,context,origin})=>{
  origin.legacy=true
  await page.goto(origin.url)
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller))
  await page.getByRole('button',{name:'새 라운드',exact:true}).click()
  await page.getByLabel('코스 이름').fill('진행 중인 입력')
  const other=await context.newPage()
  await other.goto(origin.url)
  await expect(other.locator('meta[name=build-generation]')).toHaveCount(1)
  origin.legacy=false
  await other.evaluate(async()=>{
    const reg=await navigator.serviceWorker.ready
    const changed=new Promise<void>(ok=>navigator.serviceWorker.addEventListener('controllerchange',()=>ok(),{once:true}))
    await reg.update()
    await changed
  })
  await expect(page.getByLabel('코스 이름')).toHaveValue('진행 중인 입력')
  origin.available=false
  await other.reload()
  await expect(other.locator('meta[name=build-generation]')).toHaveCount(0)
  await other.getByRole('button',{name:'사진 교정 시작',exact:true}).click()
  await expect(other.getByRole('heading',{name:'교정할 라운드가 필요합니다'})).toBeVisible()
})
