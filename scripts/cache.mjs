import {readdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const files=(await readdir('dist',{recursive:true,withFileTypes:true})).filter(f=>f.isFile()&&f.name!=='sw.js').map(f=>(f.parentPath+'/'+f.name).replace(/^dist/,'')).sort()
const hash=createHash('sha256')
for(const file of files){const bytes=await readFile('dist'+file);if(bytes.length>25*1024*1024)throw Error(file+' exceeds Pages asset limit');hash.update(file).update(bytes)}
const version='golf-ledger-'+hash.digest('hex').slice(0,16)
await writeFile('dist/sw.js',`const cacheName=${JSON.stringify(version)}, files=${JSON.stringify(files)};
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('golf-ledger-')&&key!==cacheName)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
e.respondWith((async()=>{const c=await caches.open(cacheName);return (await c.match(e.request.mode==='navigate'?'/index.html':e.request))||fetch(e.request)})())});`)
console.log(version,files.length,'offline assets')
