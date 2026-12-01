import test from 'node:test'
import assert from 'node:assert/strict'
import {calculate,defaults,validateRules,ENGINE} from '../src/engine.ts'
import {calculate as calculateV2} from '../src/engine-v2-0.ts'
import {empty,finalize,correction,exportBackup,parseBackup} from '../src/records.ts'

function scopedBonusRound(){
  const rules=defaults()
  rules.games=[{id:'stroke',type:'stroke',unit:0},{id:'skins',type:'skins',unit:0}]
  rules.bonus.birdie=10
  rules.bonus.scale=true
  rules.factors=[{id:'skins-only',trigger:'manual',holes:[1],factor:3,timing:'current',basis:'gross',targets:['skins']}]
  return {id:'scope-check',title:'대상 범위 검산',date:'2026-11-28',revision:0,events:[],engine:ENGINE,
    players:[{id:'a',name:'A',handicap:0},{id:'b',name:'B',handicap:0}],
    holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),
    scores:[[3,4],...Array.from({length:8},()=>[4,4])],rules}
}

test('bonus owner uses the same scope for implicit and explicit all-game targets',()=>{
  // Birdie10 belongs to the first eligible game (stroke). Only skins has x3,
  // so the independently expected bonus is10, not30, in both representations.
  const r=scopedBonusRound()
  const implicit=calculate(r)
  assert.deepEqual(implicit.totals,[10,-10])
  assert.deepEqual(implicit.entries.map(e=>[e.game,e.points]),[['bonus',10]])
  r.rules.bonus.targets=['stroke','skins']
  assert.deepEqual(calculate(r),implicit)
  r.rules.bonus.targets=['skins']
  assert.deepEqual(calculate(r).totals,[30,-30])
})

test('a modifier with no targets cannot scale any bonus',()=>{
  const r=scopedBonusRound()
  r.rules.factors[0].targets=[]
  assert.deepEqual(calculate(r).totals,[10,-10])
  r.rules.bonus.targets=[]
  assert.deepEqual(calculate(r).totals,[0,0])
})

test('version2.0 frozen and in-progress records retain their original calculation',()=>{
  const current=scopedBonusRound(),old=structuredClone(current)
  old.engine='2.0.0'
  const oldReport=calculateV2(old)
  assert.deepEqual(oldReport.totals,[30,-30])
  assert.deepEqual(calculate(old),oldReport)
  assert.deepEqual(calculate(current).totals,[10,-10])
  assert.equal(calculate(current).engine,ENGINE)
  finalize(old)
  const db=empty();db.rounds.push(old,correction(old))
  const restored=parseBackup(exportBackup(db))
  assert.equal(JSON.stringify(restored.rounds[0].final),JSON.stringify(oldReport))
  assert.equal(restored.rounds[1].engine,'2.0.0')
  assert.deepEqual(calculate(restored.rounds[1]),oldReport)
})

test('conceded match awards apply player caps without inventing stroke scores',()=>{
  const r=scopedBonusRound()
  r.rules=defaults()
  r.rules.games=[{id:'match',type:'match',pair:[0,1],unit:7}]
  r.rules.playerCap=5
  r.scores=r.scores.map(()=>[null,null])
  r.concessions={match:{1:0,2:0,3:0,4:0,5:0}}
  const out=calculate(r)
  assert.equal(out.complete,true)
  assert.equal(out.through,0)
  assert.deepEqual(out.totals,[5,-5])
  assert.deepEqual(out.entries.map(e=>[e.hole,e.game,e.from,e.to,e.points]),[[5,'match',1,0,7],[5,'cap',0,1,2]])
  assert.ok(r.scores.every(row=>row.every(v=>v===null)))
  // Filling the conceded holes with tied strokes must preserve the same award.
  r.scores=r.scores.map(()=>[4,4])
  assert.deepEqual(calculate(r).totals,[5,-5])
})

test('simultaneous conceded matches share a player cap in deterministic seat order',()=>{
  const r=scopedBonusRound()
  r.rules=defaults()
  r.players.push({id:'c',name:'C',handicap:0})
  r.scores=r.scores.map(()=>[null,null,null])
  r.rules.games=[{id:'ab',type:'match',pair:[0,1],unit:7},{id:'ac',type:'match',pair:[0,2],unit:7}]
  r.rules.playerCap=9
  r.concessions={ab:{1:0,2:0,3:0,4:0,5:0},ac:{1:0,2:0,3:0,4:0,5:0}}
  assert.equal(calculate(r).complete,true)
  assert.deepEqual(calculate(r).totals,[9,-7,-2])
  r.scores=r.scores.map(()=>[4,4,4])
  assert.deepEqual(calculate(r).totals,[9,-7,-2])
})

