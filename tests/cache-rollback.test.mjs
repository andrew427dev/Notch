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

function startWorker(source, caches) {
  const handlers = new Map()
  runInNewContext(source, {
    caches, URL, Response,
    Request: class extends Request { constructor(path, init) { super(new URL(path, origin), init) } },
    location: new URL(origin), fetch: async () => { throw Error('Offline') },
    self: {clients:{claim:async()=>{}}, skipWaiting:async()=>{}, addEventListener:(type, handler)=>handlers.set(type, handler)}
  })
  const lifecycle = type => new Promise((resolve,reject) => handlers.get(type)({waitUntil: p => p.then(resolve,reject)}))
  return {
    async activate() { await lifecycle('install'); await lifecycle('activate') },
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
    for (const id of ['A','B','A','C','D']) await startWorker(workers[id],caches).activate()
    // The active D worker can be terminated between fetches. Metadata must
    // restore its actual predecessors (C then A); B should have been pruned.
    const active = startWorker(workers.D,caches)
    for (const previous of ['C','A']) {
      const path = '/assets/' + previous + '.js'
      assert.equal(await (await active.fetch(path)).text(), origin + path)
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
    const previous = startWorker(await buildWorker(directory,'before'),caches)
    await previous.activate()
    const active = startWorker(await buildWorker(directory,'after'),caches)
    await active.activate()
    for (const path of ['/assets/after.js','/assets/before.js']) {
      assert.equal(await (await active.fetch(path)).text(), origin + path)
    }
    await assert.rejects(active.fetch('/assets/after.js?other'), /Offline/)
    await assert.rejects(active.fetch('/unknown'), /Offline/)
  } finally { await rm(directory,{recursive:true,force:true}) }
})
