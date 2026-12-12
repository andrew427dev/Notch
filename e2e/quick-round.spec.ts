import {expect,type Page} from '@playwright/test'
import {test} from './round-origin'

const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})
const start=async(page:Page,address='/')=>{
  await page.goto(address)
  await button(page,'3홀').click()
  await button(page,'3홀 시작').click()
  await expect(button(page,'1번 홀 저장하고 다음 홀')).toBeVisible()
}

test('quick round: three holes, nearest, correction, optional handicap, share and immutable original',async({page})=>{
  await start(page)
  const tap=(name:string)=>button(page,name).click()
  const totals=async(numbers:number[])=>{
    await expect(page.locator('.qr-total')).toHaveCount(4)
    for(const [i,n] of numbers.entries())await expect(page.locator('.qr-total').nth(i)).toContainText((n>0?'+':'')+n.toLocaleString('ko-KR')+'원')
  }
  await tap('A 한 타 줄이기')
  await expect(page.locator('.ql-player').first()).toContainText('버디')
  await expect(page.locator('.ql-player').first()).toContainText('+21,000원')
  await tap('1번 홀 저장하고 다음 홀')
  await tap('파3')
  const near=page.getByRole('group',{name:'니어리스트',exact:true})
  const choices=test.info().project.metadata.legacyHome?['없음','A','B']:['니어리스트 미선정','1번 A','2번 B']
  for(const [i,name] of choices.entries()){
    if(i)await near.getByRole('button',{name,exact:true}).click()
    await expect(near.locator('[aria-pressed=true]')).toHaveText(name)
  }
  await tap('D 한 타 늘리기')
  await tap('D 한 타 늘리기')
  await expect(page.getByLabel('D 타수',{exact:true})).toHaveValue('5')
  await tap('2번 홀 저장하고 다음 홀')
  await tap('파5')
  await tap('B 한 타 늘리기')
  await tap('저장하고 결과 보기')
  await totals([22000,6000,-6000,-22000])
  await page.locator('.qr-holes>summary').click()
  await tap('2번 홀 수정')
  await tap('D 한 타 줄이기')
  await expect(page.locator('.ql-review')).toContainText('3번 홀 2배 → 1배')
  await tap('정정 저장하고 결과 보기')
  await totals([19000,7000,-9000,-17000])
  await tap('경기 후 핸디캡 적용')
  await totals([16500,8500,-9500,-15500])
  await tap('핸디캡 적용 취소')
  await totals([19000,7000,-9000,-17000])
  await tap('경기 후 핸디캡 적용')
  await tap('결과 확정')
  await expect(button(page,'정정 사본 만들기')).toBeVisible()
  const original=page.url()
  await page.reload()
  await totals([16500,8500,-9500,-15500])
  await page.getByText('결과 공유',{exact:true}).click()
  await expect(page.getByLabel('공유할 결과 미리보기',{exact:true})).toHaveValue(/16,500원/)
  await tap('정정 사본 만들기')
  await tap('A 기본 파로')
  await tap('정정 저장하고 결과 보기')
  await expect(button(page,'경기 후 핸디캡 적용')).toBeVisible()
  await page.goto(original)
  await totals([16500,8500,-9500,-15500])
  await expect(button(page,'결과 확정')).toHaveCount(0)
})

test('quick round: keyboard, explicit gaps, undo and offline restore',async({page,context,browserName,origin})=>{
  // WebKit's emulated offline mode can fail the navigation before the worker
  // can respond. Disconnect the real server and prove a cache miss fails.
  const webkit=browserName==='webkit'
  await start(page,webkit?origin.url:'/')
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller))
  await page.reload()
  const tap=(name:string)=>button(page,name).click()
  const input=page.getByLabel('A 타수',{exact:true})
  await input.fill('')
  await button(page,'1번 홀 저장하고 다음 홀').press('Enter')
  await expect(input).toBeFocused()
  await page.getByText('다른 저장 방법',{exact:true}).click()
  await tap('미입력으로 넘기기')
  await expect(button(page,'2번 홀 저장하고 다음 홀')).toBeVisible()
  await tap('직전 홀 저장 취소')
  await expect(button(page,'1번 홀 저장하고 다음 홀')).toBeVisible()
  await expect(input).toHaveValue('4')
  await tap('A 한 타 늘리기')
  await tap('1번 홀 저장하고 다음 홀')
  await expect(button(page,'2번 홀 저장하고 다음 홀')).toBeVisible()
  if(webkit)origin.available=false
  else await context.setOffline(true)
  try{
    const offline=await page.evaluate(async()=>{
      try{await fetch('/?check-offline='+Date.now(),{cache:'no-store'});return false}
      catch{return true}
    })
    expect(offline).toBe(true)
    await page.reload({waitUntil:'domcontentloaded'})
    await expect(button(page,'2번 홀 저장하고 다음 홀')).toBeVisible()
    await tap('저장된 결과')
    await expect(page.locator('.qr-total').first()).toContainText('-3,000원')
    await expect(button(page,'경기 후 핸디캡 적용')).toHaveCount(0)
  }finally{if(webkit)origin.available=true;else await context.setOffline(false)}
})

test('the last missing hole reopens with protected gaps and returns directly to settlement',async({page})=>{
  await start(page)
  const tap=(name:string)=>button(page,name).click()
  await tap('1번 홀 저장하고 다음 홀')
  await page.getByText('다른 저장 방법',{exact:true}).click()
  await tap('미입력으로 넘기기')
  await tap('저장하고 결과 보기')
  await tap('2번 홀 입력하기')
  await expect(page.getByLabel('A 타수',{exact:true})).toHaveValue('')
  for(const letter of 'ABCD')await tap(letter+' 기본 파로')
  await tap('저장하고 결과 보기')
  await expect(button(page,'결과 확정')).toBeEnabled()
})
