import {test,expect,type Page} from '@playwright/test'
import type {Library} from '../../src/records'

async function library(page:Page):Promise<Library>{
  return page.evaluate(()=>new Promise<Library>((resolve,reject)=>{
    const open=indexedDB.open('golf-ledger',1)
    open.onerror=()=>reject(open.error)
    open.onsuccess=()=>{
      const db=open.result
      const read=db.transaction('library').objectStore('library').get('current')
      read.onerror=()=>{db.close();reject(read.error)}
      read.onsuccess=()=>{db.close();resolve(read.result)}
    }
  }))
}
const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})
async function returnToTab(page:Page){
  await page.bringToFront()
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
}

test('repeated preset save writes once and two editors can preserve both versions',async({page,context})=>{
  await page.goto('/#/presets')
  await button(page,'프리셋 만들기').click()
  await page.getByLabel('프리셋 이름',{exact:true}).fill('모임')
  await button(page,'프리셋 저장').evaluate(el=>{(el as HTMLButtonElement).click();(el as HTMLButtonElement).click()})
  await expect(page.getByRole('region',{name:'모임',exact:true})).toHaveCount(1)
  const other=await context.newPage()
  await other.goto('/#/presets')
  for (const tab of [page,other]){
    await tab.getByRole('region',{name:'모임',exact:true}).getByText('더보기',{exact:true}).click()
    await button(tab,'수정').click()
  }
  await other.getByLabel('타당 기준 P').fill('7')
  await page.getByLabel('타당 기준 P').fill('4')
  await button(page,'프리셋 저장').click()
  await expect(page.getByRole('region',{name:'모임',exact:true})).toBeVisible()
  await returnToTab(other)
  await expect(other.getByRole('region',{name:'프리셋 편집 충돌'})).toContainText('v2')
  await expect(other.getByLabel('타당 기준 P')).toHaveValue('7')
  await other.reload()
  await expect(other.getByRole('region',{name:'프리셋 편집 충돌'})).toBeVisible()
  await button(other,'내 초안을 사본으로 저장').click()
  await expect(other.getByRole('region',{name:'모임 복사',exact:true})).toBeVisible()
  const {presets}=await library(other)
  expect(presets.map(p=>[p.name,p.revisions.map(r=>r.rules.games[0].unit)])).toEqual([['모임',[1,4]],['모임 복사',[7]]])
})

test('course refresh keeps other-hole edits and resolves an actual same-field conflict',async({page,context})=>{
  await page.goto('/#/setup')
  await page.getByLabel('코스 이름').fill('두 탭 코스')
  await button(page,'라운드 시작').click()
  await expect(page.getByRole('heading',{name:'01번 홀',exact:true})).toBeVisible()
  const other=await context.newPage()
  await other.goto(page.url())
  for (const tab of [page,other]) await tab.getByText('코스 파·난도 수정',{exact:true}).click()
  await other.getByLabel('1번 파',{exact:true}).fill('5')
  await other.getByLabel('2번 파',{exact:true}).fill('3')
  await page.getByLabel('1번 파',{exact:true}).fill('3')
  await page.getByLabel('3번 파',{exact:true}).fill('5')
  await button(page,'코스 변경 저장').click()
  await expect(button(page,'코스 변경 취소')).toHaveCount(0)
  await returnToTab(other)
  const conflict=other.getByRole('group',{name:'1번 홀 파 충돌'})
  await expect(conflict).toContainText('저장된 값 3 · 내 입력 5')
  await expect(other.getByLabel('2번 파',{exact:true})).toHaveValue('3')
  await expect(other.getByLabel('3번 파',{exact:true})).toHaveValue('5')
  await expect(button(other,'코스 변경 저장')).toBeDisabled()
  await conflict.getByRole('button',{name:'내 입력 유지'}).click()
  await button(other,'코스 변경 저장').click()
  await expect(button(other,'코스 변경 취소')).toHaveCount(0)
  expect((await library(other)).rounds[0].holes.slice(0,3).map(h=>h.par)).toEqual([5,3,5])
})
