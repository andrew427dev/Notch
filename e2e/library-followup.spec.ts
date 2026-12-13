import {test,expect,type Page} from '@playwright/test'
import {defaults,ENGINE} from '../src/engine'
import {empty,exportBackup,finalize,type Library,type Saved} from '../src/records'
import {localDate} from '../src/ux'

function makeRound(id='source',title='늘 가던 코스'):Saved{
  return {id,title,date:'2026-12-01',environment:'screen',engine:'2.1.0',revision:0,events:[],rules:defaults(),
    players:['김나무','이바다','박하늘','최구름'].map((name,i)=>({id:id+'-p'+i,name,handicap:i*3})),
    holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),scores:Array.from({length:9},()=>[4,5,4,6])}
}
async function restore(page:Page,library:Library){
  await page.goto('/#/backup')
  await page.locator('input[type=file]').setInputFiles({name:'reuse-fixture.json',mimeType:'application/json',buffer:Buffer.from(exportBackup(library))})
  await page.getByRole('button',{name:'병합 확인',exact:true}).click()
  await expect(page.getByRole('group',{name:'복원 미리보기'})).toHaveCount(0)
  await page.goto('/#/history')
}
async function readLibrary(page:Page){
  return page.evaluate(async()=>{
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{const request=indexedDB.open('golf-ledger',1);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})
    try{return await new Promise<Library>((resolve,reject)=>{const tx=db.transaction('library','readonly'),request=tx.objectStore('library').get('current');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})}finally{db.close()}
  })
}

test('reuse previews historical preset rules and creates new blank IDs without changing the source',async({page})=>{
  const original=makeRound(),oldRules=structuredClone(original.rules),newRules=defaults()
  oldRules.games[0].unit=3;newRules.games[0].unit=99;original.rules=oldRules;original.preset={id:'club',version:1};finalize(original)
  const library={...empty(),rounds:[original],presets:[{id:'club',name:'모임 룰',deleted:false,revisions:[{version:1,rules:oldRules},{version:2,rules:newRules}]}]}
  await restore(page,library)
  const before=(await readLibrary(page)).rounds[0]
  await page.getByRole('button',{name:'이 구성으로 새 라운드',exact:true}).click()
  const dialog=page.getByRole('dialog',{name:'이 구성으로 새 라운드'})
  await expect(dialog).toContainText('원래 프리셋 v1의 룰을 유지합니다.')
  await dialog.getByRole('button',{name:'선택한 구성으로 설정 열기'}).click()
  await expect(page.getByLabel('코스 이름',{exact:true})).toHaveValue(original.title)
  await expect(page.getByLabel('날짜',{exact:true})).toHaveValue(localDate())
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(page.getByRole('heading',{name:'01번 홀',exact:true})).toBeVisible()
  const saved=await readLibrary(page),copy=saved.rounds.find(round=>round.id!==original.id)!
  expect(saved.rounds.find(round=>round.id===original.id)).toEqual(before)
  expect(copy.id).not.toBe(original.id);expect(copy.engine).toBe(ENGINE);expect(copy.final).toBeUndefined();expect(copy.previous).toBeUndefined()
  expect(copy.events).toEqual([]);expect(copy.scores.flat().every(score=>score===null)).toBe(true)
  expect(copy.players.every((player,i)=>player.id!==original.players[i].id&&player.name===original.players[i].name)).toBe(true)
  expect(copy.rules).toEqual(oldRules);expect(copy.preset).toEqual({id:'club',version:1})
})

test('reuse lets the user reset names, handicaps, rules and course details before starting',async({page})=>{
  const original=makeRound();finalize(original)
  await restore(page,{...empty(),rounds:[original]})
  await page.getByRole('button',{name:'이 구성으로 새 라운드',exact:true}).click()
  const dialog=page.getByRole('dialog',{name:'이 구성으로 새 라운드'})
  await dialog.getByLabel('코스 이름·환경·파·난도',{exact:true}).uncheck()
  await dialog.getByLabel('선수 이름·순서',{exact:true}).uncheck()
  await dialog.getByLabel('게임·배판·정산 룰',{exact:true}).uncheck()
  await expect(dialog.getByLabel('플레이 핸디',{exact:true})).toBeDisabled()
  await expect(dialog.getByLabel('새 라운드 구성 미리보기')).toContainText('기본 스트로크 룰로 시작합니다.')
  await expect(dialog.getByLabel('새 라운드 구성 미리보기')).toContainText('선수 4 (핸디 0)')
  await dialog.getByRole('button',{name:'선택한 구성으로 설정 열기'}).click()
  await expect(page.getByLabel('코스 이름',{exact:true})).toHaveValue('')
  await expect(page.getByLabel('1번 선수 이름',{exact:true})).toHaveValue('선수 1')
  await page.getByLabel('코스 이름',{exact:true}).fill('새 모임 코스')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(page.getByRole('heading',{name:'01번 홀',exact:true})).toBeVisible()
  const copy=(await readLibrary(page)).rounds.find(round=>round.id!==original.id)!
  expect(copy.players).toHaveLength(4);expect(copy.players.every(player=>player.handicap===0)).toBe(true)
  expect(copy.environment).toBe('field');expect(copy.rules).toEqual(defaults())
})

