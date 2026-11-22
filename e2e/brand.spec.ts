import {expect, test} from '@playwright/test'

test('launch identity, reduced motion, theme and installed PWA metadata', async ({page, request}) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.addInitScript(() => localStorage.setItem('golf-theme','dark'))
  // Hold the application bundle so the first HTML paint can be inspected.
  let resume!: () => void
  const gate = new Promise<void>(resolve => { resume = resolve })
  await page.route(/\/assets\/.*\.js$/, async route => { await gate; await route.continue() })
  await page.goto('/', {waitUntil:'commit'})
  try {
    const splash = page.getByRole('status', {name:'노치 시작 중'})
    await expect(splash).toBeVisible()
    await expect(splash).toHaveCSS('background-color','rgb(24, 46, 65)')
    expect(await splash.locator('.glyph').evaluate(node => getComputedStyle(node,'::after').animationName)).toBe('none')
  } finally { resume() }
  await expect(page.locator('#launch')).toHaveCount(0)
  await expect(page.getByRole('link',{name:'Notch 홈'})).toBeVisible()
  await expect(page).toHaveTitle(/Notch/)
  const manifest = await (await request.get('/manifest.webmanifest')).json()
  expect(manifest.short_name).toBe('Notch')
  expect(manifest.id).toBe('/')
  for (const icon of ['/notch.svg','/icon-180.png',...manifest.icons.map((item:{src:string})=>item.src)]) {
    expect((await request.get(icon)).ok()).toBeTruthy()
  }
})
