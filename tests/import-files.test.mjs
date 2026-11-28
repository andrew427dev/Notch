import test from 'node:test'
import assert from 'node:assert/strict'
import {readBackupSelection,readPhotoSelection} from '../src/import-files.ts'
import {empty,exportBackup} from '../src/records.ts'
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}}
test('a late backup read cannot replace a newer selection or a cancelled preview',async()=>{
  const old=deferred();let generation=1
  const pending=readBackupSelection({size:1,text:()=>old.promise},empty(),()=>generation===1)
  generation=2
  const latest=await readBackupSelection({size:1,text:async()=>exportBackup(empty())},empty(),()=>generation===2)
  assert.deepEqual(latest,empty());old.resolve('invalid older JSON')
  await assert.rejects(pending,{name:'AbortError'})
})
test('leaving during photo preparation returns no allocatable photo result',async()=>{
  const slow=deferred();let active=true
  const pending=readPhotoSelection([{size:1,arrayBuffer:()=>slow.promise}],[],()=>active)
  active=false;slow.resolve(new Uint8Array([1]).buffer)
  await assert.rejects(pending,{name:'AbortError'})
})
test('photo selection deduplicates before capacity checks and preserves all-or-nothing preparation',async()=>{
  const file={size:1,arrayBuffer:async()=>new Uint8Array([1]).buffer}
  const first=await readPhotoSelection([file],[],()=>true)
  const hashes=[first.selected[0].hash,...Array.from({length:11},(_,i)=>String(i))]
  assert.deepEqual(await readPhotoSelection([file],hashes,()=>true),{selected:[],duplicates:1})
  await assert.rejects(readPhotoSelection([{size:1,arrayBuffer:async()=>new Uint8Array([2]).buffer}],hashes,()=>true),/最大|최대/)
  await assert.rejects(readPhotoSelection([{size:17*1024*1024,arrayBuffer:async()=>{throw Error('must not read')}}],[],()=>true),/16MB/)
})
