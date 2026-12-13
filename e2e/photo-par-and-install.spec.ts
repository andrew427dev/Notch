import {test,expect} from '@playwright/test'

test('photo conflicts include incompatible hole pars even when gross scores agree',async({page})=>{
  // Fixed OCR output isolates the review/approval behavior from digit recognition.
  await page.addInitScript(()=>{
    class FixedPhotoWorker {
      onmessage?: (event:{data:unknown})=>void
      postMessage({file}:{file:File}){
        const first=file.name==='par4.png'
        const candidate=(hole:number,seat:number,par:number)=>({
          hole,seat,par,value:5,raw:'5',confidence:1,bbox:[0,0,1,1]
        })
        queueMicrotask(()=>this.onmessage?.({data:{
          cells:[candidate(0,0,first?4:5),candidate(1,first?0:1,first?4:5),candidate(2,0,4)],
          preview:file,width:1,height:1,notes:[]
        }}))
      }
      terminate(){}
    }
    Object.defineProperty(window,'Worker',{value:FixedPhotoWorker,configurable:true})
  })
  await page.goto('/#/setup')
  await page.getByLabel('코스 이름').fill('파 충돌 확인')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await page.getByRole('button',{name:'사진에서 가져오기',exact:true}).click()
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC','base64')
  const picker=page.getByLabel('스코어카드 사진 여러 장')
  const par4={name:'par4.png',mimeType:'',buffer:png}
  const document={name:'notes.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.7 example')}
  await picker.setInputFiles([document])
  await expect(page.getByText('열 수 없는 파일 1개 제외: notes.pdf',{exact:true})).toBeVisible()
  await expect(page.getByRole('figure',{name:'대조할 사진 원본'})).toHaveCount(0)
  await picker.setInputFiles([
    document,par4,
    {name:'par5.png',mimeType:'application/octet-stream',buffer:Buffer.concat([png,Buffer.from([0])])}
  ])
  await expect(page.getByText(/열 수 없는 파일 1개 제외: notes.pdf · 사진마다/)).toBeVisible()
  await page.getByRole('button',{name:'점수 후보 읽기',exact:true}).click()
  await page.getByLabel('검토 범위',{exact:true}).selectOption('all')
  await page.getByLabel('교정 필터',{exact:true}).selectOption('conflict')
  await expect(page.getByText('확인 0/4셀 · 미확인 4셀 · 충돌 3셀',{exact:true})).toBeVisible()
  const first=page.locator('#photo-cell-0-0')
  await expect(first).toContainText('PAR 4 / PAR 5')
  await expect(page.locator('#photo-cell-1-0')).toBeVisible()
  await expect(page.locator('#photo-cell-1-1')).toBeVisible()
  await expect(page.locator('#photo-cell-2-0')).toHaveCount(0)
  await first.getByRole('button',{name:'5타 선택',exact:true}).click()
  const reviewed=test.info().project.metadata.hasPhotoReviewFixes===false?1:0
  await expect(page.getByRole('button',{name:reviewed+'셀 확인 · 스코어카드에 적용',exact:true})).toBeDisabled()
  await first.getByRole('button',{name:'par5.png 카드 전체 보기',exact:true}).click()
  await page.getByRole('button',{name:'선택한 사진 제거',exact:true}).click()
  await expect(page.getByText('확인 0/3셀 · 미확인 3셀 · 충돌 0셀',{exact:true})).toBeVisible()
  await page.getByLabel('교정 필터',{exact:true}).selectOption('all')
  await first.getByRole('button',{name:'5타 선택',exact:true}).click()
  const apply=page.getByRole('button',{name:'1셀 확인 · 스코어카드에 적용',exact:true})
  await expect(apply).toBeEnabled()
  // An invalid image and a duplicate create no new evidence. Keep the prior choice.
  await picker.setInputFiles([par4,{name:'broken.png',mimeType:'image/png',buffer:Buffer.from('text')}])
  await expect(page.getByText('열 수 없는 파일 1개 제외: broken.png · 중복 사진 1장 제외',{exact:true})).toBeVisible()
  await expect(first.getByLabel('적용할 타수 (빈칸은 건너뜀)')).toHaveValue('5')
  await expect(apply).toBeEnabled()
  await apply.click()
  await page.getByLabel('점수 표기',{exact:true}).selectOption('gross')
  await expect(page.getByLabel('선수 1 타수',{exact:true})).toHaveValue('5')
})

test('installation guide selects the mobile platform, supports switching and explains offline availability',async({page})=>{
  await page.addInitScript(()=>{
    // Simulate a browser without the API, including the application's registration check.
    Reflect.deleteProperty(Navigator.prototype,'serviceWorker')
  })
  await page.goto('/#/help')
  const android=await page.evaluate(()=>/Android/i.test(navigator.userAgent))
  const selected=page.getByRole('button',{name:android?'Android':'iPhone·iPad',exact:true})
  const alternative=page.getByRole('button',{name:android?'iPhone·iPad':'Android',exact:true})
  await expect(selected).toHaveAttribute('aria-pressed','true')
  await alternative.click()
  await expect(alternative).toHaveAttribute('aria-pressed','true')
  await page.getByText('연결·오프라인·업데이트',{exact:true}).click()
  await expect(page.getByText('이 브라우저에서는 오프라인 실행을 지원하지 않습니다.',{exact:true})).toBeVisible()
})
