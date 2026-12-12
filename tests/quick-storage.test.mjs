import test from 'node:test'
import assert from 'node:assert/strict'
import {calculate,defaults,ENGINE} from '../src/engine.ts'
import {QUICK_ENGINE} from '../src/quick-engine.ts'
import {applyBackup,correction,empty,exportBackup,finalize,parseBackup,setScore} from '../src/records.ts'
import {createReusableRound,defaultReuseOptions} from '../src/round-reuse.ts'
import {insertRoundOnce,validateRoundChanges} from '../src/round-write.ts'
import {finalRoundsForStats} from '../src/statistics.ts'
import {defaultQuickRates,settlementLabel} from '../src/ux.ts'
import {validSetup} from '../src/drafts.ts'

function won(length=3){
  return {
    id:'quick',title:'모임',environment:'screen',date:'2026-12-12',engine:QUICK_ENGINE,
    players:['가','나','다','라'].map((name,i)=>({name,id:'p'+i,handicap:0})),
    holes:Array.from({length},(_,i)=>({par:[4,3,5][i%3],si:i+1})),
    scores:Array.from({length},(_,i)=>[[3,4,4,4],[3,3,3,4],[5,6,5,5]][i%3]),
    quick:{...defaultQuickRates,nearest:{1:'p1'},autoPar:{'0-1':true},blocked:{},applied:true},
    rules:defaults(),revision:0,events:[]
  }
}
function points(engine=ENGINE){
  const r=won(9)
  delete r.quick
  r.id='points-'+engine
  r.engine=engine
  return r
}
const snapshot=(...rounds)=>parseBackup(exportBackup({...empty(),rounds}))

test('manual par, automatic par and explicitly cleared cells keep distinct meanings across restores',()=>{
  const r=won()
  setScore(r,0,1,4,'default-par')
  assert.equal(r.revision,0)
  setScore(r,0,1,4,'manual')
  assert.deepEqual(r.quick.autoPar,{})
  assert.equal(r.revision,1)
  assert.equal(r.quick.applied,true)
  setScore(r,0,1,4,'manual')
  assert.equal(r.revision,1)
  setScore(r,0,1,null)
  assert.equal(r.quick.applied,false)
  assert.deepEqual(r.quick.blocked,{'0-1':true})
  const [restored]=snapshot(r).rounds
  assert.deepEqual(restored,r)
  setScore(restored,0,1,4,'photo')
  assert.deepEqual(restored.quick.blocked,{})
  assert.deepEqual(calculate(restored).totals,[19000,7000,-9000,-17000])
  const blank=createReusableRound(restored,[],defaultReuseOptions())
  setScore(blank,0,0,null)
  setScore(blank,0,0,null)
  assert.equal(blank.revision,1)
  assert.deepEqual(snapshot(blank).rounds[0].quick.blocked,{'0-0':true})
})

test('quick corrections preserve a frozen original, recalculate without handicap, and count once',()=>{
  const original=won()
  finalize(original)
  const saved=structuredClone(original)
  assert.throws(()=>setScore(original,0,1,6),/확정본/)
  const copy=correction(original)
  setScore(copy,0,1,6)
  assert.equal(copy.quick.applied,false)
  assert.deepEqual(copy.quick.autoPar,{})
  assert.deepEqual(original,saved)
  assert.deepEqual(original.final.totals,[16500,8500,-9500,-15500])
  assert.deepEqual(finalRoundsForStats([original,copy]),[original])
  finalize(copy)
  const restored=snapshot(copy,original)
  assert.deepEqual(finalRoundsForStats(restored.rounds),[copy])
  assert.deepEqual(copy.final.totals,copy.final.before)
  assert.match(settlementLabel(copy),/원화/)
  assert.match(settlementLabel(points()),/포인트/)
})

