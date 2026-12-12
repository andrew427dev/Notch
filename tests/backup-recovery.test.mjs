import test from 'node:test'
import assert from 'node:assert/strict'
import {finalRoundsForStats} from '../src/statistics.ts'
import {defaults} from '../src/engine.ts'
import {empty,setScore,finalize,exportBackup,parseBackup,applyBackup,copyPresetName,repairDuplicateRounds,mergeBackup,savePreset} from '../src/records.ts'
import {readBackupSelection} from '../src/import-files.ts'
import {readLargeBackup} from '../src/backup-reader.ts'

function round(id,playerCount=2,holes=9){
  return {id,title:'8인 합성 라운드',date:'2026-12-01',environment:'field',engine:'2.1.0',revision:0,events:[],rules:defaults(),
    players:Array.from({length:playerCount},(_,i)=>({id:'p'+i,name:'선수'+i,handicap:0})),
    holes:Array.from({length:holes},(_,i)=>({par:4,si:i+1})),
    scores:Array.from({length:holes},()=>Array(playerCount).fill(null))}
}
test('historical indented 20MB+ UTF-8 schema-1 archive streams back with events and ledgers intact',async()=>{
  const r=round('r',8,18)
  for(let h=0;h<18;h++)for(let s=0;s<8;s++)setScore(r,h,s,3+(s+h)%8)
  finalize(r)
  const original={...empty(),rounds:Array.from({length:145},(_,i)=>({...r,id:'round-'+i}))}
  const blob=new Blob([exportBackup(original)])
  assert.ok(blob.size>20_000_000)
  const restored=await readBackupSelection({size:blob.size,stream:()=>blob.stream(),text:()=>{throw Error('full file read')}},empty(),()=>true)
  assert.equal(restored.rounds.length,145)
  assert.deepEqual(restored.rounds.at(-1),original.rounds.at(-1))
  assert.deepEqual(restored.rounds[0].final,original.rounds[0].final)
})
test('streaming JSON keeps delimiters and multibyte characters split across single-byte chunks, rejects trailing garbage',async()=>{
  const db={...empty(),rounds:[{...round('a'),title:'가"나} [\\ 다'}]}
  function bytes(text){
    const data=new TextEncoder().encode(text);let i=0
    return {stream:()=>new ReadableStream({pull(c){if(i===data.length)c.close();else {c.enqueue(data.slice(i,i+1));i++}}})}
  }
  const v=await readLargeBackup(bytes(exportBackup(db)),()=>true)
  assert.deepEqual(v.data.rounds[0],db.rounds[0])
  for(const s of ['{"data":{"rounds":[{},]}}','{"format":"ok"}true','{"data":{"rounds":[{"x":]}}]}}'])
    await assert.rejects(()=>readLargeBackup(bytes(s),()=>true))
  await assert.rejects(()=>readLargeBackup(bytes(exportBackup(db)),()=>false),{name:'AbortError'})
})
test('unambiguous damaged duplicate IDs get deterministic distinct aliases; ambiguous correction fails without guessing',()=>{
  const original=round('r')
  const library={...empty(),rounds:[original,{...original,title:'두 번째'},round('r~1')]}
  let aliases=0
  const repaired=parseBackup(exportBackup(library),count=>aliases=count)
  assert.equal(aliases,1);assert.deepEqual(repaired.rounds.map(r=>r.id),['r','r~2','r~1'])
  assert.equal(repaired.rounds[1].title,'두 번째');assert.equal(library.rounds[1].id,'r')
  assert.deepEqual(parseBackup(exportBackup(repaired)),repaired)
  assert.deepEqual(repairDuplicateRounds(repaired.rounds),{rounds:repaired.rounds,count:0})
  library.rounds.push({...round('child'),previous:'r'})
  assert.throws(()=>parseBackup(exportBackup(library)),/정정 사본/)
})
test('missing historic engine is rejected and frozen JSON object key order is immaterial; modified points still fail',()=>{
  const r=round('r');r.scores=r.scores.map(()=>[4,5]);finalize(r)
  r.final=Object.fromEntries(Object.entries(r.final).reverse())
  const db={...empty(),rounds:[r]}
  assert.equal(parseBackup(exportBackup(db)).rounds[0].engine,'2.1.0')
  r.final.entries.reverse();assert.throws(()=>parseBackup(exportBackup(db)),/검산/)
  for(const engine of [undefined,null,'']){r.engine=engine;assert.throws(()=>parseBackup(exportBackup(db)),/엔진/)}
})
test('an identical restore signals no storage write, including key-reordered JSON or differing library revision',()=>{
  const a={...empty(),rounds:[round('a')]},b={...empty(),rounds:[round('b')]}
  assert.equal(applyBackup(a,b,'replace'),true)
  const same={...structuredClone(b),revision:79}
  same.rounds[0]=Object.fromEntries(Object.entries(same.rounds[0]).reverse())
  const before=structuredClone(a)
  assert.equal(applyBackup(a,same,'merge'),false)
  assert.equal(applyBackup(a,same,'replace'),false)
  assert.deepEqual(a,before)
})
test('copy names within the original name limit even at a surrogate-pair boundary',()=>{
  for(const name of ['가'.repeat(80),'a'.repeat(76)+'😀ab','모임']){
    const copy=copyPresetName(name)
    assert.ok(copy.endsWith(' 복사')&&copy.length<=80&&copy.isWellFormed())
  }
})

