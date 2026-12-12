import test from 'node:test'
import assert from 'node:assert/strict'
import {empty} from '../src/records.ts'
import {sameRestoreSnapshot} from '../src/storage.ts'

test('a reviewed backup must match both current data and the precise legacy recovery copy',()=>{
  const source={current:{...empty(),revision:4},point:{createdAt:'2026-12-13T00:00:00.000Z',data:{...empty(),revision:3}}}
  const reordered=structuredClone(source)
  reordered.point.data=Object.fromEntries(Object.entries(reordered.point.data).reverse())
  assert.equal(sameRestoreSnapshot(source,reordered),true)
  assert.equal(sameRestoreSnapshot({current:empty()},{current:empty()}),true)
  for(const change of [
    s=>s.current.revision++,
    s=>s.current.rounds.push({id:'a'}),
    s=>s.point.data.rounds.push({id:'b'}),
    s=>s.point.data.revision++,
    s=>s.point.createdAt='2026-12-13T00:01:00.000Z',
    s=>delete s.point
  ]){
    const other=structuredClone(source)
    change(other)
    assert.equal(sameRestoreSnapshot(source,other),false)
  }
})
