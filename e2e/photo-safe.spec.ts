import {test,expect,type Page} from '@playwright/test'

async function openReview(page:Page){
  await page.setViewportSize({width:320,height:640})
  await page.addInitScript(()=>{
    class PhotoWorker {
      onmessage?: (event:{data:unknown})=>void
      postMessage({file}:{file:File}){
        const candidate=file.name==='relative.png'
          ?{seat:0,value:4,raw:'E',notation:'relative'}
          :{seat:1,value:6,raw:'6',notation:'gross',par:5}
        queueMicrotask(()=>this.onmessage?.({data:{
          cells:[{hole:0,...candidate,confidence:1,bbox:[0,0,1,1]}],
          preview:file,width:1,height:1,notes:[]
        }}))
      }
      terminate(){}
    }
    Object.defineProperty(window,'Worker',{value:PhotoWorker,configurable:true})
  })
  await page.goto('/#/setup')
  await page.getByLabel('코스 이름').fill('사진 상대타 확인')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await page.getByRole('button',{name:'사진에서 가져오기',exact:true}).click()
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC','base64')
  await page.getByLabel('스코어카드 사진 여러 장').setInputFiles([
    {name:'relative.png',mimeType:'image/png',buffer:png},
    {name:'gross.png',mimeType:'image/png',buffer:Buffer.concat([png,Buffer.from([0])])}
  ])
  await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
  await expect(page.locator('#photo-cell-0-0')).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
}

test('two digits stay editable in the pending filter and a manual match is not attributed to OCR',async({page})=>{
  await openReview(page)
  const filter=page.getByLabel('교정 필터',{exact:true})
  await filter.selectOption('pending')
  const first=page.locator('#photo-cell-0-0'),input=first.getByRole('spinbutton')
  await input.pressSequentially('10')
  await expect(input).toHaveValue('10')
  await input.press('Enter')
  await expect(first).toHaveCount(0)
  await filter.selectOption('all')
  await expect(input).toHaveValue('10')
  await input.fill('4')
  await expect(first).toContainText('선택 완료 · 4타 · 직접 입력')
  await expect(first.getByRole('button',{name:'4타 선택'})).toHaveAttribute('aria-pressed','false')
  await page.locator('#photo-cell-0-1').getByRole('button',{name:'6타 선택'}).click()
  await page.getByLabel(/홀의 파를 원본으로 변경/).check()
  await expect(input).toHaveValue('4')
})

test('a second source changing par updates an approved E in review and in the stored score',async({page})=>{
  await openReview(page)
  const first=page.locator('#photo-cell-0-0')
  await first.getByRole('button',{name:'4타 선택'}).click()
  await page.locator('#photo-cell-0-1').getByRole('button',{name:'6타 선택'}).click()
  const apply=page.getByRole('button',{name:'2셀 확인 · 스코어카드에 적용',exact:true})
  await expect(page.getByRole('button',{name:'0셀 확인 · 스코어카드에 적용',exact:true})).toBeDisabled()
  await expect(page.locator('.photo-progress')).toContainText('확인 0/2셀 · 미확인 2셀')
  const confirm=page.getByLabel(/홀의 파를 원본으로 변경/)
  await confirm.check()
  await expect(first.getByRole('spinbutton')).toHaveValue('5')
  await confirm.uncheck()
  await expect(first.getByRole('spinbutton')).toHaveValue('4')
  await confirm.check()
  await apply.click()
  await page.getByLabel('점수 표기',{exact:true}).selectOption('gross')
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('5')
  await expect(page.getByLabel('선수 2 타수',{exact:true})).toHaveValue('6')
})
