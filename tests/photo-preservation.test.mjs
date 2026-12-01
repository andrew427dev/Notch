import test from 'node:test'
import assert from 'node:assert/strict'
import {photoTargetKey,requirePhotoTarget} from '../src/photo-target.ts'
import {personalScore,photoMappingError} from '../src/vision.ts'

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

test('personal cards use the complete two panels regardless of a previous manual grid',()=>{
  const general={rows:2,cols:9,firstRow:0,firstCol:0,firstHole:9,crop:[0,0,100,100]}
  assert.equal(photoMappingError(general,18),undefined)
  for(const layout of ['auto','grid']){
    assert.match(photoMappingError({...general,layout,firstCol:9},18),/일반 표/)
  }
  const personal={...general,layout:'personal',firstRow:4,firstCol:9,firstHole:40}
  assert.equal(photoMappingError(personal,18),undefined)
  assert.match(photoMappingError(personal,9),/18홀/)
  assert.match(photoMappingError({...personal,crop:[60,0,60,100]},18),/인식 영역/)
  assert.match(photoMappingError({...general,crop:[0,NaN,100,100]},18),/인식 영역/)
})
