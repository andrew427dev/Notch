import test from 'node:test'
import assert from 'node:assert/strict'
import {photoTargetKey,requirePhotoTarget} from '../src/photo-target.ts'
import {personalScore} from '../src/vision.ts'

test('photo approval rejects restored rounds with reused ID and revision',()=>{
  const original={
    id:'synthetic',revision:9,title:'QA',date:'2026-12-01',environment:'screen',engine:'2.1.0',
    players:[{id:'a',name:'가',handicap:1},{id:'b',name:'나',handicap:0}],
    holes:[{par:4,si:1}],scores:[[4,3]],rules:{basis:'gross'}
  }
  const expected=photoTargetKey(original)
  assert.doesNotThrow(()=>requirePhotoTarget(structuredClone(original),expected))
  for (const change of [
    round=>round.players.reverse(), round=>round.scores[0].reverse(),
    round=>{round.holes[0].par=3}, round=>{round.players[0].handicap=0},
    round=>{round.rules.basis='net'}, round=>{round.final={complete:true}}
  ]) {
    const replacement=structuredClone(original)
    change(replacement)
    assert.throws(()=>requirePhotoTarget(replacement,expected),/라운드가 변경/)
  }
  assert.throws(()=>requirePhotoTarget(undefined,expected),/라운드가 변경/)
})

test('two-panel scores respect the selected basis and the default relative format',()=>{
  assert.equal(personalScore('4','gross',4,1),4)
  assert.equal(personalScore('4','net',4,1),5)
  assert.equal(personalScore('1',undefined,4,1),5)
  assert.equal(personalScore('0',undefined,4,1),4)
  assert.equal(personalScore('-1','relative',4,1),3)
  assert.equal(personalScore('E','relative',5),5)
  assert.equal(personalScore('0','gross',4,1),null)
  assert.equal(personalScore('0','net',4,1),1)
  assert.equal(personalScore('1','relative',undefined,1),null)
  assert.equal(personalScore(undefined,'gross',4,1),null)
})
