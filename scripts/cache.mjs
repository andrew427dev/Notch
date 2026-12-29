import {readdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
function mediaTypes(path){
  if(path.endsWith('.js'))return ['text/javascript','application/javascript']
  if(path.endsWith('.css'))return ['text/css']
  if(path.endsWith('.svg'))return ['image/svg+xml']
  if(path.endsWith('.png'))return ['image/png']
  if(path.endsWith('.html'))return ['text/html']
  if(path.endsWith('.webmanifest'))return ['application/manifest+json','application/json']
  throw Error('Unknown asset type: '+path)
}
const files=(await readdir('dist',{recursive:true,withFileTypes:true})).filter(f=>f.isFile()&&f.name!=='sw.js').map(f=>(f.parentPath+'/'+f.name).replace(/^dist/,'')).sort()
// Version the navigation cache key as well as the bytes stored under it.
const hash=createHash('sha256').update(await readFile(new URL(import.meta.url)))
const expected={}
for(const file of files){
  const bytes=await readFile('dist'+file)
  if(bytes.length>25*1024*1024)throw Error(file+' exceeds Pages asset limit')
  hash.update(file).update(bytes)
  // Pages consumes its config and redirects /index.html to the root.
  if(!['/_headers','/_redirects'].includes(file)){
    expected[file==='/index.html'?'/':file]={types:mediaTypes(file),sha256:createHash('sha256').update(bytes).digest('hex')}
  }
}
const version='golf-ledger-'+hash.update(JSON.stringify(expected)).digest('hex').slice(0,16)
const precache=Object.keys(expected)
const modules=precache.filter(path=>path.startsWith('/assets/')&&path.endsWith('.js'))
const entry=modules.find(path=>path.startsWith('/assets/index-'))??(modules.length===1?modules[0]:undefined)
await writeFile('dist/sw.js',`const cacheName=${JSON.stringify(version)}, files=${JSON.stringify(precache)};
const expected=${JSON.stringify(expected)};
const entry=${JSON.stringify(entry)};
const metadataCache = 'notch-worker-activation';
const activationKey = '/.notch-sw-activation';
let fallbackState;
async function activationState() {
  const metadata = await caches.open(metadataCache);
  const entry = await metadata.match(activationKey);
  if (!entry) return {};
  try {
    const state = await entry.json();
    return Array.isArray(state?.previous) ? state : {};
  } catch { return {}; }
}
async function valid(path, response, manifest=expected) {
  if (!response || response.status !== 200 || response.redirected) return false;
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  const record = manifest[path];
  if (!record?.types.includes(type)) return false;
  try {
    const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('') === record.sha256;
  } catch { return false; }
}
async function download(path) {
  const response = await fetch(new Request(path, {cache: 'reload', redirect: 'error'}));
  if (!await valid(path, response)) throw Error('Invalid offline asset: ' + path);
  return response;
}
// Module requests can carry a different Origin header than the installation
// request. Only ignore Vary for known immutable bytes verified by this worker.
async function verifiedHit(cache, path) {
  const hit = await cache.match(path, {ignoreVary:true});
  return await valid(path, hit) ? hit : undefined;
}
async function missing(cache) {
  const hits = await Promise.all(files.map(path => verifiedHit(cache, path)));
  return files.filter((_,i) => !hits[i]);
}
async function store(paths) {
  // A 200 SPA fallback, stale mixed deployment or redirect must never replace
  // even one file in an existing cache during a rollback.
  const responses = await Promise.all(paths.map(download));
  const cache = await caches.open(cacheName);
  await Promise.all(paths.map((path,i) => cache.put(path, responses[i])));
  return cache;
}
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await store(files);
    if ((await missing(cache)).length) throw Error('Incomplete offline cache');
    await self.skipWaiting();
  })());
});
self.addEventListener('message', event => {
  const type = event.data?.type;
  const port = event.ports[0];
  if (!port || event.source?.type !== 'window' || !['notch-offline-check','notch-offline-repair'].includes(type)) return;
  event.waitUntil((async () => {
    let ready = false;
    try {
      const cache = await caches.open(cacheName);
      const paths = await missing(cache);
      ready = paths.length === 0;
      if (!ready && type === 'notch-offline-repair') {
        await store(paths);
        ready = (await missing(cache)).length === 0;
      }
    } catch { /* Storage or network unavailable. Never report an unverified cache as ready. */ }
    port.postMessage({ready, entry, cacheName});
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
    const fallbackNames = [...new Set([...candidates, ...older.slice().reverse()])]
      .filter(name => older.includes(name)).slice(0, 2);
    const metadata = await caches.open(metadataCache);
    const manifests = {[cacheName]:expected};
    for (const previous of fallbackNames) {
      if (state.manifests?.[previous]) manifests[previous] = state.manifests[previous];
    }
    fallbackState = {active:cacheName, previous:fallbackNames, manifests};
    await metadata.put(activationKey, new Response(JSON.stringify(fallbackState)));
    await Promise.all(older.filter(name => !fallbackNames.includes(name)).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  event.respondWith((async () => {
    const path = request.mode === 'navigate' ? '/' : url.search ? null : url.pathname;
    if (path && Object.hasOwn(expected, path)) {
      // A corrupt or evicted entry must not strand the startup screen while
      // online. Serve only verified bytes, even when storage is unavailable.
      const cache = await caches.open(cacheName).catch(() => null);
      const hit = cache && await verifiedHit(cache, path).catch(() => undefined);
      if (hit) return hit;
      const response = await download(path);
      if (cache) await cache.put(path, response.clone()).catch(() => {});
      return response;
    }
    if (url.pathname.startsWith('/assets/')) {
      fallbackState ??= await activationState();
      for (const previous of fallbackState.previous || []) {
        const asset = await caches.match(request, {cacheName: previous, ignoreVary:true});
        if (!asset || asset.status !== 200 || asset.redirected) continue;
        const manifest = fallbackState.manifests?.[previous];
        if (manifest) {
          if (path && await valid(path, asset, manifest)) return asset;
        } else {
          // Older releases have no digest table. A missing script must never
          // be satisfied by the server's successful HTML fallback.
          const type = asset.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
          if (url.pathname.endsWith('.js') && ['text/javascript','application/javascript'].includes(type)) return asset;
          if (url.pathname.endsWith('.css') && type === 'text/css') return asset;
        }
      }
    }
    return fetch(request);
  })());
});`)
console.log(version,precache.length,'offline assets')
