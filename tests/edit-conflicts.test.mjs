import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults} from '../src/engine.ts'
import {empty,savePreset} from '../src/records.ts'
import {applyCourse,editCourse,presetBase,presetMatchesBase,reviewCourse} from '../src/edit-conflicts.ts'

test('preset edits are tied to the original revision, including after restoring a different v1',()=>{
  const db=empty(), original=savePreset(db,'모임',defaults()), base=presetBase(original)
  assert.equal(presetMatchesBase(original,base),true)
  original.favorite=true
  assert.equal(presetMatchesBase(original,base),true)
  const alternate=structuredClone(original)
  alternate.revisions[0].rules.rate=13
  assert.equal(presetMatchesBase(alternate,base),false)
  savePreset(db,'모임',defaults(),original.id)
  assert.equal(presetMatchesBase(original,base),false)
  assert.equal(presetMatchesBase(undefined,base),false)
  assert.equal(presetMatchesBase(original,undefined),false)
  assert.equal(presetMatchesBase({...original,deleted:true},presetBase(original)),false)
})

test('course saves merge untouched fields and block a changed field or course length',()=>{
  const holes=[{par:4,si:1},{par:4,si:2}]
  const draft=editCourse(undefined,holes,0,'par',5)
  assert.deepEqual(applyCourse([{par:4,si:2},{par:3,si:1}],draft),[{par:5,si:2},{par:3,si:1}])
  const updated=[{par:3,si:1},holes[1]]
  assert.equal(reviewCourse(updated,draft).conflicts.length,1)
  assert.deepEqual(reviewCourse(updated,draft).holes[0],{par:5,si:1})
  assert.throws(()=>applyCourse(updated,draft),/다른 탭/)
  assert.equal(editCourse(draft,updated,0,'par',3),undefined)
  assert.deepEqual(applyCourse([{par:5,si:1},holes[1]],draft),[{par:5,si:1},holes[1]])
  assert.throws(()=>applyCourse([holes[0]],draft),/다른 탭/)
  assert.equal(holes[0].par,4)
})
