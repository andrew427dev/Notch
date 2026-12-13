import {expect,test,type Page} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {readFileSync} from 'node:fs'

const deployed=JSON.parse(readFileSync('docs/releases/v021-notch-040.json','utf8'))
const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})
async function exportFile(page:Page,origin:string) {
  await page.goto(origin+'/#/backup')
  const file=page.waitForEvent('download')
  await button(page,'백업 내려받기').click()
  return readFile(await (await file).path())
}

test('a settled quick round from the fixed 0.4.0 origin survives two preview imports, reload and repricing',async({page,baseURL})=>{
  const old=new URL(deployed.fixedDeploymentUrl).origin
  const preview=new URL(baseURL!).origin
  expect(preview).toMatch(/^https:\/\/[0-9a-f]{8}\.notch-ave\.pages\.dev$/)
  expect(preview).not.toBe(old)
  await page.goto(old)
  await button(page,'3홀').click()
  await page.getByLabel('참가 인원',{exact:true}).selectOption('2')
  for(const name of ['3홀 시작','1번 홀 저장하고 다음 홀','A 한 타 줄이기','2번 홀 저장하고 다음 홀','저장하고 결과 보기','결과 확정'])await button(page,name).click()
  await expect(button(page,'정정 사본 만들기')).toBeVisible()
  const oldFile=await exportFile(page,old)
  const data=JSON.parse(oldFile.toString()).data
  expect(data.rounds).toHaveLength(1)
  expect(data.rounds[0].final.totals).toEqual([7000,-7000])
  const empty=JSON.parse((await exportFile(page,preview)).toString()).data
  expect(empty.rounds).toEqual([])
  const select=async()=>page.locator('input[type=file]').setInputFiles({name:'previous-version.json',mimeType:'application/json',buffer:oldFile})
  await select()
  await button(page,'병합 확인').click()
  await expect(page.locator('.restore-preview')).toHaveCount(0)
  await page.reload()
  await select()
  await expect(button(page,'병합 확인')).toBeDisabled()
  await expect(page.locator('.restore-preview')).toContainText('이미 같은 기록입니다.')
  const ledger=preview+'/#/result/'+data.rounds[0].id
  await page.goto(ledger)
  const total=page.locator('.qr-total').first()
  await expect(total).toContainText('+7,000원')
  await button(page,'정산 금액 정정').click()
  await page.getByRole('dialog').getByLabel('버디 보너스',{exact:true}).fill('10000')
  await button(page,'금액 정정 사본 만들기').click()
  await expect(total).toContainText('+12,000원')
  await page.reload()
  await expect(total).toContainText('+12,000원')
  const copy=JSON.parse((await exportFile(page,preview)).toString()).data
  expect(copy.rounds).toHaveLength(2)
  expect(copy.rounds[0]).toEqual(data.rounds[0])
  expect(copy.rounds[1].previous).toBe(data.rounds[0].id)
  expect(copy.rounds[1].scores).toEqual(data.rounds[0].scores)
  expect(copy.rounds[1].quick.birdie).toBe(10000)
})
