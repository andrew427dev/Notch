import test from 'node:test'
import assert from 'node:assert/strict'
import {projectedScore,quickPhotoImpact,reviewChoice,unverifiedPhotoScores,validPhotoScore} from '../src/photo-review.ts'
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

test('par approval previews only additional auto scores, nearest loss and handicap reset, while protecting blanks',()=>{
  const round={
    players:['가','나','다','라'].map(name=>({id:name,name})),
    holes:[{par:3},{par:4}],scores:[[3,3,3,null],[4,4,5,4]],
    quick:{autoPar:{'0-0':true,'0-1':true,'1-1':true},nearest:{0:'다'},applied:true}
  }
  const original=structuredClone(round)
  const values={'0-0':'5'},pars=new Map([[0,new Set([5])]])
  assert.deepEqual(quickPhotoImpact(round,values,pars),{
    auto:[{hole:0,name:'나',before:3,after:5}],
    nearest:[{hole:0,name:'다'}],resetHandicap:true,parChanged:true
  })
  assert.deepEqual(unverifiedPhotoScores([0],round.scores,values),[{hole:0,seat:3}])
  assert.deepEqual(round,original)
  assert.equal(quickPhotoImpact(round,{'0-0':'3'},new Map()).resetHandicap,false)
  assert.equal(quickPhotoImpact(round,{'0-0':'4'},new Map()).resetHandicap,true)
  assert.equal(quickPhotoImpact({...round,quick:undefined},values,pars),undefined)
  assert.equal(quickPhotoImpact(round,values,new Map([[0,new Set([4,5])]])),undefined)
})

test('photo summaries distinguish visually identical names while nearest and score mapping preserve player IDs and seats',()=>{
  const round={
    players:[{id:'first',name:'민재'},{id:'second',name:'민재'.normalize('NFD')}],
    holes:[{par:3}],scores:[[3,3]],
    quick:{autoPar:{'0-0':true},nearest:{0:'second'},applied:false}
  }
  const original=structuredClone(round)
  const result=quickPhotoImpact(round,{'0-1':'5'},new Map([[0,new Set([5])]]))
  assert.equal(result.auto[0].name,'1번 민재')
  assert.equal(result.nearest[0].name,'2번 민재')
  assert.deepEqual(round,original)
})
