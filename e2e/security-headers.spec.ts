import {test,expect} from '@playwright/test'

test('production policy blocks inline script while same-origin app and offline assets load',async({page})=>{
  const response=await page.goto('/')
  const headers=response!.headers()
  expect(headers['content-security-policy']).toContain("script-src 'self'")
  expect(headers['content-security-policy']).toContain("worker-src 'self'")
  expect(headers['x-frame-options']).toBe('DENY')
  expect(headers['x-content-type-options']).toBe('nosniff')
  await expect(page.getByRole('button',{name:'고급 경기 · 포인트',exact:true})).toBeVisible()
  const blocked=await page.evaluate(()=>new Promise<boolean>(resolve=>{
    const done=(event:SecurityPolicyViolationEvent)=>{if(event.violatedDirective.startsWith('script-src')){document.removeEventListener('securitypolicyviolation',done);resolve(!(window as any).__injected)}}
    document.addEventListener('securitypolicyviolation',done)
    const script=document.createElement('script');script.textContent='window.__injected = true';document.body.append(script)
    setTimeout(()=>resolve(false),2000)
  }))
  expect(blocked).toBe(true)
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller))
  const keys=await page.evaluate(async()=>{const name=(await caches.keys()).find(name=>name.startsWith('golf-ledger-'))!;return(await(await caches.open(name)).keys()).map(r=>new URL(r.url).pathname)})
  expect(keys).not.toContain('/_headers')
  expect(keys).toContain('/')
})
