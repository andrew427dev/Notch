import {expect, test} from '@playwright/test'

for (const theme of ['light','dark'] as const) {
test(`birdie launch artwork and installed identity in ${theme} mode`, async ({page, request}) => {
  const dark = theme === 'dark'
  await page.emulateMedia({reducedMotion:dark?'reduce':'no-preference'})
  await page.addInitScript(value => localStorage.setItem('golf-theme',value), theme)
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
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', dark?'#141625':'#F6F6FD')
  const manifest = await (await request.get('/manifest.webmanifest')).json()
  expect(manifest.short_name).toBe('Notch')
  expect(manifest.id).toBe('/')
  expect(manifest.background_color).toBe('#141625')
  for (const icon of ['/notch.svg','/icon-180.png',...manifest.icons.map((item:{src:string})=>item.src)]) {
    expect((await request.get(icon)).ok()).toBeTruthy()
  }
})
}
