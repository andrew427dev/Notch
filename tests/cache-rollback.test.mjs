import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, mkdir, readFile, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {runInNewContext} from 'node:vm'

const buildCache = fileURLToPath(new URL('../scripts/cache.mjs', import.meta.url))
const origin = 'https://notch.test'
const urlOf = request => new URL(typeof request === 'string' ? request : request.url, origin).href

async function buildWorker(directory, id) {
  const dist = join(directory, 'dist')
  await rm(dist, {recursive:true, force:true})
  await mkdir(join(dist, 'assets'), {recursive:true})
  await writeFile(join(dist, 'index.html'), '<title>' + id + '</title>')
  await writeFile(join(dist, 'assets', id + '.js'), id)
  execFileSync(process.execPath, [buildCache], {cwd:directory})
  return readFile(join(dist, 'sw.js'), 'utf8')
}

function cacheStorage(simulateVary = false) {
  const stores = new Map()
  return {
    keys: async () => [...stores.keys()],
    delete: async name => stores.delete(name),
    match: async (req, {cacheName, ...options}) => stores.get(cacheName)?.match(req, options),
    async open(name) {
      if (!stores.has(name)) {
        const entries = new Map()
        stores.set(name, {
          put: async (request, response) => entries.set(urlOf(request), response.clone()),
          match: async (request,options) => {
            if (simulateVary && urlOf(request).includes('/assets/') && !options?.ignoreVary) return undefined
            return entries.get(urlOf(request))?.clone()
          },
          addAll: async requests => {
            for (const request of requests) entries.set(urlOf(request), new Response(urlOf(request)))
          }
        })
      }
      return stores.get(name)
    }
  }
}

function asset(id,path) {
  if(path === '/')return new Response('<title>'+id+'</title>',{headers:{'Content-Type':'text/html; charset=utf-8'}})
  if(path === '/assets/'+id+'.js')return new Response(id,{headers:{'Content-Type':'text/javascript'}})
  throw Error('Offline')
}

function startWorker(source, caches, id, serve=asset) {
  const handlers = new Map()
  runInNewContext(source, {
    caches, URL, Response, crypto:globalThis.crypto,
    Request: class extends Request { constructor(path, init) { super(new URL(path, origin), init) } },
    location: new URL(origin), fetch: async request => {
      if(!id || request.cache!=='reload')throw Error('Offline')
      assert.equal(request.redirect,'error')
      return serve(id,new URL(request.url).pathname)
    },
    self: {clients:{claim:async()=>{}}, skipWaiting:async()=>{}, addEventListener:(type, handler)=>handlers.set(type, handler)}
  })
  const lifecycle = type => new Promise((resolve,reject) => handlers.get(type)({waitUntil: p => p.then(resolve,reject)}))
  return {
    async activate() { await lifecycle('install'); await lifecycle('activate') },
    audit(repair = false) {
      return new Promise((resolve,reject) => handlers.get('message')({
        source:{type:'window'},ports:[{postMessage:resolve}],waitUntil:p => p.catch(reject),
        data:{type:repair?'notch-offline-repair':'notch-offline-check'}
      }))
    },
    fetch(path) {
      return new Promise((resolve,reject) => handlers.get('fetch')({
        request:new Request(new URL(path, origin)), respondWith: p => p.then(resolve,reject)
      }))
    }
  }
}

test('offline hashed assets follow activation order through rollback and worker restart', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'notch-worker-'))
  try {
    const caches = cacheStorage()
    const workers = {}
    for (const id of ['A','B','C','D']) workers[id] = await buildWorker(directory,id)
    for (const id of ['A','B','A','C','D']) await startWorker(workers[id],caches,id).activate()
    // The active D worker can be terminated between fetches. Metadata must
    // restore its actual predecessors (C then A); B should have been pruned.
    const active = startWorker(workers.D,caches)
    for (const previous of ['C','A']) {
      const path = '/assets/' + previous + '.js'
      assert.equal(await (await active.fetch(path)).text(), previous)
    }
    await assert.rejects(active.fetch('/assets/B.js'), /Offline/)
    assert.equal((await caches.keys()).filter(name=>name.startsWith('golf-ledger-')).length, 3)
  } finally {
    await rm(directory,{recursive:true,force:true})
  }
})


test('offline scripts match versioned static files even when module requests add an Origin header', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'notch-vary-'))
  try {
    const caches = cacheStorage(true)
    const previous = startWorker(await buildWorker(directory,'before'),caches,'before')
    await previous.activate()
    const active = startWorker(await buildWorker(directory,'after'),caches,'after')
    await active.activate()
    for (const path of ['/assets/after.js','/assets/before.js']) {
      assert.equal(await (await active.fetch(path)).text(), path.slice('/assets/'.length,-3))
    }
    await assert.rejects(active.fetch('/assets/after.js?other'), /Offline/)
    await assert.rejects(active.fetch('/unknown'), /Offline/)
  } finally { await rm(directory,{recursive:true,force:true}) }
})

test('activation rejects 200 HTML fallbacks, wrong media, stale bytes and incomplete releases', async t => {
  const dir = await mkdtemp(join(tmpdir(),'notch-install-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const source = await buildWorker(dir,'current')
  const caches = cacheStorage()
  const current = startWorker(source,caches,'current')
  await current.activate()
  const update = await buildWorker(dir,'next')
  for(const [body,type,status] of [['<html/>','text/html',200],['next','text/html',200],['stale','text/javascript',200],['next','text/javascript',206]]) {
    const bad = startWorker(update,caches,'next',(id,path)=>path==='/'?asset(id,path):new Response(body,{status,headers:{'Content-Type':type}}))
    await assert.rejects(bad.activate(),/Invalid offline asset/)
    assert.equal((await current.audit()).ready,true)
    assert.equal((await caches.keys()).filter(name=>name.startsWith('golf-ledger-')).length,1)
  }
})

test('the controlling worker detects corruption, repairs only affected assets and rechecks the stored bytes', async t => {
  const dir = await mkdtemp(join(tmpdir(),'notch-repair-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const source = await buildWorker(dir,'current')
  const caches = cacheStorage(true)
  await startWorker(source,caches,'current').activate()
  const cache = await caches.open((await caches.keys()).find(key=>key.startsWith('golf-ledger-')))
  const path='/assets/current.js'
  const calls=[]
  const online=startWorker(source,caches,'current',(id,url)=>{calls.push(url);return asset(id,url)})
  const offline=startWorker(source,caches)
  await cache.put(path,asset('old','/assets/old.js'))
  assert.equal((await offline.audit()).ready,false)
  assert.equal((await offline.audit(true)).ready,false)
  await assert.rejects(offline.fetch(path),/Offline/)
  const fixed=await online.audit(true)
  assert.equal(fixed.ready,true)
  assert.equal(fixed.entry,path)
  assert.deepEqual(calls,[path])
  assert.equal(await (await offline.fetch(path)).text(),'current')
  await cache.put('/',asset('old','/'))
  assert.equal(await (await online.fetch('/')).text(),'<title>current</title>')
  assert.deepEqual(calls,[path,'/'])
  assert.equal((await offline.audit()).ready,true)
  await cache.put(path,new Response('current',{headers:{'Content-Type':'text/html'}}))
  assert.equal((await offline.audit()).ready,false)
  assert.equal(await (await online.fetch(path)).text(),'current')
  assert.equal((await offline.audit()).ready,true)
})
