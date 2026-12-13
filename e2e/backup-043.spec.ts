import {expect,test} from '@playwright/test'

test('backups warn about plaintext and a damaged replacement cannot reuse a valid preview',async({page})=>{
  await page.goto('/#/backup')
  await expect(page.getByText(/백업은 암호화되지 않습니다/)).toContainText('참가자 이름')
  const load=(name:string,buffer:Buffer)=>page.locator('input[type=file]').setInputFiles({name,mimeType:'application/json',buffer})
  const ok='{"format":"golf-ledger","schemaVersion":1,"data":{"version":1,"revision":0,"presets":[],"rounds":[]}}'
  const preview=page.locator('.restore-preview')
  for(const [name,data,warning] of [
    ['duplicate.json',Buffer.from(ok.replace('"rounds"','"rounds":[],"rou\\u006eds"')),/중복된 항목 이름/],
    ['encoding.json',Buffer.concat([Buffer.from('{"title":"'),Buffer.from([0xff]),Buffer.from('",'+ok.slice(1))]),/UTF-8 인코딩/]
  ] as const){
    await load('example.json',Buffer.from(ok))
    await page.getByLabel('복원 방식').selectOption('replace')
    await expect(preview).toContainText('현재 보관함')
    await expect(preview).toContainText('파일 내용')
    await load(name,data)
    await expect(page.getByText(warning).first()).toBeVisible()
    await expect(preview).toHaveCount(0)
    await expect(page.getByRole('button',{name:'현재 기록 전체 교체 확인'})).toHaveCount(0)
  }
})
