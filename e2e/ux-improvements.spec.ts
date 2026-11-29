import {test,expect,type Page} from '@playwright/test'
async function start(page:Page){await page.goto('/#/setup');await page.getByLabel('코스 이름').fill('UX 0.2.2 검증');await page.getByRole('button',{name:'라운드 시작',exact:true}).click()}
test('editing status follows draft and inline error cannot overlap the next player',async({page})=>{
 await page.setViewportSize({width:390,height:844});await start(page)
 const input=page.getByLabel('선수 1 타수',{exact:true}),row=page.locator('.score-row').first()
 await input.fill('+1');await input.press('Enter');await expect(row).toContainText('저장됨')
 await input.fill('+3');await expect(row).toContainText('편집 중');await expect(row).not.toContainText('저장됨')
 await input.fill('abc');await expect(row).toContainText('입력 확인 필요')
 const error=await row.locator('.score-error').boundingBox(),next=await page.locator('.score-row').nth(1).boundingBox()
 expect(error).not.toBeNull();expect(next).not.toBeNull();expect(error!.y+error!.height).toBeLessThanOrEqual(next!.y)
 await input.fill('+2');await page.getByRole('button',{name:'선수 1 한 타 늘리기',exact:true}).click();await expect(input).toHaveValue('+3')
 await page.reload();await expect(input).toHaveValue('+3');await expect(row).toContainText('저장됨')
})
test('completed result promotes finalization and names audit score operands',async({page})=>{
 await start(page);for(let i=0;i<9;i++)await page.getByRole('button',{name:i<8?'저장하고 다음 홀':'현재 홀 저장·결과 보기',exact:true}).click()
 await expect(page.getByRole('button',{name:'결과 확정',exact:true})).toHaveClass('primary')
 await expect(page.getByRole('button',{name:'스코어카드 계속',exact:true})).not.toHaveClass('primary')
 await page.getByText('홀별 계산 근거',{exact:true}).click();await page.getByText('1번 홀 · 0건',{exact:true}).click()
 await expect(page.getByRole('region',{name:'1번 홀 선수별 계산'})).toContainText('선수 1')
})
test('mobile menu closes on Escape and outside click; controls fit narrow and short views',async({page})=>{
 await page.setViewportSize({width:320,height:568});await start(page)
 const summary=page.locator('.route-menu summary');await summary.click();await page.keyboard.press('Escape');await expect(summary).toBeFocused();await expect(page.locator('.route-menu')).not.toHaveAttribute('open','')
 await summary.click();await page.getByRole('heading',{name:'실시간 스코어카드',exact:true}).click();await expect(page.locator('.route-menu')).not.toHaveAttribute('open','')
 const size=await page.getByRole('button',{name:'선수 1 파로 입력'}).boundingBox();expect(size!.width).toBeGreaterThanOrEqual(44);expect(size!.height).toBeGreaterThanOrEqual(44)
 const bounds=await page.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth}));expect(bounds.width).toBeLessThanOrEqual(bounds.viewport)
 await expect(page.locator('.page-cta')).toHaveCSS('position','sticky')
})
test('basic calculation basis is visible and irrelevant skins options stay hidden',async({page})=>{
 await page.goto('/#/builder');await expect(page.getByLabel('선핸디 기준')).toBeVisible();await page.getByRole('button',{name:'고급 설정',exact:true}).click();await expect(page.getByLabel('스킨스 동점')).toHaveCount(0)
 await page.getByRole('button',{name:'간편 설정',exact:true}).click();await page.getByLabel('추가할 게임').selectOption('skins');await page.getByRole('button',{name:'게임 추가',exact:true}).click();await page.getByRole('button',{name:'고급 설정',exact:true}).click();await page.getByText('스킨스 동점·이월',{exact:true}).click();await expect(page.getByLabel('스킨스 동점')).toHaveValue('carry')
})

test('undo clears native validation after an invalid draft',async({page})=>{
 await start(page);const input=page.getByLabel('선수 1 타수',{exact:true});await input.fill('+1');await input.press('Enter');await expect(input).toHaveValue('+1');await input.fill('abc');await page.getByRole('button',{name:'직전 입력 복구',exact:true}).click();await expect(input).toHaveValue('E');await expect(input).not.toHaveAttribute('aria-invalid','true');expect(await input.evaluate((el:HTMLInputElement)=>el.validity.valid)).toBe(true);await page.getByRole('button',{name:'저장하고 다음 홀',exact:true}).click();await expect(page.getByRole('heading',{name:'02번 홀',exact:true})).toBeVisible()
})

test('failed stepper write remains unsaved until an explicit edit retries it',async({page})=>{
 await start(page)
 await page.evaluate(()=>{const put=IDBObjectStore.prototype.put;let fail=true;IDBObjectStore.prototype.put=function(...args:Parameters<IDBObjectStore['put']>){const result=put.apply(this,args);if(fail&&this.name==='library'){fail=false;this.transaction.abort()}return result}})
 await page.getByRole('button',{name:'선수 1 한 타 늘리기',exact:true}).click()
 const input=page.getByLabel('선수 1 타수',{exact:true}),row=page.locator('.score-row').first()
 await expect(row).toContainText('타수 저장에 실패');await expect(input).toHaveAttribute('data-dirty','true')
 await input.focus();await input.press('Tab');expect(await input.evaluate((el:HTMLInputElement)=>el.validity.valid)).toBe(false)
 await input.fill('+1');await input.press('Enter');await expect(row).toContainText('저장됨');await expect(row.locator('.score-error')).toHaveCount(0)
})