test('manual current and next-hole match factors resolve from conceded closing holes',()=>{
  const r=scopedBonusRound()
  r.rules=defaults()
  r.rules.games=[{id:'match',type:'match',pair:[0,1],unit:7}]
  r.scores=r.scores.map(()=>[null,null])
  r.concessions={match:{1:0,2:0,3:0,4:0,5:0}}
  r.rules.factors=[
    {id:'current',trigger:'manual',holes:[5],factor:2,timing:'current',basis:'gross',targets:['match']},
    {id:'next',trigger:'manual',holes:[4],factor:3,timing:'next',basis:'gross',targets:['match']}
  ]
  assert.equal(calculate(r).complete,true)
  assert.deepEqual(calculate(r).totals,[21,-21])
  r.rules.combine='multiply'
  r.rules.maxFactor=5
  assert.deepEqual(calculate(r).totals,[35,-35])
  r.rules.playerCap=20
  assert.deepEqual(calculate(r).totals,[20,-20])
  r.rules.factors[0].trigger='birdie'
  assert.equal(calculate(r).complete,false)
  assert.deepEqual(calculate(r).totals,[0,0])
})

test('reserved rule IDs are rejected before both current and historical dispatch',()=>{
  for(const engine of ['1.0.0','1.1.0','2.0.0','2.1.0',ENGINE])for(const id of ['__proto__','prototype','constructor']){
    const r=scopedBonusRound();r.engine=engine;r.rules=defaults();r.rules.games[0].id=id
    assert.throws(()=>validateRules(r.rules),/룰 ID/)
    assert.throws(()=>calculate(r),/룰 ID/)
  }
  const r=scopedBonusRound();r.rules.factors[0].id='__proto__'
  assert.throws(()=>validateRules(r.rules),/룰 ID/)
})


function concededNine() {
  const r = scopedBonusRound()
  r.rules = defaults()
  r.rules.games = [{id:'m',type:'match',pair:[0,1],unit:7}]
  r.scores = r.holes.map(() => [null,null])
  r.concessions = {m:{1:0,2:0,3:0,4:0,5:0}}
  return r
}

test('closing a won match checks active payouts; empty bonus targets keep stored amounts without blocking', () => {
  const r = concededNine()
  r.rules.bonus = {...r.rules.bonus,targets:[],birdie:1,eagle:2,better:3}
  const report = calculate(r)
  assert.equal(report.engine,'2.1.1')
  assert.equal(report.complete,true)
  assert.equal(report.through,0)
  assert.deepEqual(report.totals,[7,-7])
  assert.deepEqual(report.entries.map(e=>[e.game,e.hole,e.points]),[['m',5,7]])
  assert.equal(r.rules.bonus.birdie,1)
  assert.ok(r.scores.every(row=>row.every(score=>score===null)))
  for (const targets of [undefined,['m']]) {
    r.rules.bonus.targets=targets
    assert.equal(calculate(r).complete,false)
  }
})

test('only score factors that can change a match payment require stroke scores', () => {
  const r = concededNine()
  const factor = {id:'double',trigger:'double',timing:'current',basis:'gross',factor:2,targets:['m']}
  r.rules.factors=[{...factor,factor:1}]
  assert.deepEqual(calculate(r).totals,[7,-7])
  r.rules.factors=[factor]
  r.rules.maxFactor=1
  assert.equal(calculate(r).complete,true)
  r.rules.maxFactor=2
  assert.equal(calculate(r).complete,false)
  r.rules.games.push({id:'unpaid',type:'match',pair:[0,1],unit:0})
  r.concessions.unpaid=r.concessions.m
  r.rules.factors=[{...factor,targets:['unpaid']}]
  assert.deepEqual(calculate(r).totals,[7,-7])
  assert.equal(calculate(r).complete,true)
})

test('2.1.0 incomplete, finalized and correction records retain historical engine and settlement', () => {
  const r = concededNine()
  r.engine='2.1.0'
  r.rules.bonus.targets=[]
  r.rules.bonus.birdie=1
  const pending=structuredClone(r)
  pending.id='old-pending'
  r.scores=r.holes.map(()=>[4,4])
  finalize(r)
  const db=empty()
  db.rounds.push(r,correction(r),pending)
  const [original,copy,oldPending]=parseBackup(exportBackup(db)).rounds
  assert.ok([original,copy,oldPending].every(item=>item.engine==='2.1.0'))
  assert.deepEqual(original.final.totals,[7,-7])
  assert.equal(JSON.stringify(calculate(copy)),JSON.stringify(original.final))
  assert.equal(calculate(oldPending).complete,false)
  assert.deepEqual(calculate(oldPending).totals,[0,0])
})
