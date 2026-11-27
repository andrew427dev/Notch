import {readdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const files=(await readdir('dist',{recursive:true,withFileTypes:true})).filter(f=>f.isFile()&&f.name!=='sw.js').map(f=>(f.parentPath+'/'+f.name).replace(/^dist/,'')).sort()
// Version the navigation cache key as well as the bytes stored under it.
const hash=createHash('sha256').update('navigation-shell:upgrade-v2')
for(const file of files){const bytes=await readFile('dist'+file);if(bytes.length>25*1024*1024)throw Error(file+' exceeds Pages asset limit');hash.update(file).update(bytes)}
const version='golf-ledger-'+hash.digest('hex').slice(0,16)
// Pages redirects /index.html to /. Cache the directly served response for navigations.
// Pages consumes config files; fetching /_headers would break SW installation.
const precache=files.filter(path=>!['/_headers','/_redirects'].includes(path)).map(path=>path==='/index.html' ? '/' : path)
await writeFile('dist/sw.js',`const cacheName=${JSON.stringify(version)}, files=${JSON.stringify(precache)};
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(files.map(path => new Request(path, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Keep the preceding build's assets for tabs with an unfinished edit.
    const older = (await caches.keys()).filter(key => key.startsWith('golf-ledger-') && key !== cacheName);
    await Promise.all(older.slice(0, -1).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const hit = await cache.match(request.mode === 'navigate' ? '/' : request);
    if (hit) return hit;
    if (url.pathname.startsWith('/assets/')) {
      const previous = (await caches.keys()).find(key => key.startsWith('golf-ledger-') && key !== cacheName);
      if (previous) {
        const asset = await (await caches.open(previous)).match(request);
        if (asset) return asset;
      }
    }
    return fetch(request);
  })());
});`)
console.log(version,precache.length,'offline assets')
