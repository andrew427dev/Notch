import test from 'node:test'
import assert from 'node:assert/strict'
import {correctionTips,finalRoundsForStats} from '../src/statistics.ts'
import {applyBackup,empty,exportBackup,parseBackup,sameJson,correction,finalize} from '../src/records.ts'
import {calculate,defaults,ENGINE} from '../src/engine.ts'
import {QUICK_ENGINE} from '../src/quick-engine.ts'
import {shareAmountChanges,shareVersion,shareBalances,shareDifferences,needsShareReview} from '../src/share-freshness.ts'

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

test('share verification distinguishes true descendants from siblings, including frozen points',()=>{
  const parent={id:'first',final:{totals:[2,-2]}}
  const child={id:'second',previous:'first',final:{totals:[4,-4]}}
  const branch={id:'third',previous:'first'}
  const db={...empty(),rounds:[child,parent]}
  const before=shareVersion(db,parent.id)
  assert.deepEqual(before.newer,[child])
  db.rounds.push(branch)
  const current=shareVersion(db,parent.id)
  assert.equal(sameJson(before,current),false)
  for(const r of db.rounds){
    const version=shareVersion(db,r.id)
    assert.deepEqual(version.newer,[])
    assert.deepEqual(version.branches,[child,branch])
    assert.equal(needsShareReview(version),true)
  }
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

test('independent final corrections require a choice even on the last imported result',()=>{
  const original=fullRound()
  finalize(original)
  const left=correction(original),right=correction(original)
  left.id='left';right.id='right'
  left.quick.birdie=10000;right.quick.birdie=15000
  finalize(left);finalize(right)
  const snapshot=rounds=>parseBackup(exportBackup({...empty(),rounds}))
  for(const [local,remote] of [[left,right],[right,left]]){
    const db=snapshot([original,local])
    const incoming=snapshot([remote,original])
    assert.equal(applyBackup(db,incoming,'merge'),true)
    assert.equal(applyBackup(db,incoming,'merge'),false)
    assert.equal(db.rounds.length,3)
    assert.equal(finalRoundsForStats(db.rounds)[0].id,remote.id)
    for(const r of db.rounds){
      const version=shareVersion(db,r.id)
      assert.equal(needsShareReview(version),true)
      assert.deepEqual(version.newer,[])
      assert.deepEqual(version.branches.map(t=>t.id),['left','right'])
      assert.deepEqual(version.branches.map(t=>t.final.totals[0]),[12000,17000])
      assert.equal(version.original.id,original.id)
      assert.deepEqual(shareDifferences(original,right),['버디 보너스 5,000원 → 15,000원'])
      assert.deepEqual(shareBalances(right,right.final,false),['참가자 1 +17,000원','참가자 2 -17,000원'])
      assert.deepEqual(shareBalances(left,left.final,true),['철수 +12,000원','영희 -12,000원'])
    }
    const shown=shareVersion(db,remote.id)
    const replacement=structuredClone(db)
    const sibling=replacement.rounds.find(r=>r.previous&&r.id!==shown.round.id)
    sibling.final.totals[0]++
    assert.equal(sameJson(shown,shareVersion(replacement,shown.round.id)),false)
  }
})

test('tips keep multiple depths and pending records distinct without endorsing a winner',()=>{
  const root=fullRound()
  finalize(root)
  const left=correction(root),right=correction(root)
  left.id='left';right.id='right'
  finalize(left)
  const tip=correction(left)
  tip.id='child'
  tip.scores[0][0]=null
  const db={...empty(),rounds:[tip,right,root,left]}
  assert.deepEqual(correctionTips(db.rounds).map(v=>v.id),['child','right'])
  assert.deepEqual(shareVersion(db,left.id).branches,[tip,right])
  assert.deepEqual(shareBalances(tip,calculate(tip),false),['참가자 1 정산 대기','참가자 2 정산 대기'])
  assert.deepEqual(shareDifferences(root,tip),['타수 변경 · 1번 홀'])
  const linear={...db,rounds:[tip,root,left]}
  assert.equal(needsShareReview(shareVersion(linear,left.id)),true)
  assert.equal(needsShareReview(shareVersion(linear,tip.id)),false)
  assert.deepEqual(shareVersion(linear,root.id).branches,[])
})

test('branch summaries keep point units, frozen balances and no identifying metadata',()=>{
  const root=fullRound()
  delete root.quick
  root.engine=ENGINE
  root.holes=Array.from({length:9},(_,i)=>({par:4,si:i+1}))
  root.scores=root.holes.map(()=>[4,5])
  finalize(root)
  const branch=correction(root)
  branch.scores[2][0]=5
  finalize(branch)
  const summary=[...shareDifferences(root,branch),...shareBalances(branch,branch.final,false)]
  assert.deepEqual(summary,['타수 변경 · 3번 홀','참가자 1 +8 P','참가자 2 -8 P'])
  assert.doesNotMatch(summary.join(' '),/철수|영희|비공개|2026/)
  const converted=correction(root)
  converted.rules.rate=100
  converted.title='새 코스'
  converted.players[0].name='민준'
  finalize(converted)
  assert.deepEqual(shareDifferences(root,converted),['코스명 변경','선수 정보 변경','환산 기준 1 P × 1 → 100'])
  assert.deepEqual(shareBalances(converted,branch.final,false),[
    '참가자 1 +9 P (환산 +900)','참가자 2 -9 P (환산 -900)'
  ])
})
