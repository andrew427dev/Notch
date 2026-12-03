import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults} from '../src/engine.ts'
import {loadDraft,saveDraft,validSetup,validRule} from '../src/drafts.ts'

const marker='__notch_nan__'
let items
test.beforeEach(()=>{
  items=new Map()
  globalThis.sessionStorage={
    getItem:key=>items.get(key)??null,
    setItem:(key,value)=>items.set(key,value),
    removeItem:key=>items.delete(key)
  }
})
test.afterEach(()=>{delete globalThis.sessionStorage})

test('setup drafts preserve literal marker names alongside unfinished numeric edits',()=>{
  const rules=defaults()
  rules.games[0].id=marker
  rules.games[0].unit=NaN
  const holes=Array.from({length:9},(_,i)=>({par:i===0?NaN:4,si:i===1?NaN:i+1}))
  const draft={
    round:{
      id:marker,title:marker,date:'2026-12-03',
      players:[{id:marker,name:marker,handicap:NaN},{id:'b',name:'나',handicap:0}],
      holes,rules
    },
    reserve:holes,next:'live'
  }
  assert.equal(saveDraft('setup-draft',draft),true)
  assert.deepEqual(loadDraft('setup-draft',validSetup),draft)
  assert.equal(JSON.parse(items.get('notch-setup-draft')).round.title,marker)
})

test('historic rule drafts restore numeric markers without changing string IDs or extension objects',()=>{
  const rules=defaults()
  rules.games=[{id:marker,type:'nassau',unit:NaN,pair:[0,NaN],segments:[NaN,1,2],mode:'stroke'}]
  rules.after={mode:'fixed',totalRate:NaN,start:NaN,percent:NaN,cap:NaN,bySeat:[NaN,2]}
  rules.factors=[{id:marker,targets:[marker],trigger:'manual',basis:'gross',timing:'next',factor:NaN,holes:[1,NaN]}]
  rules.bonus={targets:[marker],basis:'gross',birdie:NaN,eagle:NaN,better:NaN,scale:false}
  for(const field of ['maxFactor','playerCap','holeCap','roundCap','rate'])rules[field]=NaN
  const draft={
    name:marker,presetId:marker,fromSetup:false,returnTo:marker,rules,
    presetBase:{name:marker,version:1,rules:structuredClone(rules)},
    extra:{unit:marker,nested:[marker]}
  }
  // Pre-0.2.8 saves have the same plain object and marker representation.
  items.set('notch-rule-draft',JSON.stringify(draft,(_,value)=>typeof value==='number'&&Number.isNaN(value)?marker:value))
  assert.deepEqual(loadDraft('rule-draft',validRule),draft)
  assert.equal(saveDraft('rule-draft',draft),true)
  assert.deepEqual(loadDraft('rule-draft',validRule),draft)
})

test('history search text and round position keys keep literal marker strings',()=>{
  const filter={query:marker,status:'all',date:''}
  assert.equal(saveDraft('history-filter',filter),true)
  assert.deepEqual(loadDraft('history-filter',value=>typeof value?.query==='string'),filter)
  const positions={[marker]:3}
  assert.equal(saveDraft('positions',positions),true)
  assert.deepEqual(loadDraft('positions',value=>Object.values(value).every(Number.isInteger)),positions)
})
