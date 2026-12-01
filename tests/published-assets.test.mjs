import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {verifyPublishedAssets} from '../scripts/verify-published-assets.mjs'

const body={'index.html':'<!doctype html><title>Notch</title><script type="module" src="/assets/app.js"></script>','sw.js':'const cacheName="golf-ledger-test", files=["/","/assets/app.js"];','assets/app.js':'console.log("Notch")'}
const headers={'content-security-policy':"default-src 'self'",'x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY'}
const release={release:'v015-http-fixture',source:'a'.repeat(40),version:'0.2.0',appUrl:'https://notch.example/',deployment:'https://notch.example/',cacheVersion:'golf-ledger-test',securityHeaders:headers,assets:Object.fromEntries(Object.entries(body).map(([p,b])=>[p,createHash('sha256').update(b).digest('hex')]))}
function fixture(change=()=>({})){
 const calls=[]
 return {calls,fetcher:async(url,options)=>{
  calls.push(url);assert.equal(options.redirect,'error');assert.equal(options.cache,'no-store')
  const path=new URL(url).pathname.slice(1)||'index.html',patch=change(path)
  return new Response(patch.body??body[path],{status:patch.status??200,headers:{...headers,'content-type':path.endsWith('.html')?'text/html; charset=utf-8':'application/javascript',...patch.headers}})
 }}
}
test('public asset verification checks every byte and deduplicates the same production origin',async()=>{
 const f=fixture();const result=await verifyPublishedAssets(release,f)
 assert.deepEqual(f.calls,['https://notch.example/','https://notch.example/sw.js','https://notch.example/assets/app.js'])
 assert.equal(result.origins.length,1);assert.equal(result.origins[0].assets.length,3)
})
test('a fixed deployment is checked even when the two other release fields refer to the production origin',async()=>{
 const fixed='https://fixed.notch.example'
 const manifest={...release,fixedDeploymentUrl:fixed+'/'}, f=fixture()
 const result=await verifyPublishedAssets(manifest,f)
 assert.deepEqual(result.origins.map(o=>o.origin),['https://notch.example',fixed])
 assert.deepEqual(f.calls.filter(url=>new URL(url).origin===fixed),[fixed+'/',fixed+'/sw.js',fixed+'/assets/app.js'])
 const bad=fixture(p=>p==='assets/app.js'?{body:'stale deployment'}:{})
 await assert.rejects(verifyPublishedAssets(manifest,{fetcher:(url,options)=>(new URL(url).origin===fixed?bad:f).fetcher(url,options)}),/SHA-256 mismatch/)
})
test('an old or corrupted JS asset fails even with a successful HTTP response',async()=>{
 await assert.rejects(verifyPublishedAssets(release,fixture(p=>p==='assets/app.js'?{body:'old build'}:{})),/SHA-256 mismatch: assets\/app.js/)
})
test('matching bytes cannot conceal a wrong MIME type, missing header or wrong SW version',async()=>{
 await assert.rejects(verifyPublishedAssets(release,fixture(p=>p==='assets/app.js'?{headers:{'content-type':'text/html'}}:{})),/Unexpected MIME/)
 await assert.rejects(verifyPublishedAssets(release,fixture(p=>p==='index.html'?{headers:{'x-frame-options':'SAMEORIGIN'}}:{})),/Security header differs/)
 await assert.rejects(verifyPublishedAssets({...release,cacheVersion:'wrong'},fixture()),/Unexpected service worker cache version/)
})
test('HTTP and connection failures do not pass as skipped assets',async()=>{
 await assert.rejects(verifyPublishedAssets(release,fixture(p=>p==='sw.js'?{status:404}:{})),/sw.js HTTP 404/)
 await assert.rejects(verifyPublishedAssets(release,{fetcher:async()=>{throw Error('DNS unavailable')}}),/Could not fetch/)
})
test('empty, redirected-address and nonpublic manifests fail before making a request',async()=>{
 let called=false;const fetcher=async()=>{called=true;throw Error('must not fetch')}
 for(const invalid of [{...release,assets:{}},{...release,appUrl:'http://notch.example/'},{...release,securityHeaders:{}},{...release,assets:{...release.assets,'../secret':'a'.repeat(64)}},{...release,assets:{...release.assets,_headers:'b'.repeat(64)}}])await assert.rejects(verifyPublishedAssets(invalid,{fetcher}))
 assert.equal(called,false)
})
test('MIME parameters or lookalike media types cannot masquerade as executable JavaScript',async()=>{
 for(const mime of ['application/not-javascript','text/plain; note=javascript','application/javascript-extra']){
  await assert.rejects(verifyPublishedAssets(release,fixture(p=>p.endsWith('.js')?{headers:{'content-type':mime}}:{})),/Unexpected MIME/)
 }
 for(const mime of ['text/javascript; charset=utf-8','Application/JavaScript; charset=UTF-8'])await verifyPublishedAssets(release,fixture(p=>p.endsWith('.js')?{headers:{'content-type':mime}}:{}))
})
test('a release cannot omit a file referenced by its HTML or service worker',async()=>{
 const incomplete=structuredClone(release);delete incomplete.assets['assets/app.js']
 await assert.rejects(verifyPublishedAssets(incomplete,fixture()),/Unlisted asset/)
 const changed={...body,'index.html':body['index.html']+'<link rel="stylesheet" href="/assets/missing.css">'}
 const bad={...release,assets:{...release.assets,'index.html':createHash('sha256').update(changed['index.html']).digest('hex')}}
 await assert.rejects(verifyPublishedAssets(bad,fixture(p=>p==='index.html'?{body:changed[p]}:{})),/Unlisted asset.*missing.css/)
})
