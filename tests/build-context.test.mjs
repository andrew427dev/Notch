import test from 'node:test'
import assert from 'node:assert/strict'
import {assertBuildContext} from '../scripts/build-context.mjs'
test('packaging rejects another commit, modified inputs or stale/missing build assets',()=>{
  const inputs={source:'a'.repeat(40),sourceStatus:'committed',inputSha256:'b'.repeat(64)},files={'index.html':'hash','sw.js':'cache'}
  const context={inputs,files}
  assert.doesNotThrow(()=>assertBuildContext(context,{...inputs},{...files}))
  for(const change of [{source:'c'.repeat(40)},{sourceStatus:'working-tree'},{inputSha256:'changed'}])assert.throws(()=>assertBuildContext(context,{...inputs,...change},files),/Source changed/)
  for(const changed of [{...files,'index.html':'changed'},{'index.html':'hash'},{...files,'stale.js':'old'}])assert.throws(()=>assertBuildContext(context,inputs,changed),/Build assets changed/)
  assert.throws(()=>assertBuildContext(undefined,inputs,files),/Source changed/)
})
