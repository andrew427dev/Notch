import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults} from '../src/engine.ts'
import {QUICK_ENGINE,quickReport} from '../src/quick-engine.ts'
import {empty,exportBackup,finalize,parseBackup,setScore} from '../src/records.ts'
import {parseQuickRate,previewQuickRates,saveQuickRates} from '../src/quick-rates.ts'
import {validateRoundChanges} from '../src/round-write.ts'
import {finalRoundsForStats} from '../src/statistics.ts'

const initial={unit:1000,birdie:5000,near:5000,handicap:500}
const rates={unit:2000,birdie:8000,near:1000,handicap:1000}
function example(repeat=1){
  return {
    id:'priced',title:'모임',date:'2026-12-13',environment:'field',engine:QUICK_ENGINE,
    players:['A','B'].map(name=>({name,id:name,handicap:0})),
    holes:Array.from({length:3*repeat},(_,i)=>({par:[4,3,5][i%3],si:i+1})),
    scores:Array.from({length:3*repeat},(_,i)=>[[3,4],[3,3],[5,6]][i%3]),
    quick:{...initial,applied:true,nearest:{1:'B'},autoPar:{'0-1':true},blocked:{}},
    rules:defaults(),revision:1,events:[{hole:0,seat:0,before:null,after:3,source:'manual'}]
  }
}

test('rate inputs match initial setup grouping, zero and integer limits',()=>{
  for(const s of ['','1.2','-1','1e4','오천','1,00','1,','10,000,000','99999999999999999'])assert.ok(Number.isNaN(parseQuickRate(s)))
  for(const [s,n] of [[' 0 ',0],['5000',5000],['5,000',5000],['9,999,999',9999999]])assert.equal(parseQuickRate(s),n)
})

test('rate preview and saved correction agree for all four rates, nearest and applied handicap',()=>{
  const source=example()
  finalize(source)
  const snapshot=structuredClone(source)
  const db={...empty(),rounds:[source]}
  const preview=previewQuickRates(source,rates)
  assert.equal(preview.changed,true)
  // A gets 2 strokes plus birdie, pays B nearest, receives 1 stroke
  // at the third hole and returns two handicap strokes to B.
  assert.deepEqual(source.final.totals,[2000,-2000])
  assert.deepEqual(preview.report.before,[13000,-13000])
  assert.deepEqual(preview.report.totals,[11000,-11000])
  assert.deepEqual(db.rounds,[snapshot])
  const copy=validateRoundChanges(db,lib=>saveQuickRates(lib,snapshot,rates))
  assert.deepEqual(db.rounds,[snapshot,copy])
  assert.deepEqual(quickReport(copy),preview.report)
  assert.deepEqual(finalRoundsForStats(db.rounds),[source])
  assert.notEqual(copy.id,source.id)
  assert.equal(copy.previous,source.id)
  assert.equal(copy.final,undefined)
  assert.equal(copy.quick.applied,true)
  assert.notEqual(copy.quick.nearest,source.quick.nearest)
  finalize(copy)
  assert.deepEqual(source,snapshot)
  const restored=parseBackup(exportBackup(db))
  assert.deepEqual(restored,db)
  assert.deepEqual(finalRoundsForStats(restored.rounds),[copy])
})

test('all 18 holes survive a correction and a subsequent rate change in the same open copy',()=>{
  const source=example(6)
  finalize(source)
  const snapshot=structuredClone(source)
  const db={...empty(),rounds:[source]}
  const copy=saveQuickRates(db,source,{...rates,handicap:0})
  assert.equal(copy.quick.applied,false)
  assert.deepEqual(quickReport(copy).totals,quickReport(copy).before)
  const updated=saveQuickRates(db,copy,initial)
  assert.equal(updated.id,copy.id)
  assert.equal(updated.previous,source.id)
  assert.equal(updated.quick.applied,false)
  assert.equal(db.rounds.length,2)
  for(const field of ['players','scores','holes','events','date','environment','title'])assert.deepEqual(updated[field],source[field])
  for(const field of ['nearest','blocked','autoPar'])assert.deepEqual(updated.quick[field],source.quick[field])
  assert.deepEqual(source,snapshot)
  assert.equal(updated.scores.length,18)
  finalize(updated)
  assert.deepEqual(finalRoundsForStats(parseBackup(exportBackup(db)).rounds),[updated])
})

test('partial rounds change rates in place without filling holes or applying handicap',()=>{
  const source=example()
  setScore(source,1,0,null)
  const snapshot=structuredClone(source)
  const db={...empty(),rounds:[source]}
  const copy=saveQuickRates(db,snapshot,rates)
  assert.equal(copy.id,snapshot.id)
  assert.equal(copy.revision,snapshot.revision+1)
  assert.deepEqual(copy.scores,snapshot.scores)
  assert.deepEqual(copy.quick.blocked,{'1-0':true})
  assert.equal(quickReport(copy).through,1)
  assert.deepEqual(quickReport(copy).totals,[12000,-12000])
  assert.equal(copy.quick.applied,false)
  assert.equal(db.rounds.length,1)
  assert.deepEqual(parseBackup(exportBackup(db)),db)
})

test('invalid, stale, missing, duplicate or unchanged source does not create a correction',()=>{
  const source=example()
  finalize(source)
  const snapshot=structuredClone(source)
  const db={...empty(),rounds:[source]}
  for(const bad of [initial,{...rates,unit:9_999_999.9},{...rates,near:-1},{...rates,birdie:Infinity},{...rates,handicap:10_000_000},{}]){
    assert.throws(()=>saveQuickRates(db,snapshot,bad))
  }
  assert.throws(()=>saveQuickRates(db,{...snapshot,title:'수정 전'},rates))
  assert.throws(()=>saveQuickRates(empty(),snapshot,rates))
  assert.throws(()=>saveQuickRates({...db,rounds:[source,structuredClone(source)]},snapshot,rates))
  assert.deepEqual(db.rounds,[snapshot])
})
