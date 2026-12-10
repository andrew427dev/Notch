import {test,expect} from '@playwright/test'
import {mkdir} from 'node:fs/promises'
import {defaults,ENGINE} from '../src/engine'

for(const width of [390,1360])test(`capture reusable configuration, result sharing and crop editing at ${width}px`,async({page},info)=>{
  await page.setViewportSize({width,height:width===390?844:900})
  await page.emulateMedia({colorScheme:width===390?'dark':'light'})
  const round={id:'design-followup',engine:ENGINE,title:'주말 모임 검토 코스',date:'2026-12-10',environment:'field',revision:0,events:[],rules:defaults(),
    players:['김나무','이바다','박하늘','최구름'].map((name,i)=>({id:'design-player-'+i,name,handicap:0})),
    holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),scores:Array.from({length:9},(_,hole)=>hole===0?[4,5,6,7]:[null,null,null,null])}
  await page.goto('/#/backup')
  await page.locator('input[type=file]').setInputFiles({name:'design-followup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'golf-ledger',schemaVersion:1,data:{version:1,revision:0,presets:[],rounds:[round]}}))})
  await page.getByRole('button',{name:'병합 확인',exact:true}).click()
  await expect(page.locator('.restore-preview')).toHaveCount(0)
  await mkdir('qa-screens',{recursive:true})
  const file=(name:string)=>`qa-screens/${info.project.name}-${width}-${name}.png`
  const assertWidth=async(stage:string)=>expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),`${stage}: document overflow at ${width}px`).toBeLessThanOrEqual(1)

  await page.goto('/#/history')
  await page.getByRole('button',{name:'이 구성으로 새 라운드',exact:true}).click()
  const dialog=page.getByRole('dialog',{name:'이 구성으로 새 라운드'})
  await expect(dialog.getByRole('region',{name:'새 라운드 구성 미리보기'})).toContainText('김나무')
  await assertWidth('reuse preview');await page.screenshot({path:file('reuse-preview')})
  await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0)

  await page.goto('/#/result/design-followup')
  await page.locator('details.result-share > summary').click()
  await expect(page.getByRole('textbox',{name:'공유할 결과 미리보기'})).toHaveValue(/정산 반영 1\/9홀/)
  await test.step(`generate the local result image at ${width}px`,async()=>{
    await page.getByRole('button',{name:'이미지 미리보기',exact:true}).click()
    await expect(page.locator('.share-image img')).toBeVisible({timeout:15_000})
  })
  await page.locator('details.result-share').scrollIntoViewIfNeeded()
  await assertWidth('result share preview');await page.screenshot({path:file('share-preview')})
  await page.locator('.share-image img').screenshot({path:file('share-image')})

  await page.goto('/#/photo/design-followup')
  const png=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=901;c.height=321
    const g=c.getContext('2d')!;g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.font='40px Arial'
    for(let i=0;i<=9;i++)g.fillRect(i*100,0,1,c.height)
    for(let i=0;i<=4;i++)g.fillRect(0,i*80,c.width,1)
    for(let p=0;p<4;p++)for(let h=0;h<9;h++)g.fillText(String(4+p),h*100+37,p*80+55)
    return c.toDataURL('image/png').split(',')[1]
  })
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles({name:'design-card.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
  await page.getByText('1 · design-card.png',{exact:true}).click()
  await page.getByText('인식 영역·고급 매핑',{exact:true}).click()
  const corner=page.getByRole('button',{name:/^왼쪽 위 꼭짓점/})
  await corner.focus();await page.keyboard.press('ArrowRight')
  await expect(page.getByLabel('왼쪽 %',{exact:true})).toHaveValue('1')
  await expect(page.locator('.crop-corner')).toHaveCount(4)
  await page.locator('.crop-preview').scrollIntoViewIfNeeded()
  await assertWidth('crop editor');await page.screenshot({path:file('crop-editor')})
})
