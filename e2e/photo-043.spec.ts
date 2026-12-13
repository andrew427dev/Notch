import {expect,test,type Page} from '@playwright/test'

const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})

test('won photo review explains why net import is unavailable in every layout',async({page})=>{
  await page.goto('/')
  await button(page,'사진 교정 시작').click()
  await button(page,'간편 경기 · 원화').click()
  await button(page,'18홀').click()
  await button(page,'18홀 시작 · 사진 교정').click()
  const png=await page.evaluate(()=>document.createElement('canvas').toDataURL().split(',')[1])
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles({name:'quick.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
  await page.getByText('1 · quick.png',{exact:true}).click()
  const notation=page.getByLabel('원본 점수 표기',{exact:true})
  for(const layout of ['grid','personal','auto']){
    await page.getByLabel('카드 양식',{exact:true}).selectOption(layout)
    await expect(notation.locator('option[value="net"]')).toBeDisabled()
    await expect(notation).toHaveAccessibleDescription(/간편 경기.*네트/)
  }
  await notation.selectOption('relative')
  await expect(button(page,'점수 후보 읽기')).toBeEnabled()
})

test('point-game grids compare net and relative totals in their original notation',async({page})=>{
  await page.goto('/#/setup')
  await page.getByLabel('코스 이름').fill('사진 합계 검사')
  await button(page,'라운드 시작').click()
  await button(page,'사진에서 가져오기').click()
  for(const notation of ['net','relative']){
    const png=await page.evaluate(mode=>{
      const canvas=document.createElement('canvas')
      canvas.width=1001;canvas.height=161
      const ctx=canvas.getContext('2d')!
      ctx.fillStyle='white';ctx.fillRect(0,0,1001,161)
      ctx.fillStyle='black';ctx.font='40px Arial'
      for(let x=0;x<=1000;x+=100)ctx.fillRect(x,0,1,161)
      for(let y=0;y<=160;y+=80)ctx.fillRect(0,y,1001,1)
      for(let row=0;row<2;row++){
        for(let col=0;col<9;col++)ctx.fillText(mode==='relative'?'E':'5',100*col+37,80*row+55)
        ctx.fillText('9',937,80*row+55)
      }
      return canvas.toDataURL().split(',')[1]
    },notation)
    await page.getByLabel('스코어카드 사진 여러 장').setInputFiles({name:'sum.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
    await page.getByText('1 · sum.png',{exact:true}).click()
    await page.getByLabel('원본 점수 표기',{exact:true}).selectOption(notation)
    await page.getByText('인식 영역·고급 매핑',{exact:true}).click()
    await page.getByLabel('표 열 수',{exact:true}).fill('10')
    await page.getByLabel('마지막 열은 합계 · 타수와 대조').check()
    await button(page,'점수 후보 읽기').click()
    await expect(page.getByRole('region',{name:'사진 판독 주의'})).toContainText('합계와 대조하지 못한 구간이 2개')
    await expect(page.getByText('셀 합 '+(notation==='net'?45:0)+' / 사진 9')).toHaveCount(2)
    await button(page,'선택한 사진 제거').click()
  }
})