test('participant and environment filters preserve correction families and a latest-version link',async({page})=>{
  const original=makeRound(),correction=makeRound('corrected','바뀐 코스'),other=makeRound('other','다른 코스')
  correction.players=structuredClone(original.players)
  finalize(original);correction.previous=original.id;correction.players[0].name='다른 이름';correction.scores[8][3]=null;other.environment='field';other.players[0].name='정친구'
  await restore(page,{...empty(),rounds:[original,correction,other]})
  await page.getByLabel('라운드 검색').fill('김나무')
  await page.getByLabel('기록 환경',{exact:true}).selectOption('screen')
  await expect(page.locator('.record-family')).toHaveCount(1)
  await expect(page.locator('#round-source')).toContainText('김나무')
  await page.getByRole('button',{name:'최신판 보기',exact:true}).click()
  await expect(page).toHaveURL(/#\/live\/corrected$/)
  await page.getByRole('button',{name:'이전 화면',exact:true}).click()
  await expect(page.getByLabel('라운드 검색')).toHaveValue('김나무')
  await expect(page.getByLabel('기록 환경',{exact:true})).toHaveValue('screen')
  await expect(page.locator('#latest-round-corrected')).toBeFocused()
  await page.getByRole('button',{name:'필터 초기화'}).click()
  await expect(page.locator('.record-family')).toHaveCount(2)
})

test('history pages independent rounds and restores the page and selected-record focus',async({page})=>{
  const rounds=Array.from({length:105},(_,i)=>makeRound('round-'+i,'코스 '+i))
  await restore(page,{...empty(),rounds})
  await expect(page.locator('.record-family')).toHaveCount(50)
  await page.getByRole('button',{name:'다음 기록',exact:true}).click()
  await expect(page.getByText('2 / 3 페이지',{exact:true})).toBeVisible()
  const target=page.locator('#round-round-54')
  await target.click();await page.getByRole('button',{name:'이전 화면',exact:true}).click()
  await expect(target).toBeFocused();await expect(page.getByText('2 / 3 페이지',{exact:true})).toBeVisible()
  await page.getByLabel('라운드 검색').fill('코스 0')
  await expect(page.locator('.record-family')).toHaveCount(1)
  await expect(page.getByRole('navigation',{name:'기록 목록 페이지'})).toHaveCount(0)
})

test('empty presets keep creation and basic games visible without an empty search',async({page})=>{
  await page.goto('/#/presets')
  await expect(page.getByRole('heading',{name:'모임 룰',exact:true})).toBeVisible()
  await expect(page.getByLabel('프리셋 검색')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'프리셋 만들기',exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:'스트로크',exact:true})).toBeVisible()
})

test('reuse does not replace an existing setup draft until the user chooses it',async({page})=>{
  const original=makeRound();finalize(original)
  await restore(page,{...empty(),rounds:[original]})
  await page.goto('/#/setup')
  await page.getByLabel('코스 이름',{exact:true}).fill('아직 작성 중인 코스')
  await page.goto('/#/history')
  await page.getByRole('button',{name:'이 구성으로 새 라운드',exact:true}).click()
  await page.getByRole('button',{name:'선택한 구성으로 설정 열기'}).click()
  const choice=page.getByRole('dialog')
  await expect(choice).toContainText('아직 작성 중인 코스')
  await choice.getByRole('button',{name:'이어서 작성',exact:true}).click()
  await expect(page.getByLabel('코스 이름',{exact:true})).toHaveValue('아직 작성 중인 코스')
  await page.goto('/#/history')
  await page.getByRole('button',{name:'이 구성으로 새 라운드',exact:true}).click()
  await page.getByRole('button',{name:'선택한 구성으로 설정 열기'}).click()
  await page.getByRole('dialog').getByRole('button',{name:'초안 대신 새로 작성',exact:true}).click()
  await expect(page.getByLabel('코스 이름',{exact:true})).toHaveValue(original.title)
  expect((await readLibrary(page)).rounds).toHaveLength(1)
})

test('Escape and cancellation return focus to the reuse opener without creating a draft',async({page})=>{
  const original=makeRound();finalize(original)
  await restore(page,{...empty(),rounds:[original]})
  const opener=page.getByRole('button',{name:'이 구성으로 새 라운드',exact:true})
  await opener.click();await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0);await expect(opener).toBeFocused()
  await opener.click();await page.getByRole('dialog').getByRole('button',{name:'취소',exact:true}).click()
  await expect(page.getByRole('dialog')).toHaveCount(0);await expect(opener).toBeFocused()
  expect(await page.evaluate(()=>sessionStorage.getItem('notch-setup-draft'))).toBeNull()
  expect((await readLibrary(page)).rounds).toHaveLength(1)
})
