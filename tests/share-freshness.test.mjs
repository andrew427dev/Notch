import test from 'node:test'
import assert from 'node:assert/strict'
import {empty,sameJson} from '../src/records.ts'
import {calculate,defaults,ENGINE} from '../src/engine.ts'
import {QUICK_ENGINE} from '../src/quick-engine.ts'
import {shareAmountChanges,shareVersion} from '../src/share-freshness.ts'

test('share verification detects replaced or deleted rounds even when revisions match',()=>{
  const db={...empty(),rounds:[{id:'r',revision:0,quick:{birdie:5000},scores:[[3,4]]}]}
  const shown=shareVersion(db,'r')
  const stored=structuredClone(db)
  stored.rounds.push({id:'other'})
  stored.revision++
  assert.ok(sameJson(shown,shareVersion(stored,'r')))
  stored.rounds[0].quick.birdie=10000
  assert.equal(sameJson(shown,shareVersion(stored,'r')),false)
  assert.equal(shareVersion(empty(),'r'),undefined)
})

test('share verification detects changed correction branches in history order, including frozen points',()=>{
  const parent={id:'first',final:{totals:[2,-2]}}
  const child={id:'second',previous:'first',final:{totals:[4,-4]}}
  const branch={id:'third',previous:'first'}
  const db={...empty(),rounds:[child,parent]}
  const before=shareVersion(db,parent.id)
  assert.deepEqual(before.newer,[child])
  db.rounds.push(branch)
  const current=shareVersion(db,parent.id)
  assert.equal(sameJson(before,current),false)
  assert.deepEqual(current.newer,[branch,child])
  assert.deepEqual(shareVersion(db,child.id).newer,[branch])
  assert.deepEqual(shareVersion(db,branch.id).newer,[])
  const replacement=structuredClone(db)
  replacement.rounds[1].final.totals=[3,-3]
  assert.equal(sameJson(current,shareVersion(replacement,parent.id)),false)
})

function fullRound(){
  return {id:'a',revision:1,title:'비공개 코스',date:'2026-12-13',engine:QUICK_ENGINE,events:[],rules:defaults(),
    holes:[4,4,4].map((par,i)=>({par,si:i+1})),players:['철수','영희'].map((name,i)=>({name,id:'p'+i,handicap:0})),
    scores:[[4,4],[3,4],[4,4]],quick:{unit:1000,birdie:5000,near:5000,handicap:500,applied:false,nearest:{},autoPar:{},blocked:{}}}
}

test('comparison shows signed personal changes using the same privacy setting, not course or date',()=>{
  const original=fullRound()
  const updated=structuredClone(original)
  updated.revision++
  updated.quick.birdie=10000
  const report=calculate(updated)
  assert.deepEqual(shareAmountChanges(original,updated,report,false),[
    {name:'참가자 1',before:'+7,000원',after:'+12,000원'},
    {name:'참가자 2',before:'-7,000원',after:'-12,000원'}
  ])
  assert.deepEqual(shareAmountChanges(original,updated,report,true).map(row=>row.name),['철수','영희'])
})

test('comparison is suppressed for revisions, players or units that cannot safely be matched',()=>{
  const original=fullRound()
  const updated=structuredClone(original)
  updated.revision++
  updated.quick.birdie=10000
  const report=calculate(updated)
  for(const patch of [
    {revision:updated.revision},{previous:'parent'},{engine:'old'},{id:'other'},
    {players:original.players.toReversed()},{quick:undefined},{scores:[[null,4],[3,4],[4,4]]}
  ])assert.equal(shareAmountChanges({...original,...patch},updated,report,true),undefined)
  assert.equal(shareAmountChanges(original,updated,{...report,complete:false},true),undefined)
})

test('advanced games compare points in their own unit',()=>{
  const original=fullRound()
  delete original.quick
  original.engine=ENGINE
  original.holes=Array.from({length:9},(_,i)=>({par:4,si:i+1}))
  original.scores=original.holes.map(()=>[4,5])
  const updated=structuredClone(original)
  updated.revision++
  updated.scores[0]=[4,4]
  assert.deepEqual(shareAmountChanges(original,updated,calculate(updated),true)[0],{name:'철수',before:'+9 P',after:'+8 P'})
})
