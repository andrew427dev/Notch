import test from 'node:test'
import assert from 'node:assert/strict'
import {calculate,defaults,ENGINE} from '../src/engine.ts'
import {readBackupSelection} from '../src/import-files.ts'
import {correction,empty,exportBackup,finalize,parseBackup} from '../src/records.ts'

function game(){
  return {id:'original',title:'한글 "키": { } [ ] \\',date:'2026-12-13',environment:'field',engine:ENGINE,revision:0,events:[],rules:defaults(),
    players:['가','나'].map((name,i)=>({id:'p'+i,name,handicap:0})),
    holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),scores:Array.from({length:9},()=>[4,4])}
}
const backup=(...rounds)=>exportBackup({...empty(),rounds})
// Force both readers with identical bytes. The separate archival test uses a real 20 MB+ file.
function read(raw,large){
  const file=new Blob([raw])
  return readBackupSelection(large?{size:20_000_001,stream:()=>file.stream()}:file,empty(),()=>true)
}
for(const large of [false,true]){
  const mode=large?'streamed':'small'
  test(mode+' backup rejects duplicate keys at every depth, including escaped equivalents',async()=>{
    const raw=backup(game())
    for(const duplicate of [
      raw.replace('"data":','"data": {}, "data":'),
      raw.replace('"rounds":','"rou\\u006eds": [], "rounds":'),
      raw.replace('"title":','"title": "lost", "title":'),
      raw.replace('"par":','"p\\u0061r": 5, "par":'),
      raw.replace('"data":','"extra": [{"a\\\"b": 1, "a\\u0022b": 2}], "data":')
    ]){
      await assert.rejects(read(duplicate,large),/중복/)
      assert.throws(()=>parseBackup(duplicate),/중복/)
    }
    assert.deepEqual((await read('\uFEFF'+raw,large)).rounds,[game()])
  })
  test(mode+' backup rejects damaged UTF-8 without substituting a player or course name',async()=>{
    const bytes=Buffer.from(backup(game()))
    bytes[bytes.indexOf('한글')]=0xff
    await assert.rejects(read(bytes,large),/UTF-8/)
  })
}
test('only canonical concession hole keys can be scored or restored in any points engine',()=>{
  const r=game()
  r.rules.games=[{id:'m',type:'match',unit:500,pair:[0,1]}]
  for(const engine of [ENGINE,'2.1.0','2.0.0','1.1.0','1.0.0']){
    r.engine=engine
    r.concessions={m:{1:0}}
    assert.deepEqual(parseBackup(backup(r)).rounds[0].concessions,r.concessions)
    for(const key of ['01','1.0','1e0','+1',' 1','0x1']){
      r.concessions={m:{[key]:0}}
      assert.throws(()=>calculate(r),/컨시드 홀/)
      assert.throws(()=>parseBackup(backup(r)),/컨시드 홀/)
    }
  }
})
test('a correction must identify the same round even when its parent follows it in the archive',()=>{
  const original=game()
  finalize(original)
  const child=correction(original)
  child.title='수정한 제목'
  child.players[0].name='수정한 이름'
  finalize(child)
  assert.deepEqual(parseBackup(backup(child,original)).rounds,[child,original])
  for(const change of [
    r=>{r.date='2026-12-12'},
    r=>{r.players[0].id='other'},
    r=>{r.players.reverse()},
    r=>{r.environment='screen'},
    r=>{r.holes.push(...r.holes.map(h=>({...h,si:h.si+9})));r.scores.push(...r.scores)}
  ]){
    const other=structuredClone(child)
    delete other.final
    change(other)
    finalize(other)
    const independent=structuredClone(other)
    delete independent.previous
    assert.equal(parseBackup(backup(independent,original)).rounds.length,2)
    assert.throws(()=>parseBackup(backup(other,original)),/정정/)
  }
})
