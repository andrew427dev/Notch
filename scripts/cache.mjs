import {readdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const files=(await readdir('dist',{recursive:true,withFileTypes:true})).filter(f=>f.isFile()&&f.name!=='sw.js').map(f=>(f.parentPath+'/'+f.name).replace(/^dist/,'')).sort()
// Version the navigation cache key as well as the bytes stored under it.
const hash=createHash('sha256').update(await readFile(new URL(import.meta.url)))
for(const file of files){const bytes=await readFile('dist'+file);if(bytes.length>25*1024*1024)throw Error(file+' exceeds Pages asset limit');hash.update(file).update(bytes)}
const version='golf-ledger-'+hash.digest('hex').slice(0,16)
// Pages redirects /index.html to /. Cache the directly served response for navigations.
// Pages consumes config files; fetching /_headers would break SW installation.
const precache=files.filter(path=>!['/_headers','/_redirects'].includes(path)).map(path=>path==='/index.html' ? '/' : path)
await writeFile('dist/sw.js',`const cacheName=${JSON.stringify(version)}, files=${JSON.stringify(precache)};
const metadataCache = 'notch-worker-activation';
const activationKey = '/.notch-sw-activation';
let fallbackNames;
async function activationState() {
  const metadata = await caches.open(metadataCache);
  const entry = await metadata.match(activationKey);
  return entry ? await entry.json() : {};
}
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(files.map(path => new Request(path, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const older = (await caches.keys()).filter(key => key.startsWith('golf-ledger-') && key !== cacheName);
    const state = await activationState();
    // CacheStorage order reflects creation. Rolling back can reactivate an older cache.
    const candidates = state.active === cacheName ? (state.previous || []) : [state.active, ...(state.previous || [])];
    // Workers shipped before activation tracking may roll back without updating
    // metadata. Retaining two predecessors also bridges that transition.
    fallbackNames = [...new Set([...candidates, ...older.slice().reverse()])]
      .filter(name => older.includes(name)).slice(0, 2);
    const metadata = await caches.open(metadataCache);
    await metadata.put(activationKey, new Response(JSON.stringify({active: cacheName, previous: fallbackNames})));
    await Promise.all(older.filter(name => !fallbackNames.includes(name)).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    // Module requests may carry Origin while installation fetches do not.
    // Build assets are immutable, same-origin files in a versioned cache.
    const assetPath = url.pathname.startsWith('/assets/');
    const hit = await cache.match(request.mode === 'navigate' ? '/' : request, {ignoreVary:assetPath});
    if (hit) return hit;
    if (assetPath) {
      fallbackNames ??= (await activationState()).previous || [];
      for (const previous of fallbackNames) {
        const asset = await caches.match(request, {cacheName: previous, ignoreVary:true});
        if (asset) return asset;
      }
    }
    return fetch(request);
  })());
});`)
console.log(version,precache.length,'offline assets')
