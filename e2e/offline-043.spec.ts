import {test,expect} from '@playwright/test'

test('Help verifies the controlling worker, repairs a corrupt module and detects a lost registration',async({page})=>{
  await page.goto('/#/help')
  await page.getByText('연결·오프라인·업데이트',{exact:true}).click()
  const ready=page.getByText('이 탭에서 오프라인 실행 파일을 모두 확인했습니다.',{exact:true})
  await expect(ready).toBeVisible({timeout:20000})
  const check=page.getByRole('button',{name:'오프라인 파일 다시 확인',exact:true})
  // Each test runs in an isolated, disposable browser context. Change only
  // the in-memory profile's CacheStorage, leaving the server untouched.
  const {name,src,bytes}=await page.evaluate(async()=>{
    const metadata=await caches.open('notch-worker-activation')
    const name=(await (await metadata.match('/.notch-sw-activation'))!.json()).active
    const cache=await caches.open(name)
    const src=document.querySelector<HTMLScriptElement>('script[type=module][src]')!.src
    const bytes=(await (await cache.match(src,{ignoreVary:true}))!.arrayBuffer()).byteLength
    await cache.put(src,new Response('bad',{headers:{'Content-Type':'application/javascript'}}))
    return {name,src,bytes}
  })
  await check.click()
  await page.getByRole('button',{name:'실행 파일 복구',exact:true}).click()
  await expect(ready).toBeVisible({timeout:30000})
  expect(await page.evaluate(async({name,src})=>{
    const response=await (await caches.open(name)).match(src,{ignoreVary:true})
    return (await response!.arrayBuffer()).byteLength
  },{name,src})).toEqual(bytes)
  await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).unregister()})
  await check.click()
  await expect(page.getByText(/이 탭은 아직 오프라인으로 실행할 수 없습니다/)).toBeVisible()
  await expect(ready).toHaveCount(0)
})
