import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults} from '../src/engine.ts'
import {resizeCourse,setupErrors,replacementImpact,roundFamilies,roundStatus} from '../src/ux.ts'
import {loadDraft,saveDraft,validSetup} from '../src/drafts.ts'
const round=()=>({id:'r',title:'코스',date:'2026-11-28',players:[{id:'a',name:'가',handicap:0},{id:'b',name:'나',handicap:0}],holes:Array.from({length:18},(_,i)=>({par:i===9?5:4,si:i+1})),rules:defaults()})
test('course reduction retains both halves and reports out-of-range SI instead of rewriting it',()=>{
  const r=round();r.holes[0].si=10;r.holes[9].si=1
  const nine=resizeCourse(r.holes,[],9);assert.equal(nine.holes[0].si,10)
  assert.match(setupErrors({...r,holes:nine.holes})['si-0'],/1~9/)
  nine.holes[0].par=3;const restored=resizeCourse(nine.holes,nine.reserve,18)
  assert.deepEqual(restored.holes[0],{par:3,si:10});assert.deepEqual(restored.holes[9],{par:5,si:1});assert.deepEqual(setupErrors({...r,holes:restored.holes}),{})
})
test('replacement preview differentiates removed and changed records without altering either source',()=>{
  const a={id:'a',title:'원본'},b={id:'b',title:'보존'},c={id:'c',title:'새 기록'}
  const current={rounds:[a,b],presets:[{id:'p',name:'룰'}]},incoming={rounds:[{...a,title:'변경'},c],presets:[]}
  assert.deepEqual(replacementImpact(current,incoming),{removedRounds:[b],changedRounds:[a],removedPresets:current.presets,changedPresets:[]});assert.equal(a.title,'원본')
})
test('history families include sibling corrections in saved order, preserving the original',()=>{
  const r={id:'a'},b={id:'b',previous:'a'},c={id:'c',previous:'a'},d={id:'d',previous:'b'},other={id:'x'}
  assert.deepEqual(roundFamilies([r,b,c,other,d]),[[other],[d,c,b,r]])
})
test('session draft reload preserves invalid numeric edits, rejects malformed payloads and reports denied writes',()=>{
  const items=new Map();globalThis.sessionStorage={getItem:k=>items.get(k)??null,setItem:(k,v)=>items.set(k,v),removeItem:k=>items.delete(k)}
  const r=round();r.holes[0].par=NaN;const draft={round:r,reserve:r.holes,next:'live'}
  assert.equal(saveDraft('setup-draft',draft),true);assert.ok(Number.isNaN(loadDraft('setup-draft',validSetup).round.holes[0].par))
  items.set('notch-setup-draft','{"round":{}}');assert.equal(loadDraft('setup-draft',validSetup),undefined)
  globalThis.sessionStorage.setItem=()=>{throw new DOMException('no','QuotaExceededError')};assert.equal(saveDraft('setup-draft',draft),false)
  delete globalThis.sessionStorage
})

test('a conceded match is ready for result review without inventing stroke scores',()=>{
  const r=round();r.holes=r.holes.slice(0,9);r.scores=r.holes.map(()=>[null,null]);r.rules.games=[{id:'m',type:'match',unit:10,pair:[0,1]}];r.concessions={m:{1:0,2:0,3:0,4:0,5:0}}
  assert.equal(roundStatus(r),'입력 완료 · 확정 전');assert.ok(r.scores.flat().every(v=>v===null))
})
