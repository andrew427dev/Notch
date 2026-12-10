import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,ENGINE} from '../src/engine.ts'
import {setScore} from '../src/records.ts'
import {currentHole,rememberHole} from '../src/ux.ts'

const fixture=(id='round')=>({id,title:'입력 위치',date:'2026-12-10',revision:0,events:[],engine:ENGINE,
  players:Array.from({length:4},(_,i)=>({id:String(i),name:'선수 '+(i+1),handicap:0})),
  holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),
  scores:Array.from({length:9},()=>[null,null,null,null]),rules:defaults()})

test('pinning a recovered hole keeps the last player’s consecutive score edits in that hole',()=>{
  const round=fixture(),positions=rememberHole(round,{})
  for(let seat=0;seat<4;seat++)setScore(round,currentHole(round,positions),seat,4,'manual')
  assert.equal(currentHole(round,positions),0)
  setScore(round,currentHole(round,positions),3,5,'manual')
  setScore(round,currentHole(round,positions),3,6,'manual')
  assert.deepEqual(round.scores[0],[4,4,4,6])
  assert.deepEqual(round.scores[1],[null,null,null,null])
  assert.equal(rememberHole(round,positions),positions)
})

test('direct/restored entry recovers the first missing hole once, including imported special IDs',()=>{
  for(const id of ['constructor','__proto__','toString','round']){
    const round=fixture(id)
    round.scores[0]=[4,4,4,4]
    const initial={kept:5},positions=rememberHole(round,initial)
    assert.equal(currentHole(round,positions),1)
    assert.deepEqual(initial,{kept:5})
    for(let seat=0;seat<4;seat++)setScore(round,1,seat,4,'manual')
    assert.equal(currentHole(round,positions),1)
    assert.equal(rememberHole(round,positions),positions)
    const moved={...positions,[id]:2}
    assert.equal(currentHole(round,moved),2)
    assert.equal(rememberHole(round,moved),moved)
  }
})

test('completing the last recovered hole does not jump back to the first hole or finalize',()=>{
  const round=fixture()
  for(let hole=0;hole<8;hole++)round.scores[hole]=[4,4,4,4]
  const positions=rememberHole(round,{})
  assert.equal(currentHole(round,positions),8)
  for(let seat=0;seat<4;seat++)setScore(round,8,seat,4,'manual')
  assert.equal(currentHole(round,positions),8)
  assert.equal(rememberHole(round,positions),positions)
  assert.equal(round.scores.flat().filter(v=>v!==null).length,36)
  assert.equal(round.final,undefined)
})
