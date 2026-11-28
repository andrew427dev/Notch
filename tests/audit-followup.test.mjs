import test from 'node:test'
import assert from 'node:assert/strict'
import {empty,exportBackup,parseBackup,mergeBackup,finalize,correction} from '../src/records.ts'
import {defaults,ENGINE,calculate} from '../src/engine.ts'
import {currentHole,readableReason} from '../src/ux.ts'

const round=(id='safe-round')=>({id,title:'감사 회귀',date:'2026-11-28',revision:0,events:[],engine:ENGINE,
  players:[0,1].map(i=>({id:String(i),name:'선수 '+i,handicap:0})),
  holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),
  scores:[[4,5],...Array.from({length:8},()=>[null,null])],rules:defaults()})

test('imported IDs reopen at a real hole without rejecting existing backups or altering scores',()=>{
  for(const id of ['constructor','__proto__','toString','safe-round','safe-round~1']){
    const db=empty();db.rounds.push(round(id));const before=exportBackup(db)
    const imported=mergeBackup(empty(),parseBackup(before)).data.rounds[0]
    assert.equal(currentHole(imported,{}),1,id)
    assert.equal(imported.holes[currentHole(imported,{})].par,4)
    for(const bad of [NaN,Infinity,-1,1.5,'2',{},undefined])assert.equal(currentHole(imported,{[id]:bad}),1)
    assert.equal(currentHole(imported,{[id]:7}),7)
    assert.equal(currentHole(imported,{[id]:17}),8)
    assert.deepEqual(imported,db.rounds[0]);assert.equal(exportBackup(db),before)
  }
})
test('hole recovery preserves frozen reports and correction engine versions',()=>{
  const db=empty(),r=round('constructor');r.scores=r.holes.map(()=>[4,5]);finalize(r)
  const copy=correction(r);db.rounds.push(r,copy);const restored=parseBackup(exportBackup(db))
  assert.equal(currentHole(restored.rounds[0],{}),0)
  assert.deepEqual(restored.rounds[0].final,r.final);assert.equal(restored.rounds[1].engine,ENGINE)
})
test('game labels never replace calculation operands or recursively rewrite labels',()=>{
  const r=round();r.rules.games=[{id:'1',type:'stroke',unit:10},{id:'스트로크',type:'skins',unit:0}]
  const entry=calculate(r).entries[0],before=JSON.stringify(calculate(r))
  assert.equal(entry.reason,'타차 1 × 10 × 1')
  assert.equal(readableReason(entry.reason,r.rules),entry.reason)
  const note=calculate(r).audit[0].notes[0]
  assert.equal(readableReason(note,r.rules,'note'),'스킨스 2 · 이월 0 + 0 × 1 = 0 · 분배')
  assert.equal(readableReason('1 · 적용 배수 10',r.rules,'note'),'스트로크 1 · 적용 배수 10')
  assert.equal(JSON.stringify(calculate(r)),before)
  r.rules.bonus.birdie=3;r.scores[0]=[3,4]
  const bonus=calculate(r).entries.find(e=>e.game==='bonus')
  assert.equal(readableReason(bonus.reason,r.rules),'파 대비 -1 · 보너스 3 · 스트로크 1')
})
