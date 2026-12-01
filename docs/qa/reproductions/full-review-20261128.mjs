// Audit probes, not success criteria for the application. No network or DB writes.
// Run from repo root: node --experimental-strip-types docs/qa/reproductions/full-review-20261128.mjs
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {empty,exportBackup,parseBackup,mergeBackup} from '../../../src/records.ts'
import {defaults,ENGINE,calculate} from '../../../src/engine.ts'
import {firstMissing,readableReason} from '../../../src/ux.ts'
import {verifyPublishedAssets} from '../../../scripts/verify-published-assets.mjs'

const round=()=>({id:'safe-round',title:'감사 가상 기록',date:'2026-11-28',revision:0,events:[],engine:ENGINE,
  players:[0,1].map(i=>({id:String(i),name:'선수 '+i,handicap:0})),
  holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),
  scores:Array.from({length:9},()=>[null,null]),rules:defaults()})
const app=await readFile(new URL('../../../src/app.tsx',import.meta.url),'utf8')
// Ensure the expression below still matches the audited UI source.
assert.ok(app.includes('Math.max(0,Math.min(positions[round.id]??Math.max(0,firstMissing(round)),round.holes.length-1))'))
const positions={}
const reservedIds=[]
for(const id of ['safe-round','constructor','__proto__','toString']){
  const db=empty();db.rounds.push({...round(),id})
  const r=mergeBackup(empty(),parseBackup(exportBackup(db))).data.rounds[0]
  const h=Math.max(0,Math.min(positions[r.id]??Math.max(0,firstMissing(r)),r.holes.length-1))
  let renderError=null
  try{void r.holes[h].par}catch(error){renderError=error.message}
  reservedIds.push({id,accepted:true,h:String(h),renderError})
}
const r=round();r.rules.games[0].id='1';r.rules.games[0].unit=10;r.scores[0]=[4,5]
const entry=calculate(r).entries[0]
const reason={gameId:'1',raw:entry.reason,display:readableReason(entry.reason,r.rules),points:entry.points}

const bodies={
  'index.html':'<!doctype html><script type="module" src="/assets/app.js"></script>',
  'sw.js':'const cacheName="golf-ledger-audit", files=["/","/assets/app.js"];',
  'assets/app.js':'console.log("audit fixture")'
}
const headers={'content-security-policy':"default-src 'self'",'x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY'}
const release={source:'synthetic-audit',version:'0.2.0',appUrl:'https://notch.example/',deployment:'https://notch.example/',cacheVersion:'golf-ledger-audit',securityHeaders:headers,
  assets:Object.fromEntries(Object.entries(bodies).map(([path,body])=>[path,createHash('sha256').update(body).digest('hex')]))}
const fetcher=mime=>async address=>{
  const path=new URL(address).pathname.slice(1)||'index.html'
  return new Response(bodies[path],{status:200,headers:{...headers,'content-type':path.endsWith('.html')?'text/html; charset=utf-8':mime}})
}
const invalidMime=[]
for(const mime of ['application/not-javascript','text/plain; note=javascript']){
  const result=await verifyPublishedAssets(release,{fetcher:fetcher(mime)})
  invalidMime.push({mime,accepted:result.origins[0].assets.filter(a=>a.path.endsWith('.js')).map(a=>a.path)})
}
const incomplete=structuredClone(release);delete incomplete.assets['assets/app.js']
const omitted=await verifyPublishedAssets(incomplete,{fetcher:fetcher('application/javascript')})
const names=['v015-notch-address.json','z-audit.json']
console.log(JSON.stringify({
  auditedHead:'7ff43ac21f88a737a9da67709ab031cfce926737',
  purpose:'Observed counterexamples; these are defects or gaps, not application acceptance tests.',
  reservedIds,reason,invalidMime,
  omittedAsset:{referencedBy:['index.html','sw.js'],missing:'assets/app.js',acceptedPaths:omitted.origins[0].assets.map(a=>a.path)},
  releaseSelection:{syntheticNames:names,http:names.filter(n=>/^v\d+.*\.json$/.test(n)).sort().at(-1),browser:names.filter(n=>n.endsWith('.json')).sort().at(-1)}
},null,2))
