import test from 'node:test'
import assert from 'node:assert/strict'
import {deskewGrid,reviewPhotoQuality} from '../src/photo-quality.ts'
import {findHoleHeader} from '../src/vision.ts'

const grid={firstRow:0,rows:2,order:[0,1],cols:9,firstCol:0}
const front=[1,2,3,4,5,6,7,8,9],back=[10,11,12,13,14,15,16,17,18]
test('a sequence of actual scores cannot steal another player’s row',()=>{
  for(const scores of [[1,2,3,4,4,4,4,4,4],[10,11,12,5,6,7,8,4,4]]){
    assert.equal(findHoleHeader([scores],2,grid,18),undefined)
  }
  assert.equal(findHoleHeader([front],2,grid,9),'ambiguous')
  assert.equal(findHoleHeader([back],1,grid,18),'ambiguous')
  assert.equal(findHoleHeader([front.slice(0,3)],2,{...grid,cols:3},3),'ambiguous')
  assert.equal(findHoleHeader([[1,2,3,null,5,6,7,8,9]],3,grid,9),'ambiguous')
})

test('full printed headers need enough rows for the mapped players and offsets',()=>{
  assert.deepEqual(findHoleHeader([front],3,grid,9),{row:0,col:0,hole:0,length:9})
  const configured={...grid,firstRow:1,rows:3,firstCol:1,cols:11,total:true}
  const rows=[[],[null,...back,45]]
  assert.equal(findHoleHeader(rows,4,configured,18),'ambiguous')
  assert.deepEqual(findHoleHeader(rows,5,configured,18),{row:1,col:1,hole:9,length:9})
})

const w=901,h=161
function sample(slopes,offset=0){
  const mask=new Uint8Array(w*h)
  function mark(x,y){
    const py=Math.round(y)
    if(py>=0&&py<h)mask[py*w+x]=1
  }
  for(let x=0;x<w;x++){
    for(const [row,slope] of slopes.entries())mark(x,80*row+offset+slope*x)
    if(x%100===0)for(let y=0;y<h;y++)mark(x,y)
  }
  return {mask,mark}
}

test('rectify both directions without changing the source or filling missing pixels',()=>{
  for(const [slope,offset] of [[.035,0],[-.035,0],[-.02,0],[-.035,31.5]]){
    const {mask,mark}=sample([slope,slope,slope],offset)
    const markers=[]
    for(let x=50;x<w;x+=100)for(const y of [40,120]){
      mark(x,y+offset+slope*x)
      markers.push([x,y])
    }
    const original=mask.slice(),result=deskewGrid(mask,w,h,2,true)
    assert.equal(result.skewed,true)
    assert.ok(result.shifts)
    assert.notEqual(result.mask,mask)
    assert.deepEqual(mask,original)
    for(const [x,y] of markers){
      const dy=result.shifts[x],py=Math.round(y+offset+slope*x)
      assert.ok(Math.abs(py-dy-y)<=1)
      assert.equal(result.mask[(py-dy)*w+x],1)
      for(let row=0;row<h;row++){
        const source=row+dy
        assert.equal(result.mask[row*w+x],source<0||source>=h?0:original[source*w+x])
      }
    }
  }
})

test('warn without warping single, inconsistent, steep or manually mapped grids',()=>{
  for(const [slopes,auto] of [[[.035],true],[[.025,.04],true],[[.10,.10,.10],true],[[.035,.035,.035],false]]){
    const {mask}=sample(slopes)
    const result=deskewGrid(mask,w,h,2,auto)
    assert.equal(result.skewed,true)
    assert.equal(result.shifts,null)
    assert.equal(result.mask,mask)
  }
})

test('straight tables, noise and disconnected dashes never trigger correction',()=>{
  const dashes=new Uint8Array(w*h)
  for(const x of [36,243,450,657,864])for(let d=-9;d<=9;d++)for(const row of [0,80]){
    dashes[(row+Math.round(.035*(x+d)))*w+x+d]=1
  }
  for(const mask of [sample([0,0,0]).mask,new Uint8Array(w*h),dashes,new Uint8Array(16)]){
    assert.deepEqual(deskewGrid(mask,w,h,2,true),{mask,skewed:false,shifts:null})
  }
})

test('warnings distinguish corrections from retakes and flag unchecked totals',()=>{
  const quality={weak:0,skewed:true,partial:true,corrected:true,uncheckedTotals:2}
  const reasons=reviewPhotoQuality(quality,18)
  assert.match(reasons[0],/보정했습니다/)
  assert.match(reasons[1],/잘렸거나/)
  assert.match(reasons[2],/합계.*2개.*직접 입력/)
  assert.match(reviewPhotoQuality({...quality,corrected:false},18)[0],/다시 촬영/)
  assert.deepEqual(reviewPhotoQuality({weak:0,partial:false,skewed:false,uncheckedTotals:0},18),[])
})