test('restore reserves incoming IDs, preserves repaired duplicates and remaps each preset and correction separately',()=>{
  const local={...empty(),rounds:[{...round('a'),title:'기존 기록'}]}
  const preset=savePreset(local,'기존 규칙',defaults())
  preset.id='p'
  const raw=empty()
  raw.presets=[{...preset,name:'가져온 규칙'},{...preset,id:'p~1',name:'가져온 규칙'}]
  raw.rounds=[round('a'),round('a'),{...round('child'),previous:'a~1',preset:{id:'p~1',version:1}}]
  const incoming=parseBackup(exportBackup(raw))
  const m=mergeBackup(local,incoming)
  assert.deepEqual([m.added,m.skipped,m.conflicts],[5,0,2])
  assert.deepEqual(m.data.rounds.map(r=>r.id),['a','a~2','a~1','child'])
  assert.deepEqual(m.data.presets.map(p=>p.id),['p','p~2','p~1'])
  assert.equal(m.data.rounds.at(-1).previous,'a~1')
  assert.equal(m.data.rounds.at(-1).preset.id,'p~1')
  assert.deepEqual(parseBackup(exportBackup(m.data)),m.data)
  const repeat=mergeBackup(m.data,incoming)
  assert.deepEqual([repeat.added,repeat.skipped],[0,5])
})

test('maximum-length IDs sharing an alias prefix never consume the same conflict copy',()=>{
  const ids=['a'.repeat(199)+'x','a'.repeat(199)+'y']
  const local={...empty(),rounds:ids.map(id=>({...round(id),title:'기존 기록'}))}
  const incoming={...empty(),rounds:ids.map(id=>round(id))}
  const m=mergeBackup(local,incoming)
  assert.equal(m.added,2)
  assert.equal(new Set(m.data.rounds.map(r=>r.id)).size,4)
  assert.equal(mergeBackup(m.data,incoming).added,0)
})

