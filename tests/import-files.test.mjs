import test from 'node:test'
import assert from 'node:assert/strict'
import {readBackupSelection,readPhotoSelection} from '../src/import-files.ts'
import {empty,exportBackup} from '../src/records.ts'
const readable=async()=>true
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}}
test('a late backup read cannot replace a newer selection or a cancelled preview',async()=>{
  const old=deferred();let generation=1
  const pending=readBackupSelection({size:1,arrayBuffer:()=>old.promise},empty(),()=>generation===1)
  generation=2
  const latest=await readBackupSelection(new Blob([exportBackup(empty())]),empty(),()=>generation===2)
  assert.deepEqual(latest,empty());old.resolve(new Uint8Array([0xff]).buffer)
  await assert.rejects(pending,{name:'AbortError'})
})
test('leaving during photo preparation returns no allocatable photo result',async()=>{
  const slow=deferred();let active=true
  const pending=readPhotoSelection([{size:1,arrayBuffer:()=>slow.promise}],[],()=>active,readable)
  active=false;slow.resolve(new Uint8Array([1]).buffer)
  await assert.rejects(pending,{name:'AbortError'})
})
test('photo selection deduplicates before capacity checks and preserves all-or-nothing preparation',async()=>{
  const file={size:1,arrayBuffer:async()=>new Uint8Array([1]).buffer}
  const first=await readPhotoSelection([file],[],()=>true,readable)
  const hashes=[first.selected[0].hash,...Array.from({length:11},(_,i)=>String(i))]
  assert.deepEqual(await readPhotoSelection([file],hashes,()=>true,readable),{selected:[],duplicates:1,unreadable:[]})
  await assert.rejects(readPhotoSelection([{size:1,arrayBuffer:async()=>new Uint8Array([2]).buffer}],hashes,()=>true,readable),/最大|최대/)
  await assert.rejects(readPhotoSelection([{size:17*1024*1024,arrayBuffer:async()=>{throw Error('must not read')}}],[],()=>true,readable),/16MB/)
})

test('unreadable files do not consume photo capacity and late validation cannot revive a cancelled selection',async()=>{
  const files=['document','camera'].map(name=>new File([name],name,{type:''}))
  const hashes=Array.from({length:11},(_,i)=>String(i))
  const result=await readPhotoSelection(files,hashes,()=>true,async file=>file.name==='camera')
  assert.deepEqual(result.unreadable,[0])
  assert.deepEqual(result.selected.map(entry=>entry.index),[1])
  const running=deferred(),finish=deferred()
  let active=true
  const pending=readPhotoSelection(files,[],()=>active,async()=>{running.resolve();return finish.promise})
  await running.promise
  active=false;finish.resolve(true)
  await assert.rejects(pending,{name:'AbortError'})
})
