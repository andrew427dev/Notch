import test from 'node:test'
import assert from 'node:assert/strict'
import {projectedScore,reviewChoice,unverifiedPhotoScores,validPhotoScore} from '../src/photo-review.ts'
import {photoTargetKey,requirePhotoTarget} from '../src/photo-target.ts'
import {photoMappingError} from '../src/vision.ts'

test('a new card par reprojects relative choices once and never changes fixed gross or net scores',()=>{
  const even={value:4,raw:'E',notation:'relative'}
  for(const par of [3,4,5]){
    assert.equal(projectedScore(even,4,par),par)
    assert.equal(projectedScore({...even,raw:'-1',value:3},4,par),par-1)
    assert.equal(projectedScore({...even,raw:'+1',value:5},4,par),par+1)
    assert.equal(projectedScore({...even,par:5,value:5},4,par),par)
    for(const notation of ['gross','net'])assert.equal(projectedScore({...even,notation},4,par),4)
    assert.equal(projectedScore({...even,value:null},4,par),null)
  }
  assert.equal(projectedScore(even,4,undefined),4)
  assert.equal(validPhotoScore(String(projectedScore({...even,value:1},4,3))),false)
  assert.equal(validPhotoScore(String(projectedScore({...even,value:99},4,5))),false)
})

test('manual edits equal to an OCR candidate retain their actual origin and gross value',()=>{
  const cell={value:4,raw:'E',notation:'relative'}
  assert.deepEqual(reviewChoice({cell,hash:'chosen'},4,5),{value:'5',source:'ocr:chosen',adjusted:true})
  assert.deepEqual(reviewChoice({manual:'4'},4,5),{value:'4',source:'manual-photo',adjusted:false})
  for(const value of ['1','9','10','99'])assert.equal(validPhotoScore(value),true)
  for(const value of ['','0','-1','100','3.5','1e1','04',undefined])assert.equal(validPhotoScore(value),false)
})

test('covered holes protect unread, unselected and absent rows but preserve recorded and unrelated scores',()=>{
  const scores=[[null,null,5,null],[null,null,4,5],[null,null,null,null]]
  const values={'0-0':'10','0-1':'0','1-1':'4'}
  assert.deepEqual(unverifiedPhotoScores([0,0,1],scores,values),[{hole:0,seat:1},{hole:0,seat:3},{hole:1,seat:0}])
  assert.deepEqual(scores,[[null,null,5,null],[null,null,4,5],[null,null,null,null]])
})

test('short grids stay valid and changed quick-round settings invalidate photo approval',()=>{
  for(const holes of [3,6,9,18]){
    const grid={layout:'grid',rows:4,cols:Math.min(9,holes),firstRow:0,firstCol:0,firstHole:0,crop:[0,0,100,100]}
    assert.equal(photoMappingError(grid,holes),undefined)
    assert.match(photoMappingError({...grid,firstHole:holes},holes),/일반 표/)
  }
  const round={players:[],holes:[],quick:{unit:500,blocked:{}}}
  const expected=photoTargetKey(round)
  round.quick.blocked['0-1']=true
  assert.throws(()=>requirePhotoTarget(round,expected),/라운드가 변경/)
})
