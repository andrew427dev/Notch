import test from 'node:test'
import assert from 'node:assert/strict'
import {PHOTO_LIMITS,photoDimensions,photoTask,moveCropCorner} from '../src/photo-limits.ts'
import {readPhotoSelection} from '../src/import-files.ts'

const png=(width,height)=>{const bytes=new Uint8Array(32),view=new DataView(bytes.buffer);bytes.set([137,80,78,71,13,10,26,10]);view.setUint32(8,13);bytes.set([73,72,68,82],12);view.setUint32(16,width);view.setUint32(20,height);return bytes.buffer}
test('image headers reject oversized allocations before a decoder is called',async()=>{
  let decoded=0
  for(const [w,h] of [[6000,4001],[10001,1],[0,100]]){
    const bytes=png(w,h)
    await assert.rejects(readPhotoSelection([{size:bytes.byteLength,arrayBuffer:async()=>bytes}],[],()=>true,async()=>{decoded++;return true},{dimensions:photoDimensions}),/화소/)
  }
  assert.equal(decoded,0)
  assert.deepEqual(photoDimensions(png(6000,4000)),{width:6000,height:4000})
})
test('photo budgets reject cumulative bytes and pixels before decoding the excess file',async()=>{
  const bytes=png(4000,3000),file={size:1024,arrayBuffer:async()=>bytes};let decoded=0
  for(const budget of [{bytes:PHOTO_LIMITS.totalBytes,pixels:0},{pixels:PHOTO_LIMITS.totalPixels,bytes:0}]){
    await assert.rejects(readPhotoSelection([file],[],()=>true,async()=>{decoded++;return true},{...budget,dimensions:photoDimensions}),/합계/)
  }
  assert.equal(decoded,0)
  const added=await readPhotoSelection([file],[],()=>true,async()=>true,{dimensions:photoDimensions})
  const deduped=await readPhotoSelection([file],[added.selected[0].hash],()=>true,async()=>{throw Error('must not decode duplicate')},{bytes:PHOTO_LIMITS.totalBytes,pixels:PHOTO_LIMITS.totalPixels,dimensions:photoDimensions})
  assert.equal(deduped.duplicates,1)
})
test('a thirteenth unique image is rejected before inspecting or decoding it',async()=>{
  const file={size:1,arrayBuffer:async()=>new Uint8Array([91]).buffer}
  let inspected=0,decoded=0
  await assert.rejects(readPhotoSelection([file],Array.from({length:12},(_,i)=>String(i)),()=>true,async()=>{decoded++;return true},{dimensions:()=>{inspected++;return {width:1,height:1}}}),/최대 12장/)
  assert.equal(inspected,0);assert.equal(decoded,0)
})
test('JPEG and WebP dimensions use encoded content instead of filename and MIME',()=>{
  const jpeg=new Uint8Array([255,216,255,224,0,4,0,0,255,194,0,8,8,1,144,2,88,3])
  assert.deepEqual(photoDimensions(jpeg.buffer),{width:600,height:400})
  const webp=new Uint8Array(30);webp.set(Buffer.from('RIFF'),0);webp.set(Buffer.from('WEBPVP8X'),8);webp[24]=255;webp[27]=127
  assert.deepEqual(photoDimensions(webp.buffer),{width:256,height:128})
  webp[20]=2;assert.throws(()=>photoDimensions(webp.buffer),/움직이는/)
  assert.throws(()=>photoDimensions(new Uint8Array([1,2,3]).buffer),{name:'NotSupportedError'})
})
test('cancel and timeout stop awaiting photo work even if the underlying read never returns',async()=>{
  const controller=new AbortController(),never=new Promise(()=>{})
  const pending=photoTask(never,controller.signal,1000,'timeout')
  controller.abort();await assert.rejects(pending,{name:'AbortError'})
  await assert.rejects(photoTask(never,new AbortController().signal,5,'photo timeout'),/photo timeout/)
  assert.equal(await photoTask(Promise.resolve(42),new AbortController().signal,1000,'timeout'),42)
})
test('visual crop corners clamp within the rotated percentage space without crossing edges',()=>{
  assert.deepEqual(moveCropCorner([0,0,100,100],0,20,30),[20,30,100,100])
  assert.deepEqual(moveCropCorner([20,30,80,90],2,10,15),[20,30,21,31])
  assert.deepEqual(moveCropCorner([20,30,80,90],0,100,100),[79,89,80,90])
  assert.deepEqual(moveCropCorner([0,0,100,100],1,73.4,-5),[0,0,73,100])
  assert.deepEqual(moveCropCorner([0,0,100,100],0,NaN,20),[0,0,100,100])
  assert.deepEqual(moveCropCorner([100,0,50,100],2,40,80),[50,0,51,80])
  assert.deepEqual(moveCropCorner([NaN,Infinity,NaN,-Infinity],0,20,30),[20,30,100,100])
  assert.deepEqual(moveCropCorner([100,100,100,100],2,200,200),[99,99,100,100])
})
