import test from 'node:test'
import assert from 'node:assert/strict'
import {calculate, defaults, ENGINE} from '../src/engine.ts'
import {empty, setScore, exportBackup, parseBackup, savePreset, applyBackup} from '../src/records.ts'
import {validateRoundChanges, insertRoundOnce} from '../src/round-write.ts'

function round() {
  return {id:'round-test', title:'검산', date:'2026-12-01', environment:'field', engine:ENGINE,
    revision:0, events:[], rules:defaults(), players:['가','나'].map((name,i)=>({id:'p'+i,name,handicap:0})),
    holes:Array.from({length:18},(_,i)=>({par:4,si:i+1})), scores:Array.from({length:18},()=>[null,null])}
}
test('reusing a consumed draft preserves scores and round identity',()=>{
  const lib=empty(), draft=round()
  assert.equal(validateRoundChanges(lib, d=>insertRoundOnce(d, structuredClone(draft))),true)
  validateRoundChanges(lib,d=>setScore(d.rounds[0],0,1,5))
  assert.equal(validateRoundChanges(lib, d=>insertRoundOnce(d, structuredClone(draft))),false)
  assert.deepEqual(parseBackup(exportBackup(lib)).rounds.map(r=>[r.id,r.scores[0]]),[['round-test',[null,5]]])
})
test('a setup draft resumes with its own rule after a replacement removes or reuses the preset ID',()=>{
  const draft=round(),start=empty()
  draft.rules.games[0].unit=10
  const preset=savePreset(start,'10P 모임',draft.rules)
  draft.preset={id:preset.id,version:1}
  for(const state of ['missing','different','matching-history']){
    const library=structuredClone(start),replacement=empty()
    if(state!=='missing'){
      const saved=savePreset(replacement,'교체한 룰',state==='different'?defaults():draft.rules)
      saved.id=preset.id
      if(state==='matching-history'){
        savePreset(replacement,'새 버전',defaults(),saved.id)
        saved.deleted=true
      }
    }
    applyBackup(library,replacement,'replace')
    validateRoundChanges(library,d=>insertRoundOnce(d,draft))
    const [saved]=parseBackup(exportBackup(library)).rounds
    assert.deepEqual(saved.rules,draft.rules)
    assert.deepEqual(saved.preset,state==='matching-history'?draft.preset:undefined)
    assert.equal(draft.preset.id,preset.id)
  }
})
test('an overflowing grouped score write cannot commit a round that no longer calculates or restores',()=>{
  const r=round()
  r.rules.games[0].unit=1_000_000; r.rules.rate=1_000_000; r.rules.maxFactor=100
  r.rules.factors=[{id:'chosen',trigger:'manual',basis:'gross',timing:'current',factor:100,holes:r.holes.map((_,i)=>i+1)}]
  for(let i=0;i<15;i++){setScore(r,i,0,7);setScore(r,i,1,4)}
  const saved={...empty(),rounds:[r]}
  let current=saved
  // IDB supplies an isolated read clone and commits it only if the callback completes.
  const draft=structuredClone(saved)
  assert.throws(()=>{
    validateRoundChanges(draft, lib=>{setScore(lib.rounds[0],15,0,7);setScore(lib.rounds[0],15,1,4)})
    current=draft
  },/환산 범위/)
  assert.equal(calculate(current.rounds[0]).through,15)
  assert.deepEqual(parseBackup(exportBackup(current)).rounds[0].scores[15],[null,null])
})

test('already persisted 2.1.0 overflow archives round-trip with other rounds and recover on an explicit copy', async()=>{
  const {storedRoundReport,makeRangeRecoveryCopy}=await import('../src/range-recovery.ts')
  const {roundStatus,roundComplete}=await import('../src/ux.ts')
  const bad=round()
  bad.engine='2.1.0';bad.rules.games[0].unit=1_000_000;bad.rules.rate=1_000_000;bad.rules.maxFactor=100
  bad.rules.factors=[{id:'chosen',trigger:'manual',basis:'gross',timing:'current',factor:100,holes:bad.holes.map((_,i)=>i+1)}]
  for(let h=0;h<16;h++){setScore(bad,h,0,7);setScore(bad,h,1,4)}
  const normal={...round(),id:'another'}
  const library={...empty(),rounds:[normal,bad]},original=structuredClone(bad)
  assert.throws(()=>calculate(bad),/환산 범위/)
  assert.equal(roundStatus(bad),'환산 범위 확인 필요')
  assert.equal(roundComplete(bad),false)
  const incoming=parseBackup(exportBackup(library))
  const restored=empty()
  validateRoundChanges(restored,d=>Object.assign(d,incoming),true)
  assert.deepEqual(restored.rounds,library.rounds)
  const copy=makeRangeRecoveryCopy(restored.rounds[1])
  validateRoundChanges(restored,d=>insertRoundOnce(d,copy))
  assert.equal(copy.engine,'2.1.0')
  assert.equal(copy.previous,bad.id)
  assert.deepEqual(copy.rules,{...bad.rules,rate:0})
  assert.deepEqual(copy.scores,bad.scores)
  assert.deepEqual(copy.events,bad.events)
  assert.equal(calculate(copy).through,16)
  assert.deepEqual(storedRoundReport(copy).totals,[-4_800_000_000,4_800_000_000])
  assert.deepEqual(restored.rounds[1],original)
  assert.deepEqual(parseBackup(exportBackup(restored)).rounds,restored.rounds)
  assert.throws(()=>storedRoundReport({...bad,final:{complete:true}}),/환산 범위/)
  assert.throws(()=>storedRoundReport({...bad,engine:'unknown'}),/엔진/)
  assert.throws(()=>makeRangeRecoveryCopy(normal),/환산 범위/)
})
