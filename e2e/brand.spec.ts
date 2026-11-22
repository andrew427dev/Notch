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
  await expect(splash.getByText('골프 스코어 기록 · 모임 포인트 계산')).toBeVisible()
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

for (const [width,height] of [[320,568],[390,844],[844,390],[1440,900]]) {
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
    const bounds=await page.locator('main.home').evaluate(main=>{
      const rect=(s:string)=>main.querySelector(s)!.getBoundingClientRect()
      const nav=rect('nav')
      return {top:rect('.layout').top-rect('header').bottom,
        bottom:(nav.height?nav.top:main.getBoundingClientRect().bottom-parseFloat(getComputedStyle(main).paddingBottom))-rect('.layout').bottom,
        overflow:document.documentElement.scrollWidth-innerWidth}
    })
    expect(bounds.overflow).toBeLessThanOrEqual(1)
    if(height>=568)expect(Math.abs(bounds.top-bounds.bottom)).toBeLessThan(6)
    await page.getByRole('button',{name:'새 라운드',exact:true}).click()
    await expect(page.getByRole('heading',{name:'새 라운드'})).toBeVisible()
  })
}
