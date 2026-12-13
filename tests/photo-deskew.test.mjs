import test from 'node:test'
import assert from 'node:assert/strict'
import {deskewGrid,reviewPhotoQuality} from '../src/photo-quality.ts'
import {findHoleHeader,photoMappingError,checkPrintedTotal} from '../src/vision.ts'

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

test('extra PAR or metadata rows require an exact first-player offset',()=>{
  for(const par of [[4,4,3,5,4,3,4,5,4],Array(9).fill(4)]){
    assert.equal(findHoleHeader([front,par],4,grid,9),'ambiguous')
    assert.equal(findHoleHeader([par],3,grid,9),'ambiguous')
    assert.equal(findHoleHeader([par],3,{...grid,rows:3},9),'ambiguous')
    assert.equal(findHoleHeader([par],3,{...grid,rows:3,firstRow:1},9),undefined)
    assert.equal(findHoleHeader([front,front],4,grid,9),'ambiguous')
    const offset={...grid,firstRow:1}
    assert.deepEqual(findHoleHeader([front,par],4,offset,9),{row:0,col:0,hole:0,length:9})
    for(const rowCount of [3,5])assert.equal(findHoleHeader([front,par],rowCount,offset,9),'ambiguous')
  }
})

test('a damaged header cannot fall through to player scores after cropping',()=>{
  for(const header of [front,back]){
    for(const damaged of [[null,...header.slice(1)],[7,...header.slice(1)],[header[0],null,...header.slice(2)],[null,null,...header.slice(2)],header.slice(1)]){
      for(const rowCount of [2,3])assert.equal(findHoleHeader([damaged],rowCount,grid,18),'ambiguous')
    }
  }
})

test('quick games cannot import net scores and a total cannot be the first score',()=>{
  const settings={...grid,firstHole:0,crop:[0,0,100,100]}
  for(const layout of ['grid','personal','auto']){
    const net={...settings,layout,notation:'net'}
    assert.match(photoMappingError({...net,quick:true},18),/간편 경기.*네트/)
    assert.equal(photoMappingError({...net,quick:false},18),undefined)
    assert.equal(photoMappingError({...net,quick:true,notation:'gross'},18),undefined)
  }
  assert.match(photoMappingError({...settings,total:true,firstCol:8},9),/일반 표/)
})

test('printed totals compare raw net and relative scores before converting to gross',()=>{
  const net=[{raw:'3',value:4},{raw:'0',value:1},{raw:'-1',value:1}]
  assert.deepEqual(checkPrintedTotal(net,'2'),{sum:2,verified:true})
  assert.deepEqual(checkPrintedTotal(net,'6'),{sum:2,verified:false})
  const relative=[{raw:'E',value:4},{raw:'+2',value:6},{raw:'-2',value:2}]
  for(const total of ['0','E'])assert.deepEqual(checkPrintedTotal(relative,total),{sum:0,verified:true})
  for(const total of ['9',undefined,'+'])assert.deepEqual(checkPrintedTotal(relative,total),{sum:0,verified:false})
  assert.deepEqual(checkPrintedTotal([{raw:'3',value:null}],'3'),{sum:null,verified:false})
  assert.deepEqual(checkPrintedTotal([], '0'),{sum:null,verified:false})
})

test('mapping guidance explains both a held scan and the order check',()=>{
  const quality={weak:0,partial:true,skewed:false,ambiguousRows:true}
  const reasons=reviewPhotoQuality(quality,0)
  assert.equal(reasons.length,1)
  assert.match(reasons[0],/PAR.*첫 선수 행.*2.*해제/)
  assert.match(reviewPhotoQuality({weak:0,partial:false,skewed:false,checkRows:true},18)[0],/PAR.*순서/)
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
