import test from 'node:test'
import assert from 'node:assert/strict'
import {calculate,defaults} from '../src/engine.ts'

// Expected values were fixed in the course handoff before execution.
// These are synthetic rules, not a claim about a real group's conventions.
test('F1 hand-calculated baseline and targeted multiplier with unscaled birdie',()=>{
  const a=[4,3,5,4,4,4,4,4,4],b=[5,4,4,4,4,4,4,4,4]
  const rules=defaults();rules.games[0].unit=10
  const round={players:[{id:'a',name:'선수 가',handicap:0},{id:'b',name:'선수 나',handicap:0}],holes:a.map((_,i)=>({par:4,si:i+1})),scores:a.map((v,i)=>[v,b[i]]),rules}
  const base=calculate(round)
  assert.deepEqual(base.totals,[10,-10])
  assert.deepEqual(base.entries.map(e=>[e.hole,e.from,e.to,e.points]),[[1,1,0,10],[2,1,0,10],[3,0,1,10]])
  rules.factors=[{id:'hole2',trigger:'manual',holes:[2],factor:2,timing:'current',basis:'gross',targets:['stroke']}]
  Object.assign(rules.bonus,{birdie:20,targets:['stroke'],scale:false})
  const modified=calculate(round)
  assert.deepEqual(modified.totals,[40,-40])
  assert.deepEqual(modified.entries.filter(e=>e.hole===2).map(e=>[e.from,e.to,e.points]),[[1,0,20],[1,0,20]])
  assert.equal(modified.totals[0]-base.totals[0],30)
})
