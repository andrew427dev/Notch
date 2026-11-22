import {readdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const files=(await readdir('dist',{recursive:true,withFileTypes:true})).filter(f=>f.isFile()&&f.name!=='sw.js').map(f=>(f.parentPath+'/'+f.name).replace(/^dist/,'')).sort()
// Version the navigation cache key as well as the bytes stored under it.
const hash=createHash('sha256').update('navigation-shell:root-v1')
for(const file of files){const bytes=await readFile('dist'+file);if(bytes.length>25*1024*1024)throw Error(file+' exceeds Pages asset limit');hash.update(file).update(bytes)}
const version='golf-ledger-'+hash.digest('hex').slice(0,16)
// Pages redirects /index.html to /. Cache the directly served response for navigations.
const precache=files.map(path=>path==='/index.html' ? '/' : path)
await writeFile('dist/sw.js',`const cacheName=${JSON.stringify(version)}, files=${JSON.stringify(precache)};
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('golf-ledger-')&&key!==cacheName)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
e.respondWith((async()=>{const c=await caches.open(cacheName);return (await c.match(e.request.mode==='navigate'?'/':e.request))||fetch(e.request)})())});`)
console.log(version,files.length,'offline assets')
