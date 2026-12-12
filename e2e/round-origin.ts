import {test as base} from '@playwright/test'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import type {AddressInfo} from 'node:net'
// A disconnected origin tests a real browser cache path in both engines.
export const test=base.extend<{origin:{url:string,available:boolean,legacy:boolean}}>({
  origin:async({},use)=>{
    const state={url:'',available:true,legacy:false}
    const server=createServer(async(req,res)=>{
      if(!state.available){req.socket.destroy();return}
      const path=new URL(req.url!,'http://localhost').pathname;
      // Match the canonical index redirect used by Cloudflare Pages.
      if(path==='/index.html'){res.writeHead(308,{Location:'/'}).end();return}
      if(!/^\/(?:assets\/[a-zA-Z0-9_.-]+|(?:index\.html|sw\.js|manifest\.webmanifest|notch\.svg|icon-[0-9]+\.png)?)$/.test(path)){res.writeHead(404).end();return}
      try{const file=path==='/'?'/index.html':path;
        const mime:Record<string,string>={js:'application/javascript',css:'text/css',png:'image/png',svg:'image/svg+xml',html:'text/html',webmanifest:'application/manifest+json'}
        let bytes=await readFile('dist'+file)
        if(state.legacy && file==='/index.html')bytes=Buffer.from(bytes.toString().replace('<head>','<head><meta name="build-generation" content="legacy">'))
        if(state.legacy && file==='/sw.js')bytes=Buffer.from(`
          self.addEventListener('install',e=>e.waitUntil(caches.open('golf-ledger-legacy').then(c=>c.add('/'))))
          self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
          self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith(caches.open('golf-ledger-legacy').then(c=>c.match('/')))})
        `)
        res.writeHead(200,{'Content-Type':mime[file.split('.').at(-1)!],'Cache-Control':'no-store'}).end(bytes)
      }catch{res.writeHead(404).end()}
    })
    await new Promise<void>(ok=>server.listen(0,'127.0.0.1',ok))
    state.url='http://127.0.0.1:'+(server.address() as AddressInfo).port
    try{await use(state)}finally{server.closeAllConnections();await new Promise<void>(ok=>server.close(()=>ok()))}
  }
})
