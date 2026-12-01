import test from 'node:test'
import assert from 'node:assert/strict'
import {finalRoundsForStats} from '../src/statistics.ts'
import {roundFamilies} from '../src/ux.ts'
import {defaults} from '../src/engine.ts'
import {applyBackup,correction,empty,exportBackup,finalize,parseBackup,setScore} from '../src/records.ts'

test('statistics counts one finalized round per correction family, including sibling copies',()=>{
  const root={id:'original',final:{}},a={id:'a',previous:'original',final:{}},b={id:'b',previous:'original',final:{}},other={id:'other',final:{}}
  assert.deepEqual(finalRoundsForStats([root,a,b,other]).map(r=>r.id),['b','other'])
  assert.deepEqual(finalRoundsForStats([root,a,b,{id:'draft',previous:'b'}]).map(r=>r.id),['b'])
  assert.deepEqual(finalRoundsForStats([root,a,b,{id:'a2',previous:'a',final:{}}]).map(r=>r.id),['a2'])
})

test('replace and merge select the same finalized descendant and preserve the original ledger',()=>{
  const original={id:'original',title:'복원 QA',date:'2026-12-01',environment:'field',engine:'2.1.0',revision:0,events:[],
    rules:defaults(),players:['A','B'].map(id=>({id,name:id,handicap:0})),
    holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),scores:Array.from({length:9},()=>[4,4])}
  finalize(original)
  const amended=correction(original)
  amended.id='amended'
  setScore(amended,0,0,3)
  finalize(amended)
  const draft=correction(amended)
  const originalLedger=structuredClone(original.final),amendedLedger=structuredClone(amended.final)
  for(const mode of ['merge','replace']){
    const db=empty()
    const backup=parseBackup(exportBackup({...empty(),rounds:[draft,amended,original]}))
    assert.equal(applyBackup(db,backup,mode),true)
    const [family]=roundFamilies(db.rounds)
    assert.deepEqual(family.map(r=>r.id),[draft.id,amended.id,original.id])
    const final=finalRoundsForStats(db.rounds)
    assert.deepEqual(final.map(r=>r.id),[amended.id])
    assert.equal(family.find(r=>r.final),final[0])
    assert.deepEqual(final[0].final.totals,[1,-1])
    assert.deepEqual(final[0].final,amendedLedger)
    assert.deepEqual(db.rounds.find(r=>r.id===original.id).final,originalLedger)
  }
})

test('finalized sibling order survives a draft child arriving ahead of its ancestors',()=>{
  const root={id:'root',final:{}},first={id:'first',previous:'root',final:{}},last={id:'last',previous:'root',final:{}}
  const pending={id:'pending',previous:'first'}
  for(const mode of ['merge','replace']){
    const db=empty()
    applyBackup(db,{...empty(),rounds:[pending,last,first,root]},mode)
    assert.deepEqual(roundFamilies(db.rounds)[0].map(r=>r.id),['last','pending','first','root'])
    assert.deepEqual(finalRoundsForStats(db.rounds).map(r=>r.id),['last'])
  }
})

test('ten thousand reverse-ordered corrections have one history and one final representative',()=>{
  const rounds=Array.from({length:10_000},(_,i)=>({id:String(i),previous:i?String(i-1):undefined,final:{}})).reverse()
  const [family]=roundFamilies(rounds)
  assert.deepEqual(family,rounds)
  assert.deepEqual(finalRoundsForStats(rounds),[rounds[0]])
})
