import {expect, test} from '@playwright/test'

for (const theme of ['light','dark'] as const) {
test(`birdie launch artwork and installed identity in ${theme} mode`, async ({page, request}) => {
  const dark = theme === 'dark'
  await page.emulateMedia({colorScheme:theme,reducedMotion:dark?'reduce':'no-preference'})
  await page.addInitScript(value => localStorage.setItem('golf-theme',value), dark?'light':'dark')
  // Let navigation finish before capturing the first paint on WebKit.
  // The same document boots the production bundle when the check is done.
  await page.route(/\/assets\/index-[^/]+\.js$/, route => {
    const bundle = JSON.stringify(route.request().url() + '?start')
    return route.fulfill({contentType:'application/javascript', body:
      `addEventListener("test:boot", () => import(${bundle}), {once:true})`})
  })
  await page.goto('/')
  const splash = page.getByRole('status', {name:'노치 시작 중'})
  await expect(splash).toBeVisible()
  await expect(splash.getByText('한 타 한 타, 우리만의 룰로.')).toBeVisible()
  await expect(splash).toHaveCSS('background-color',dark?'rgb(20, 22, 37)':'rgb(255, 255, 255)')
  expect(await splash.locator('.ring').evaluate(node => getComputedStyle(node).animationName)).toBe(dark?'none':'record-birdie')
  // Sample both painted colors in the real screenshot.
  await expect.poll(async () => {
    const png = await splash.locator('svg').screenshot()
    return page.evaluate(async ({png, dark}) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + png
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img,0,0)
      const data = ctx.getImageData(0,0,img.width,img.height).data
      const target = dark?[[174,182,255],[244,245,255]]:[[75,85,206],[32,35,52]]
      return target.map(([r,g,b]) => {
        let pixels = 0
        for(let i=0;i<data.length;i+=4) {
          if(Math.abs(data[i]-r)<4 && Math.abs(data[i+1]-g)<4 && Math.abs(data[i+2]-b)<4) pixels++
        }
        return pixels > 100 ? "painted" : pixels
      })
    }, {png:png.toString('base64'),dark})
  }).toEqual(['painted','painted'])
  await page.evaluate(() => window.dispatchEvent(new Event('test:boot')))
  await expect(page.locator('#launch')).toHaveCount(0)
  await expect(page.getByRole('link',{name:'Notch 홈'})).toBeVisible()
  await expect(page).toHaveTitle(/Notch/)
  await expect(page.locator('html')).toHaveCSS('background-color',dark?'rgb(20, 22, 37)':'rgb(246, 246, 253)')
  await expect(page.getByRole('combobox',{name:'화면 테마'})).toHaveCount(0)
  await expect(page.getByText('오프라인 준비됨',{exact:true})).toHaveCount(0)
  await page.emulateMedia({colorScheme:dark?'light':'dark'})
  await expect(page.locator('html')).toHaveCSS('background-color',dark?'rgb(246, 246, 253)':'rgb(20, 22, 37)')
  const manifest = await (await request.get('/manifest.webmanifest')).json()
  expect(manifest.short_name).toBe('Notch')
  expect(manifest.id).toBe('/')
  expect(manifest.background_color).toBe('#141625')
  for (const icon of ['/notch.svg','/icon-180.png',...manifest.icons.map((item:{src:string})=>item.src)]) {
    expect((await request.get(icon)).ok()).toBeTruthy()
  }
})
}

for (const [width,height] of [[320,568],[390,844],[844,390],[1360,830],[1720,1233]]) {
  test(`launch timing and home placement at ${width}x${height}`,async({page})=>{
    await page.setViewportSize({width,height})
    await page.addInitScript(()=>{
      new MutationObserver((_changes,observer)=>{
        if(document.getElementById('launch')) {
          if(!performance.getEntriesByName('splash-present').length) performance.mark('splash-present')
        } else if(performance.getEntriesByName('splash-present').length){
          performance.mark('splash-removed')
          observer.disconnect()
        }
      }).observe(document,{childList:true,subtree:true})
    })
    await page.goto('/')
    const mark=page.locator('#launch .scoreline'),caption=page.locator('#launch .purpose')
    const top=await mark.boundingBox(),bottom=await caption.boundingBox()
    expect(top).toBeTruthy();expect(bottom).toBeTruthy()
    expect(Math.abs((top!.y+bottom!.y+bottom!.height)/2-height/2)).toBeLessThan(6)
    await expect(page.locator('#launch')).toHaveCount(0)
    expect(await page.evaluate(()=>performance.measure('visible splash','splash-present','splash-removed').duration)).toBeGreaterThanOrEqual(1750)
    const boxes=await page.locator('.round-home').evaluate(home=>{
      const rect=(selector:string)=>home.querySelector(selector)!.getBoundingClientRect()
      return {over:document.documentElement.scrollWidth-innerWidth,card:rect('.round-panel').toJSON(),
        quick:rect('.home-quick').toJSON(),nav:rect('nav').height,rail:rect('aside').width,
        heading:rect('h1').top,brand:Array.from(home.querySelectorAll('.home-brand')).filter(x=>x.getBoundingClientRect().width>0).length}
    })
    expect(boxes.over).toBeLessThanOrEqual(1)
    expect(boxes.brand).toBe(1)
    expect(boxes.heading).toBeLessThan(180)
    if(width>=850){
      expect(boxes.rail).toBeGreaterThan(160)
      expect(boxes.quick.left).toBeGreaterThan(boxes.card.right)
      expect(boxes.nav).toBe(0)
    }else{
      expect(boxes.quick.top).toBeGreaterThan(boxes.card.bottom)
      expect(boxes.nav).toBeGreaterThanOrEqual(44)
    }
    await page.getByRole('button',{name:'고급 경기 · 포인트',exact:true}).click()
    await expect(page.getByRole('heading',{name:'새 라운드'})).toBeVisible()
  })
}

test('photo setup and active round home use actual saved progress',async({page})=>{
  await page.goto('/')
  await page.getByRole('button',{name:'사진 교정 시작',exact:true}).click()
  await expect(page).toHaveURL(/#\/photo$/)
  await page.getByRole('button',{name:'고급 경기 · 포인트',exact:true}).click()
  await page.getByLabel('코스 이름').fill('토요일 라운드')
  await page.getByRole('button',{name:'라운드 시작',exact:true}).click()
  await expect(page.getByRole('heading',{name:'사진 점수 교정',exact:true,level:1})).toBeVisible()
  await page.getByRole('link',{name:'Notch 홈'}).click()
  await expect(page.getByRole('heading',{name:'토요일 라운드'})).toBeVisible()
  await expect(page.getByText('0개 홀 입력 완료')).toBeVisible()
  await page.getByRole('button',{name:'1번 홀 이어서 입력'}).click()
  await expect(page.getByRole('heading',{name:'실시간 스코어카드'})).toBeVisible()
})
