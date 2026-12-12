import test from 'node:test'
import assert from 'node:assert/strict'
import {retainedPhotoChoices,selectedPhotoPars} from '../src/photo-review.ts'
import {photoQuality,reviewPhotoQuality,tiltedGrid} from '../src/photo-quality.ts'

const candidate={hole:0,seat:0,notation:'relative',raw:'E',par:5,value:5,confidence:.9,bbox:[4,6,14,16]}
const y={'0-0':{cell:candidate,hash:'one'},'0-1':{manual:'8'}}
test('only an explicitly selected card supplies par, not omitted sources or manually entered gross scores',()=>{
  assert.deepEqual(selectedPhotoPars(y),new Map([[0,new Set([5])]]))
  assert.equal(selectedPhotoPars({'0-0':{manual:'5'}}).size,0)
  assert.equal(selectedPhotoPars({'0-0':{...y['0-0'],alternatives:['one','two']}}).size,0)
  assert.deepEqual(selectedPhotoPars({...y,'0-1':{cell:{...candidate,seat:1,par:3},hash:'two'}}).get(0),new Set([5,3]))
})
test('rescan keeps manual and identical source choices but never adopts replacement cells',()=>{
  assert.deepEqual(retainedPhotoChoices(y,[{hash:'one',cells:[structuredClone(candidate)]}]),y)
  const manual={'0-1':{manual:'8'}}
  assert.deepEqual(retainedPhotoChoices(y,[]),manual)
  for(const delta of [{par:4},{value:6},{seat:1},{raw:'+1'},{notation:'gross'},{confidence:.1},{bbox:[5,6,14,16]}]){
    assert.deepEqual(retainedPhotoChoices(y,[{hash:'one',cells:[{...candidate,...delta}]}]),manual)
  }
  assert.deepEqual(retainedPhotoChoices(y,[{hash:'two',cells:[candidate]}]),manual)
  assert.deepEqual(retainedPhotoChoices({'0-0':{...y['0-0'],alternatives:['one','two']}},[{hash:'one',cells:[candidate]}]),{})
})
test('grid tilt detection tolerates continuous ruling, empty cells, clipping and reversed slopes',()=>{
  const w=901,h=161
  for(const [rows,slope] of [[2,0],[8,0],[2,.035],[2,-.035],[4,.025]]){
    const ink=new Uint8Array(w*h)
    for(let x=0;x<w;x++)for(let j=0;j<=rows;j++){
      const y=Math.round(j*(h-1)/rows+slope*x)
      if(y>=0&&y<h)ink[y*w+x]=1
    }
    for(let x=0;x<w;x+=100)for(let y=0;y<h;y++)ink[y*w+x]=1
    assert.equal(tiltedGrid(ink,w,h,rows),slope!==0)
  }
  assert.equal(tiltedGrid(new Uint8Array(w*h),w,h,2),false)
})
test('quality warnings include low-confidence clusters, cropped mappings and no detected cells',()=>{
  const low={...candidate,confidence:.81},blank={...candidate,value:null}
  assert.deepEqual(reviewPhotoQuality(photoQuality([candidate,candidate,candidate,low]),4),[])
  assert.equal(reviewPhotoQuality(photoQuality([candidate,low,blank],true,true),3).length,3)
  assert.match(reviewPhotoQuality(photoQuality([],false,false),0)[0],/찾지 못했습니다/)
  assert.match(reviewPhotoQuality(photoQuality([candidate],false,true),1)[0],/잘렸거나/)
})
