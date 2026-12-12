import test from 'node:test'
import assert from 'node:assert/strict'
import {homeTargets,archiveSet} from '../src/home-archive.ts'
const card=(id,extra={})=>({id,scores:[[null,null]],...extra})
test('a completed ledger remains accessible while another blank game is resumable',()=>{
  const idle=card('idle'),done=card('done',{final:{}})
  for(const rounds of [[idle,done],[done,idle]]){
    assert.deepEqual(homeTargets(rounds,new Set()),{current:idle,resultRound:done,latest:done})
    assert.deepEqual(homeTargets(rounds,new Set(['idle','done'])),{current:undefined,resultRound:done,latest:done})
  }
})
test('a newer game with real strokes or a concession can be the current result',()=>{
  for(const active of [card('scores',{scores:[[4,null]]}),card('match',{concessions:{g:{1:0}}})]){
    const rounds=[card('completed',{final:{}}),active]
    assert.equal(homeTargets(rounds,new Set()).resultRound,active)
    assert.equal(homeTargets(rounds,new Set([active.id])).resultRound,rounds[0])
  }
  assert.deepEqual(homeTargets([card('hidden')],new Set(['hidden'])),{current:undefined,resultRound:undefined,latest:undefined})
})
test('malformed preferences keep the library accessible',()=>{
  for(const value of [null,'','{}','[','[false,null,2]'])assert.equal(archiveSet(value).size,0)
  assert.deepEqual([...archiveSet('["a","a","b"]')],['a','b'])
})