test('a deep reverse-ordered correction history merges in parent order without recursion',()=>{
  const base=round('root')
  const rounds=Array.from({length:10000},(_,i)=>({...base,id:'r'+i,...i?{previous:'r'+(i-1)}:{}})).reverse()
  const m=mergeBackup(empty(),{...empty(),rounds})
  assert.equal(m.added,10000)
  assert.equal(m.data.rounds[0].id,'r0')
  assert.equal(m.data.rounds.at(-1).previous,'r9998')
})
test('legacy backups detach only unverified preset links and preserve frozen ledgers, events, rules and lineage',async()=>{
  const lib=empty(),original=round('old')
  const preset=savePreset(lib,'원래 버전',original.rules)
  original.preset={id:preset.id,version:1}
  for(let h=0;h<9;h++){setScore(original,h,0,4);setScore(original,h,1,5)}
  finalize(original)
  const amended={...structuredClone(original),id:'corrected',previous:'old',preset:{id:'absent',version:1}}
  const missingVersion={...structuredClone(original),id:'missing-version',preset:{id:preset.id,version:2}}
  lib.rounds=[original,amended,missingVersion]
  const raw=exportBackup(lib)
  for(const large of [false,true]){
    const file=large?{size:20_000_001,stream:()=>new Blob([raw]).stream(),text(){throw Error('unexpected text read')}}:new Blob([raw])
    let notice
    const restored=await readBackupSelection(file,empty(),()=>true,(ids,links)=>{notice=[ids,links]})
    assert.deepEqual(notice,[0,2])
    assert.deepEqual(restored.rounds[0],original)
    for(const [index,source] of [amended,missingVersion].entries()){
      const expected=structuredClone(source)
      delete expected.preset
      assert.deepEqual(restored.rounds[index+1],expected)
    }
    assert.deepEqual(parseBackup(exportBackup(restored)),restored)
  }
  assert.equal(exportBackup(lib),raw)
  lib.presets[0].revisions[0].rules.games[0].unit=20
  assert.equal(parseBackup(exportBackup(lib)).rounds[0].preset,undefined)
  original.final.totals=[100,-100]
  assert.throws(()=>parseBackup(exportBackup(lib)),/검산/)
  delete original.final
  for(const ref of [{id:'absent',version:0},null,{id:'bad/path',version:1}]){
    original.preset=ref
    assert.throws(()=>parseBackup(exportBackup(lib)),/프리셋 참조 형식/)
  }
})

test('changing only a favorite cannot duplicate a final round, alter local preferences or replace its checkpoint',()=>{
  const local=empty(),r=round('same'),p=savePreset(local,'주말 규칙',r.rules)
  r.preset={id:p.id,version:1}
  r.scores=r.scores.map(()=>[4,5])
  finalize(r);local.rounds.push(r)
  const incoming=parseBackup(exportBackup(local))
  p.favorite=true
  const before=structuredClone(local)
  for(let i=0;i<2;i++){
    const m=mergeBackup(local,incoming)
    assert.deepEqual([m.added,m.skipped,m.conflicts],[0,2,0])
    assert.equal(applyBackup(local,incoming,'merge'),false)
    assert.deepEqual(local,before)
    assert.deepEqual(finalRoundsForStats(local.rounds).map(r=>r.final.totals),[[9,-9]])
  }
  // Replacement remains a faithful restore, including the old favorite state.
  assert.equal(applyBackup(local,incoming,'replace'),true)
  assert.deepEqual(local,incoming)
})

test('a preset alias only rewires new rounds and does not clone an unchanged parent',()=>{
  const local=empty(),r=round('original'),p=savePreset(local,'기본',r.rules)
  p.id='rule';r.preset={id:p.id,version:1}
  r.scores=r.scores.map(()=>[4,5])
  finalize(r);local.rounds.push(r)
  const incoming=parseBackup(exportBackup(local))
  const later=defaults();later.games[0].unit=10
  savePreset(local,'개정',later,p.id)
  const child=structuredClone(r)
  child.id='corrected';child.previous=r.id;delete child.final
  setScore(child,0,0,6);finalize(child);incoming.rounds.unshift(child)
  const first=mergeBackup(local,incoming)
  assert.deepEqual(first.data.rounds.map(r=>[r.id,r.preset.id,r.previous]),[
    ['original','rule',undefined],['corrected','rule~1','original']])
  assert.deepEqual(finalRoundsForStats(first.data.rounds).map(r=>r.id),['corrected'])
  assert.deepEqual(parseBackup(exportBackup(first.data)),first.data)
  assert.equal(mergeBackup(first.data,incoming).added,0)
  // A different parent history must remain linked to its own child.
  const changed=structuredClone(incoming)
  changed.rounds[1].events.push({source:'복구',seat:0,hole:1,before:4,after:4})
  const second=mergeBackup(first.data,changed)
  assert.equal(second.data.rounds.length,4)
  assert.equal(second.data.rounds.at(-1).previous,'original~1')
  assert.equal(second.data.rounds.at(-1).preset.id,'rule~1')
  assert.equal(mergeBackup(second.data,changed).added,0)
})
