import {chromium,webkit} from 'playwright'
import {networkGate} from './verify-network.mjs'
import {latestRelease,releaseOrigins} from './release.mjs'

const {release}=latestRelease()
const origins=releaseOrigins(release)
const engine={chromium,webkit}[process.argv[2]]
if(!engine)throw Error('Select chromium or webkit for the published offline check')
const gate=engine===webkit ? await networkGate(origins) : null
const failures=[]
try {
  const browser=await engine.launch(gate ? {proxy:{server:gate.url}} : {})
  try {
    for(const address of origins){
      gate?.resume()
      const live=await browser.newContext({serviceWorkers:'allow'})
      try {
        const app=await live.newPage()
        await app.goto(address)
        await app.waitForFunction(()=>Boolean(navigator.serviceWorker.controller))
        await app.reload({waitUntil:'domcontentloaded'})
        await app.getByRole('heading',{name:'나의 라운드'}).waitFor()
        const cacheNames=await app.evaluate(()=>caches.keys())
        if(!cacheNames.includes(release.cacheVersion))throw Error('Expected offline cache not active')
        if(gate)gate.disconnect()
        else await live.setOffline(true)
        const disconnected=await app.evaluate(async()=>{
          try{await fetch('/?offline-probe='+Date.now(),{cache:'no-store'});return false}
          catch{return true}
        })
        if(!disconnected)throw Error('Network is reachable during the offline check')
        await app.reload({waitUntil:'domcontentloaded'})
        await app.getByRole('heading',{name:'나의 라운드'}).waitFor()
        await app.getByRole('button',{name:/^(새 라운드|고급 경기 · 포인트)$/}).click()
        await app.getByRole('heading',{name:'새 라운드',exact:true}).waitFor()
        console.log('Returning and offline visits passed',engine.name(),address)
      } catch(error) {
        console.error('Offline check failed',engine.name(),address,error)
        failures.push(address)
      } finally {await live.close()}
    }
  } finally {await browser.close()}
} finally {await gate?.close()}
if(failures.length)throw Error('Failed offline checks for '+failures.join(', '))
