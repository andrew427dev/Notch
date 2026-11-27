import test from 'node:test'
import assert from 'node:assert/strict'
import {empty,exportBackup,parseBackup,mergeBackup,finalize,correction,setScore,setConcession} from '../src/records.ts'
import {defaults,ENGINE} from '../src/engine.ts'

function library(){
  const db=empty()
  db.rounds.push({id:'safe-round',title:'보안 회귀',date:'2026-11-28',revision:0,events:[],engine:ENGINE,
    players:[0,1].map(i=>({id:String(i),name:'선수 '+i,handicap:0})),
    holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),scores:Array.from({length:9},()=>[4,4]),rules:defaults()})
  return db
}

test('backup metadata cannot persist non-renderable dates or unreachable hash-route IDs',()=>{
  for(const badDate of [{corrupt:true},[],42,'2026-02-30','not-a-date']){
    const db=library();db.rounds[0].date=badDate
    assert.throws(()=>parseBackup(exportBackup(db)),/날짜/)
  }
  for(const badId of ['round/other','round#other','round%2Fother','', 'x'.repeat(201)]){
    const db=library();db.rounds[0].id=badId
    assert.throws(()=>parseBackup(exportBackup(db)),/ID/)
  }
  const valid=library();valid.rounds[0].date='2024-02-29';valid.rounds[0].id='safe-round~1'
  assert.equal(parseBackup(exportBackup(valid)).rounds[0].date,'2024-02-29')
})

test('backup validation rejects malformed revisions and event metadata before a merge',()=>{
  for(const mutate of [
    db=>db.revision=-1,
    db=>db.rounds[0].revision=-1,
    db=>db.rounds[0].events=[null],
    db=>db.rounds[0].events=[{hole:9,seat:0,before:4,after:5,source:'manual'}],
    db=>db.rounds[0].events=[{hole:0,seat:0,before:0,after:5,source:'manual'}],
    db=>db.rounds[0].events=[{hole:0,seat:0,before:4,after:5,source:{}}],
    db=>db.rounds[0].assists=[],
    db=>db.rounds[0].concessions=[],
    db=>db.rounds[0].final=false
  ]){
    const incoming=library(),base=library(),before=JSON.stringify(base);mutate(incoming)
    assert.throws(()=>mergeBackup(base,parseBackup(exportBackup(incoming))))
    assert.equal(JSON.stringify(base),before)
  }
})

test('imported envelope extension keys cannot alter the live library prototype',()=>{
  const parsed=JSON.parse(exportBackup(library()))
  Object.defineProperty(parsed.data,'__proto__',{value:{unexpected:true},enumerable:true})
  parsed.data.unknownExtension={secret:'ignored'}
  const validated=parseBackup(JSON.stringify(parsed)),target=empty()
  Object.assign(target,validated)
  assert.equal(Object.getPrototypeOf(target),Object.prototype)
  assert.equal(target.unexpected,undefined)
  assert.equal(Object.hasOwn(target,'unknownExtension'),false)
})

test('strict metadata still preserves valid frozen rounds, correction ancestry and score events',()=>{
  const db=library(),original=db.rounds[0]
  setScore(original,0,0,3);finalize(original)
  const amended=correction(original);setScore(amended,0,1,5,'ocr:'+('a'.repeat(64)))
  db.rounds.push(amended)
  const incoming=parseBackup(exportBackup(db)),merged=mergeBackup(empty(),incoming)
  assert.equal(merged.added,2)
  assert.deepEqual(merged.data.rounds[0].final,original.final)
  assert.equal(merged.data.rounds[1].previous,original.id)
  assert.deepEqual(merged.data.rounds[1].events,amended.events)
  assert.equal(mergeBackup(merged.data,incoming).added,0)
})

test('concession writes cannot reach Object.prototype and survive a JSON round trip',()=>{
  const r=library().rounds[0]
  r.rules.games=[{id:'__proto__',type:'match',pair:[0,1],unit:1}]
  const original=Object.getOwnPropertyDescriptor(Object.prototype,'1')
  setConcession(r,'__proto__',1,0)
  assert.deepEqual(Object.getOwnPropertyDescriptor(Object.prototype,'1'),original)
  assert.equal(Object.hasOwn(r.concessions,'__proto__'),true)
  assert.equal(JSON.parse(JSON.stringify(r.concessions)).__proto__['1'],0)
  setConcession(r,'__proto__',1,null)
  assert.equal(Object.hasOwn(r.concessions.__proto__,'1'),false)
})

test('concession setter preserves final records and rejects invalid game, hole and winner',()=>{
  const r=library().rounds[0];r.rules.games=[{id:'match',type:'match',pair:[0,1],unit:1}]
  for(const args of [['unknown',1,0],['match',0,0],['match',10,0],['match',1,2]])assert.throws(()=>setConcession(r,...args))
  setConcession(r,'match',1,0);const db=empty();db.rounds.push(r)
  assert.equal(parseBackup(exportBackup(db)).rounds[0].concessions.match['1'],0)
  finalize(r);const before=JSON.stringify(r)
  assert.throws(()=>setConcession(r,'match',1,1),/확정본/)
  assert.equal(JSON.stringify(r),before)
})

test('a maximum-length imported ID remains importable and idempotent after conflict copying',()=>{
  const base=library();base.rounds[0].id='x'.repeat(200)
  const incoming=structuredClone(base);incoming.rounds[0].title='다른 기록'
  const merged=mergeBackup(base,parseBackup(exportBackup(incoming)))
  assert.equal(merged.conflicts,1)
  assert.equal(merged.data.rounds[1].id.length,200)
  assert.equal(parseBackup(exportBackup(merged.data)).rounds.length,2)
  assert.equal(mergeBackup(merged.data,incoming).added,0)
})
