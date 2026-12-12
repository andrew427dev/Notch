import {test,expect,type Page} from '@playwright/test'
import {captureState} from './capture-state'

async function library(page:Page,key='current'){
  return page.evaluate(async key=>{
    const db=await new Promise<IDBDatabase>((ok,no)=>{const q=indexedDB.open('golf-ledger',1);q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})
    return new Promise<any>((ok,no)=>{const q=db.transaction('library').objectStore('library').get(key);q.onsuccess=()=>{db.close();ok(q.result)};q.onerror=()=>no(q.error)})
  },key)
}
async function create(page:Page,title='UX 회귀'){
  await page.goto('/#/setup');await page.getByLabel('코스 이름',{exact:true}).fill(title)
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(page).toHaveURL(/#\/live\//)
}
async function home(page:Page){await page.getByRole('link',{name:'Notch 홈',exact:true}).click();await expect(page).toHaveURL(/#\/home$/)}

test('setup and rule drafts survive home and reload, preserving both halves and field errors',async({page})=>{
  await page.goto('/#/setup');await page.getByLabel('코스 이름').fill('보존할 코스')
  await expect(page.getByText('현재 전 홀 PAR 4 · 기본 코스',{exact:true})).toBeVisible()
  await page.getByLabel('홀 수',{exact:true}).selectOption('18');await page.getByText('홀별 파와 난도',{exact:true}).click()
  await page.getByLabel('1번 파',{exact:true}).fill('3');await page.getByLabel('10번 파',{exact:true}).fill('5')
  await page.getByLabel('홀 수',{exact:true}).selectOption('9');await home(page)
  await page.getByRole('button',{name:test.info().project.metadata.legacyHome?'새 라운드':'고급 경기 · 포인트',exact:true}).click()
  await expect(page.getByRole('dialog')).toBeVisible();await page.getByRole('button',{name:'이어서 작성',exact:true}).click()
  await expect(page.getByLabel('코스 이름')).toHaveValue('보존할 코스');await page.reload()
  await page.getByText('홀별 파와 난도',{exact:true}).click()
  await expect(page.getByLabel('1번 파',{exact:true})).toHaveValue('3')
  await page.getByLabel('홀 수',{exact:true}).selectOption('18');await expect(page.getByLabel('10번 파',{exact:true})).toHaveValue('5')
  await page.getByLabel('2번 난도',{exact:true}).fill('1');await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(page.getByLabel('1번 난도',{exact:true})).toHaveAttribute('aria-invalid','true');await expect(page).toHaveURL(/#\/setup/)
  await page.getByLabel('2번 난도',{exact:true}).fill('2');await expect(page.getByLabel('1번 난도',{exact:true})).toHaveValue('1');await expect(page.getByLabel('2번 난도',{exact:true})).toHaveValue('2');await expect(page.getByLabel('1번 난도',{exact:true})).not.toHaveAttribute('aria-invalid','true');await page.getByRole('button',{name:'룰 편집',exact:true}).click()
  await expect(page.locator('.rule-preview')).toContainText('이번 라운드의 코스·선수 기준 · 2인 18홀')
  await page.getByLabel('타당 기준 P').fill('7');await home(page);await page.reload()
  await page.getByRole('button',{name:'라운드 설정 이어서 작성',exact:true}).click();await page.getByRole('button',{name:'룰 편집',exact:true}).click()
  await page.getByRole('button',{name:'이어서 작성',exact:true}).click();await expect(page.getByLabel('타당 기준 P')).toHaveValue('7')
  await page.getByRole('button',{name:'이번 라운드에만 적용',exact:true}).click();await expect(page.getByRole('heading',{name:'새 라운드',exact:true})).toBeFocused();await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  try{await expect(page).toHaveURL(/#\/live\//)}catch(e){console.log('Setup failure state:',await page.locator('main').innerText());throw e}
  const r=(await library(page)).rounds[0];expect(r.holes[0].par).toBe(3);expect(r.holes[9].par).toBe(5);expect(r.rules.games[0].unit).toBe(7)
})

test('hole navigation, notation and app navigation all retain invalid score drafts',async({page})=>{
  await create(page);const input=page.getByLabel('선수 1 타수',{exact:true});await input.fill('abc');await input.press('Enter')
  await page.getByRole('button',{name:'4번 홀',exact:true}).click();await expect(page.getByRole('heading',{name:'01번 홀',exact:true})).toBeVisible()
  await page.getByLabel('점수 표기').selectOption('gross');await expect(page.getByLabel('점수 표기')).toHaveValue('relative')
  await page.getByRole('link',{name:'Notch 홈',exact:true}).click();await expect(page).toHaveURL(/#\/live\//);await expect(input).toHaveValue('abc')
  expect((await library(page)).rounds[0].scores[0]).toEqual([null,null])
  await input.fill('+1');await input.press('Enter');await home(page);await page.getByRole('button',{name:'1번 홀 이어서 입력',exact:true}).click()
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('+1')
})

test('current hole remains visible and reopens after reload; default-par undo preserves edited scores',async({page})=>{
  await page.setViewportSize({width:320,height:568});await create(page)
  await page.getByLabel('선수 1 타수',{exact:true}).fill('+2');await page.getByRole('button',{name:/^(?:다음 홀|파로 채우고 다음 홀)$/,exact:true}).click()
  const heading=page.getByRole('heading',{name:'02번 홀',exact:true});await expect(heading).toBeInViewport()
  expect((await library(page)).rounds[0].scores[0]).toEqual([6,4])
  await page.getByRole('button',{name:'1번 홀 기본 파 저장 취소',exact:true}).click()
  expect((await library(page)).rounds[0].scores[0]).toEqual([6,null])
  await page.getByRole('button',{name:'8번 홀',exact:true}).click();await expect(page.locator('.holebar [aria-current]')).toBeInViewport()
  await page.reload();await expect(page.getByRole('heading',{name:'08번 홀',exact:true})).toBeInViewport()
  await home(page);await expect(page.getByRole('button',{name:'8번 홀 이어서 입력',exact:true})).toBeVisible()
})

test('course changes preserve gross scores and show an exit warning before discarding edits',async({page})=>{
  await create(page);await page.getByRole('button',{name:'선수 1 파로 입력',exact:true}).click()
  await page.getByText('코스 파·난도 수정',{exact:true}).click();await page.getByLabel('1번 파',{exact:true}).fill('5')
  page.once('dialog',d=>d.dismiss());await page.getByRole('link',{name:'Notch 홈',exact:true}).click();await expect(page).toHaveURL(/#\/live\//)
  await page.getByRole('button',{name:'코스 변경 저장',exact:true}).click();await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('-1')
  const r=(await library(page)).rounds[0];expect(r.scores[0]).toEqual([4,null]);expect(r.holes[0].par).toBe(5)
})

test('replace preview creates an atomic recovery copy and can restore it after a reload',async({page})=>{
  await create(page,'보존할 기록');await page.getByRole('button',{name:'선수 1 한 타 늘리기',exact:true}).click();await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('+1')
  const original=await library(page)
  await page.goto('/#/backup');const downloading=page.waitForEvent('download');await page.getByRole('button',{name:'백업 내려받기',exact:true}).click()
  const path=await(await downloading).path();const {readFile}=await import('node:fs/promises');const backup=JSON.parse(await readFile(path!,'utf8'));backup.data.rounds=[]
  await page.locator('input[type=file]').setInputFiles({name:'empty.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))})
  await page.getByLabel('복원 방식').selectOption('replace');await expect(page.locator('.restore-preview')).toContainText('빠지는 라운드1')
  await page.getByRole('button',{name:'현재 기록 전체 교체 확인',exact:true}).click();await expect.poll(async()=>(await library(page)).rounds.length).toBe(0)
  const checkpoint = await library(page,'before-restore')
  expect(checkpoint.data.rounds).toEqual(original.rounds)
  await captureState(page,'95:1491')
  if (test.info().project.metadata.hasDataFixes !== false) {
    await page.locator('input[type=file]').setInputFiles({name:'same-empty.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))})
    await page.getByLabel('복원 방식').selectOption('merge')
    await expect(page.getByRole('button',{name:'병합 확인',exact:true})).toBeDisabled()
    await captureState(page,'86:1350')
    expect(await library(page,'before-restore')).toEqual(checkpoint)
  }
  await page.reload();await page.getByText('복원 전 보관본',{exact:true}).click();await page.getByRole('button',{name:'복원 전 기록 복구 미리보기',exact:true}).click()
  await page.getByRole('button',{name:'현재 기록 전체 교체 확인',exact:true}).click();await expect.poll(async()=>(await library(page)).rounds).toEqual(original.rounds)
})

test('a failed recovery-copy write aborts replacement and preserves current records',async({page})=>{
  await create(page,'교체 실패 보호');const original=await library(page);await page.goto('/#/backup')
  const downloading=page.waitForEvent('download');await page.getByRole('button',{name:'백업 내려받기',exact:true}).click();const path=await(await downloading).path()
  const {readFile}=await import('node:fs/promises');const backup=JSON.parse(await readFile(path!,'utf8'));backup.data.rounds=[]
  await page.locator('input[type=file]').setInputFiles({name:'empty.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});await page.getByLabel('복원 방식').selectOption('replace')
  await page.evaluate(()=>{const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value,key){if(key==='before-restore'){IDBObjectStore.prototype.put=put;throw new DOMException('테스트 용량 부족','QuotaExceededError')}return put.call(this,value,key!)}})
  await page.getByRole('button',{name:'현재 기록 전체 교체 확인',exact:true}).click();await expect(page.getByRole('alert')).toContainText('저장 공간')
  expect(await library(page)).toEqual(original);expect(await library(page,'before-restore')).toBeUndefined()
})

test('initial storage refusal offers a safe retry without clearing existing data',async({page})=>{
  await page.addInitScript(()=>{const open=IDBFactory.prototype.open;IDBFactory.prototype.open=function(...args){IDBFactory.prototype.open=open;throw new DOMException('테스트 저장소 거부','SecurityError')}})
  await page.goto('/');await expect(page.getByRole('heading',{name:'기록을 열지 못했습니다',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'다시 시도',exact:true}).click();await expect(page.getByRole('button',{name:test.info().project.metadata.legacyHome?'새 라운드':'고급 경기 · 포인트',exact:true})).toBeVisible()
  await page.getByRole('button',{name:test.info().project.metadata.legacyHome?'새 라운드':'고급 경기 · 포인트',exact:true}).click();await expect(page).toHaveTitle('새 라운드 · Notch');await expect(page.getByRole('heading',{level:1})).toBeFocused()
})

test('history keeps search, return focus and correction families, and all-participant statistics explain scope',async({page})=>{
  await create(page,'찾을 라운드');for(let i=0;i<9;i++){await page.getByRole('button',{name:i<8?/^(?:다음 홀|파로 채우고 다음 홀)$/:/^(?:현재 홀 저장·결과 보기|파로 채우고 결과 보기|결과 보기)$/,exact:true}).click();if(i<8)await expect(page.getByRole('heading',{name:String(i+2).padStart(2,'0')+'번 홀',exact:true})).toBeVisible()}
  await page.getByRole('button',{name:'결과 확정',exact:true}).click();await page.getByRole('button',{name:'정정 사본 만들기',exact:true}).click();await expect(page).toHaveURL(/#\/live\//)
  await page.goto('/#/history');await page.getByLabel('라운드 검색').fill('찾을');await expect(page.getByText('1개 라운드 묶음',{exact:true})).toBeVisible()
  const button=page.locator('.record-family>.record-button');await expect(button).toContainText('정정 완료 · 확정 전');await button.click()
  await page.getByRole('button',{name:'이전 화면',exact:true}).click();await expect(page.getByLabel('라운드 검색')).toHaveValue('찾을');await expect(button).toBeFocused()
  await page.getByRole('button',{name:'통계 보기',exact:true}).click();await expect(page.getByText(/전체 참가자 합산 통계/)).toBeVisible();await expect(page.getByText('집계한 라운드 1개',{exact:true})).toBeVisible()
})

test('144 OCR cells use bounded hole groups, retain selections and return from original before guarded exit',async({page})=>{
  test.setTimeout(90000)
  await page.goto('/#/setup');await page.getByLabel('코스 이름').fill('144셀 검토');await page.getByLabel('홀 수',{exact:true}).selectOption('18')
  for(let i=2;i<8;i++)await page.getByRole('button',{name:'선수 추가',exact:true}).click()
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click();await page.getByRole('button',{name:'사진에서 가져오기',exact:true}).click()
  const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1801;c.height=641;const x=c.getContext('2d')!;x.fillStyle='white';x.fillRect(0,0,c.width,c.height);x.fillStyle='black';x.font='40px Arial';for(let j=0;j<=18;j++)x.fillRect(j*100,0,1,641);for(let i=0;i<=8;i++)x.fillRect(0,i*80,1801,1);for(let i=0;i<8;i++)for(let j=0;j<18;j++)x.fillText('4',j*100+37,i*80+55);return c.toDataURL().split(',')[1]})
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles({name:'qa-144.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
  await page.getByText('1 · qa-144.png',{exact:true}).click();await page.getByText('인식 영역·고급 매핑',{exact:true}).click();await page.getByLabel('표 열 수',{exact:true}).fill('18')
  await expect(page.getByRole('img',{name:'회전·범위 미리보기',exact:true})).toBeVisible();await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
  await expect(page.locator('.photo-progress')).toContainText('확인 0/144셀');await expect(page.locator('.photo-review section.card')).toHaveCount(8)
  const first=page.locator('#photo-cell-0-0');await first.getByRole('button',{name:'4타 선택',exact:true}).click()
  await page.getByRole('button',{name:'다음 홀 검토',exact:true}).click();await expect(page.getByLabel('교정할 홀',{exact:true})).toHaveValue('1')
  await page.getByRole('button',{name:'이전 홀 검토',exact:true}).click();await first.getByRole('button',{name:'qa-144.png 카드 전체 보기',exact:true}).click()
  await page.getByRole('button',{name:'검토하던 셀로 돌아가기',exact:true}).click();await expect(first).toBeFocused();await expect(first).toContainText('적용 선택됨')
  await page.getByLabel('교정 필터',{exact:true}).selectOption('pending');await expect(page.locator('.photo-review section.card')).toHaveCount(7)
  page.once('dialog',d=>d.dismiss());await page.getByRole('link',{name:'Notch 홈',exact:true}).click();await expect(page).toHaveURL(/#\/photo\//)
  await page.getByRole('button',{name:'1셀 확인 · 스코어카드에 적용',exact:true}).click();await expect(page).toHaveURL(/#\/live\//)
  const r=(await library(page)).rounds[0];expect(r.scores[0][0]).toBe(4);expect(r.scores.flat().filter((v:any)=>v!==null)).toHaveLength(1)
})

test('home offers result review for a conceded match without filling unplayed scores',async({page})=>{
  await page.goto('/#/presets');await page.getByRole('button',{name:'매치플레이',exact:true}).click();await page.getByLabel('코스 이름').fill('조기 종료 매치');await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  for(let h=1;h<=5;h++){await page.getByLabel('매치플레이 홀 컨시드',{exact:true}).selectOption('0');await expect.poll(async()=>Object.values((await library(page)).rounds[0].concessions)[0]).toHaveProperty(String(h),0);if(h<5)await page.getByRole('button',{name:(h+1)+'번 홀',exact:true}).click()}
  await home(page);await page.getByRole('button',{name:'결과 검토·확정',exact:true}).click();await expect(page).toHaveURL(/#\/result\//);await expect(page.getByRole('button',{name:'결과 확정',exact:true})).toBeEnabled();expect((await library(page)).rounds[0].scores.flat().every((v:any)=>v===null)).toBe(true)
})
