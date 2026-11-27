import test from 'node:test'
import assert from 'node:assert/strict'
import {finalRoundsForStats} from '../src/statistics.ts'

test('statistics counts one finalized round per correction family, including sibling copies',()=>{
  const root={id:'original',final:{}},a={id:'a',previous:'original',final:{}},b={id:'b',previous:'original',final:{}},other={id:'other',final:{}}
  assert.deepEqual(finalRoundsForStats([root,a,b,other]).map(r=>r.id),['b','other'])
  assert.deepEqual(finalRoundsForStats([root,a,b,{id:'draft',previous:'b'}]).map(r=>r.id),['b'])
  assert.deepEqual(finalRoundsForStats([root,a,b,{id:'a2',previous:'a',final:{}}]).map(r=>r.id),['a2'])
})