test('quick settings support all hole counts and never copy scores, previous results or awards',()=>{
  for(const count of [3,6,9,18]){
    const source=won(count)
    Object.assign(source.quick,{unit:2500,near:0,birdie:7500,handicap:100})
    finalize(source)
    const original=structuredClone(source)
    const copy=createReusableRound(source,[],defaultReuseOptions())
    assert.equal(copy.engine,QUICK_ENGINE)
    assert.equal(copy.holes.length,count)
    assert.deepEqual(copy.holes,source.holes)
    assert.equal(copy.environment,'screen')
    assert.notEqual(copy.id,source.id)
    assert.ok(copy.players.every((p,i)=>p.id!==source.players[i].id&&p.name===source.players[i].name&&p.handicap===0))
    assert.ok(copy.scores.flat().every(v=>v===null))
    assert.deepEqual(copy.quick,{unit:2500,birdie:7500,near:0,handicap:100,applied:false,nearest:{},autoPar:{},blocked:{}})
    assert.deepEqual(copy.events,[])
    assert.equal(copy.final,undefined)
    assert.equal(copy.previous,undefined)
    assert.deepEqual(source,original)
    assert.deepEqual(snapshot(copy).rounds,[copy])
    assert.equal(validSetup({round:copy,reserve:[],next:'live'}),false)
    assert.equal(validSetup({round:{...copy,quick:undefined},reserve:[],next:'live'}),false)
    setScore(copy,0,0,null)
    const reset=createReusableRound(copy,[],{players:false,course:false,rules:false,handicaps:false})
    assert.deepEqual(reset.quick,{...defaultQuickRates,applied:false,nearest:{},autoPar:{},blocked:{}})
    assert.deepEqual(reset.players.map(p=>p.name),['A','B','C','D'])
    assert.ok(reset.holes.every((h,i)=>h.par===4&&h.si===i+1))
    assert.equal(reset.title,'')
    assert.equal(reset.environment,'field')
    assert.equal(calculate(reset).complete,false)
  }
})

test('won backups remain compatible with frozen points versions and preserve family aliases on merge',()=>{
  const legacy=['1.0.0','1.1.0','2.0.0','2.1.0',ENGINE].map(points)
  for(const r of legacy)finalize(r)
  const original=won()
  finalize(original)
  const copy=correction(original)
  setScore(copy,1,3,5)
  finalize(copy)
  legacy[0].id=original.id
  const db=snapshot(...legacy),incoming=snapshot(copy,original)
  const merge=()=>validateRoundChanges(db,d=>applyBackup(d,incoming,'merge'),true)
  assert.equal(merge(),true)
  assert.equal(merge(),false)
  assert.deepEqual(db.rounds.slice(0,legacy.length),legacy)
  const [aliased,child]=db.rounds.slice(legacy.length)
  assert.notEqual(aliased.id,original.id)
  assert.equal(child.previous,aliased.id)
  assert.deepEqual(aliased.final,original.final)
  assert.deepEqual(snapshot(...db.rounds),db)
  assert.equal(finalRoundsForStats(db.rounds).length,legacy.length+1)
})

test('reject mismatched engines, altered snapshots, points presets, and mixed-unit corrections',()=>{
  for(const change of [
    r=>{delete r.engine},r=>{r.engine='quick-9.9'},r=>{r.engine=ENGINE},r=>{delete r.quick},
    r=>{r.preset={id:'points',version:1}},r=>{r.rules.rate=2},r=>{r.quick.nearest[1]='unknown'}
  ]){
    const r=won()
    change(r)
    assert.throws(()=>snapshot(r))
    assert.throws(()=>validateRoundChanges(empty(),d=>insertRoundOnce(d,r)))
    assert.throws(()=>createReusableRound(r,[],defaultReuseOptions()))
  }
  const edited=won()
  finalize(edited)
  edited.final.before[0]++
  assert.throws(()=>snapshot(edited),/검산/)
  for(const [a,b] of [[points(),won()],[won(),points()]]){
    finalize(a)
    b.previous=a.id
    assert.throws(()=>snapshot(a,b),/정산 단위/)
    assert.throws(()=>validateRoundChanges({...empty(),rounds:[a]},d=>insertRoundOnce(d,b)),/정산 단위/)
  }
})
