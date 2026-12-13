import assert from 'node:assert/strict'
import test from 'node:test'
import {defaults,ENGINE} from '../src/engine.ts'
import {applyBackup,correction,empty,exportBackup,finalize,mergeBackup,parseBackup,savePreset,setScore} from '../src/records.ts'
import {readBackupSelection} from '../src/import-files.ts'
import {finalRoundsForStats} from '../src/statistics.ts'

const reload=db=>parseBackup(exportBackup(db))
function edit(db,unit){
  const rules=defaults()
  rules.games[0].unit=unit
  savePreset(db,'개정 '+unit,rules,db.presets[0].id)
}
function devices(id='rule'){
  const local=empty()
  savePreset(local,'기본',defaults()).id=id
  const remote=reload(local)
  edit(local,10)
  const round={id:'round',title:'동일 코스',date:'2026-12-13',engine:ENGINE,revision:0,events:[],rules:defaults(),
    preset:{id,version:1},players:['가','나'].map((name,i)=>({id:'p'+i,name,handicap:0})),
    holes:Array.from({length:9},(_,i)=>({par:4,si:i+1})),scores:Array.from({length:9},()=>[4,5])}
  setScore(round,0,0,3)
  setScore(round,0,0,4)
  finalize(round)
  remote.rounds.push(round)
  return {local,remote}
}
test('later edits on both devices import the changed preset once and never recount the same final',()=>{
  const {local,remote}=devices()
  assert.equal(applyBackup(local,reload(remote),'merge'),true)
  const snapshot=reload(local)
  assert.equal(snapshot.rounds[0].preset.id,'rule~1')
  for(const unit of [20,30]){
    edit(remote,unit)
    const preview=mergeBackup(reload(local),reload(remote))
    assert.deepEqual([preview.added,preview.skipped,preview.conflicts],[1,1,1])
    assert.equal(applyBackup(local,reload(remote),'merge'),true)
    assert.deepEqual(reload(local),preview.data)
    assert.deepEqual(local.rounds,snapshot.rounds)
    assert.deepEqual(finalRoundsForStats(local.rounds).map(r=>r.final.totals),[[9,-9]])
    assert.equal(applyBackup(local,reload(remote),'merge'),false)
  }
  assert.deepEqual(local.presets.map(p=>p.revisions.at(-1).rules.games[0].unit),[10,1,20,30])
})
test('conflicting IDs and reverse-ordered corrections reuse their own parent until its event history differs',()=>{
  const {local,remote}=devices()
  const parent=remote.rounds[0]
  const child=correction(parent)
  child.id='child'
  setScore(child,1,0,5)
  finalize(child)
  remote.rounds.unshift(child)
  local.rounds=remote.rounds.map(r=>({...structuredClone(r),title:'별도 경기'}))
  const first=mergeBackup(local,remote).data
  assert.deepEqual(first.rounds.slice(2).map(r=>[r.id,r.previous]),[['round~1',undefined],['child~1','round~1']])
  edit(remote,20)
  const second=mergeBackup(reload(first),reload(remote)).data
  assert.deepEqual(second.rounds,first.rounds)
  parent.events[0].source='import'
  const third=mergeBackup(second,reload(remote)).data
  assert.deepEqual(third.rounds.slice(4).map(r=>[r.id,r.previous]),[['round~2',undefined],['child~2','round~2']])
  assert.equal(third.rounds.at(-1).preset.id,'rule~2')
  assert.equal(mergeBackup(reload(third),remote).added,0)
})
test('equal totals never hide different IDs, preset links, versions, events, ledgers or rule snapshots',()=>{
  const {local,remote}=devices()
  const first=mergeBackup(local,remote).data
  edit(remote,20)
  for(const change of [
    (_,r)=>r.id='another',
    (_,r)=>delete r.preset,
    (p,r)=>p.id=r.preset.id='other',
    (p,r)=>p.id=r.preset.id='rule~1',
    (p,r)=>{p.revisions[1].rules=defaults();r.preset.version=2},
    (_,r)=>r.events[0].source='다른 입력',
    (_,r)=>{r.scores[0]=[5,6];delete r.final;finalize(r)},
    (p,r)=>{p.revisions[0].rules.rate=r.rules.rate=5;delete r.final;finalize(r)}
  ]){
    const source=structuredClone(remote)
    change(source.presets[0],source.rounds[0])
    const result=mergeBackup(first,reload(source))
    assert.equal(result.data.rounds.length,2,String(change))
    assert.equal(mergeBackup(reload(result.data),source).added,0)
  }
})
test('200-character source IDs with the same truncated prefix remain distinct across separate restores',()=>{
  for(const kind of ['round','preset']){
    const a='x'.repeat(199)+'a',b='x'.repeat(199)+'b'
    const {local,remote}=devices(kind==='preset'?a:'rule')
    const second=structuredClone(remote)
    if(kind==='preset'){
      local.presets.push({...structuredClone(local.presets[0]),id:b})
      second.presets[0].id=second.rounds[0].preset.id=b
    }else{
      remote.rounds[0].id=a
      second.rounds[0].id=b
      local.rounds=[a,b].map(id=>({...structuredClone(remote.rounds[0]),id,title:'기존 경기'}))
    }
    const first=mergeBackup(local,remote).data
    const next=mergeBackup(reload(first),second).data
    assert.equal(next.rounds.length,first.rounds.length+1)
    for(const source of [remote,second]){
      edit(source,20)
      const after=mergeBackup(reload(next),source)
      assert.deepEqual(after.data.rounds,next.rounds)
      assert.equal(mergeBackup(reload(after.data),source).added,0)
    }
  }
})
test('the merge never prunes pre-existing copies or consumes a reserved incoming alias',()=>{
  const {local,remote}=devices()
  remote.presets.push({...structuredClone(remote.presets[0]),id:'rule~1'})
  const first=mergeBackup(local,remote).data
  assert.equal(first.rounds[0].preset.id,'rule~2')
  first.rounds.push({...structuredClone(first.rounds[0]),id:'round~1'})
  edit(remote,20)
  const next=mergeBackup(reload(first),reload(remote))
  assert.equal(next.added,1)
  assert.deepEqual(next.data.rounds,first.rounds)
})
test('returning exchanged backups reuse local originals and conflict copies in either direction',()=>{
  const {local,remote}=devices()
  local.rounds=[{...structuredClone(remote.rounds[0]),title:'로컬 경기'}]
  applyBackup(local,reload(remote),'merge')
  edit(remote,20)
  applyBackup(local,reload(remote),'merge')
  applyBackup(remote,reload(local),'merge')
  for(const [target,source] of [[local,remote],[remote,local]]){
    assert.equal(target.presets.length,3)
    assert.equal(target.rounds.length,2)
    assert.deepEqual(target.rounds.map(r=>r.title).sort(),['동일 코스','로컬 경기'])
    const snapshot=reload(target)
    assert.equal(applyBackup(target,reload(source),'merge'),false)
    assert.deepEqual(target,snapshot)
    const amended=correction(target.rounds[1])
    assert.equal(amended.previous,target.rounds[1].id)
    assert.equal(amended.mergeSourceId,undefined)
  }
})
test('unmarked schema 1 conflict copies survive repeated imports and unproven links stay separate',()=>{
  const {local,remote}=devices()
  local.rounds=[{...structuredClone(remote.rounds[0]),title:'로컬 경기'}]
  const old=mergeBackup(local,remote).data
  for(const item of [...old.rounds,...old.presets])delete item.mergeSourceId
  assert.equal(mergeBackup(old,reload(remote)).suspected,1)
  assert.equal(applyBackup(old,reload(remote),'merge',true),false)
  const unrelated=reload(remote)
  unrelated.presets[0].id=unrelated.rounds[0].preset.id='different~1'
  unrelated.presets[0].mergeSourceId='rule'
  assert.equal(mergeBackup(reload(old),unrelated).data.rounds.length,3)
})
test('a possible legacy alias requires explicit consent and never hides a different branch or a reserved ID',()=>{
  const {local,remote}=devices()
  const old=mergeBackup(local,remote).data
  delete old.presets[1].mergeSourceId
  edit(remote,20)
  const normal=mergeBackup(old,reload(remote))
  assert.deepEqual([normal.suspected,normal.added,normal.data.rounds.length],[1,2,2])
  assert.equal(mergeBackup(normal.data,remote).suspected,0)
  const chosen=mergeBackup(old,reload(remote),true)
  assert.deepEqual([chosen.suspected,chosen.added,chosen.skipped],[1,1,1])
  assert.deepEqual(chosen.data.rounds,old.rounds)
  assert.equal(applyBackup(old,reload(remote),'merge',true),true)
  assert.deepEqual(old,chosen.data)
  assert.equal(applyBackup(old,reload(remote),'merge',true),false)
  for(const amend of [
    db=>db.rounds[0].events[0].source='다름',
    db=>db.presets.push({...structuredClone(db.presets[0]),id:'rule~1'}),
    db=>{db.presets[0].revisions[1].rules=defaults();db.rounds[0].preset.version=2},
    db=>{db.rounds.push({...structuredClone(db.rounds[0]),id:'parent'});db.rounds[0].previous='parent'}
  ]){
    const other=reload(remote)
    amend(other)
    const checked=mergeBackup(old,reload(other),true)
    assert.equal(checked.suspected,0)
    assert.ok(checked.data.rounds.length>1)
  }
})
test('returning a legacy preset alias offers the same review on either device even after consent',()=>{
  const {local,remote}=devices()
  const old=mergeBackup(local,remote).data
  delete old.presets[1].mergeSourceId
  edit(remote,20)
  const normal=mergeBackup(reload(remote),reload(old))
  assert.deepEqual([normal.suspected,normal.data.rounds.length],[1,2])
  assert.deepEqual(normal.suspectedRounds,old.rounds)
  assert.equal(mergeBackup(normal.data,reload(old)).added,0)
  const approved=mergeBackup(reload(remote),reload(old),true)
  assert.deepEqual([approved.suspected,approved.added,approved.skipped],[1,2,1])
  assert.deepEqual(approved.suspectedRounds,old.rounds)
  assert.deepEqual(approved.data.rounds,remote.rounds)
  assert.deepEqual(finalRoundsForStats(approved.data.rounds).map(r=>r.final.totals),[[9,-9]])
  assert.equal(applyBackup(remote,reload(old),'merge',true),true)
  assert.equal(applyBackup(remote,reload(old),'merge',true),false)
  const changed=reload(old)
  changed.rounds[0].events[0].source='별개 이력'
  assert.equal(mergeBackup(remote,changed,true).data.rounds.length,2)
})
test('a genuine or repaired ~1 ID cannot silently absorb another game with an identical payload',()=>{
  const {remote}=devices()
  const local=reload(remote)
  local.rounds.push(structuredClone(local.rounds[0]))
  local.rounds[0].title='별도 경기'
  const repaired=reload(local)
  assert.deepEqual(repaired.rounds.map(r=>r.id),['round','round~1'])
  const first=mergeBackup(repaired,reload(remote))
  assert.deepEqual([first.suspected,first.added,first.conflicts],[1,1,1])
  assert.deepEqual(first.suspectedRounds,remote.rounds)
  assert.deepEqual(first.data.rounds.map(r=>r.id),['round','round~1','round~2'])
  assert.equal(first.data.rounds[2].mergeSourceId,'round')
  assert.deepEqual(mergeBackup(repaired,reload(remote),true).data,repaired)
  const again=mergeBackup(reload(first.data),reload(remote))
  assert.deepEqual([again.suspected,again.added],[0,0])
  assert.deepEqual(again.data,first.data)
})
test('legacy round trips preserve the chosen count without displacing a proven sibling',()=>{
  for(const consent of [true,false]){
    const {local,remote}=devices()
    const old=mergeBackup(local,remote).data
    delete old.presets[1].mergeSourceId
    edit(remote,20)
    applyBackup(remote,reload(old),'merge',consent)
    for(let i=0;i<3;i++)for(const [target,source] of [[old,remote],[remote,old]]){
      const approved=mergeBackup(reload(target),reload(source),true)
      assert.equal(approved.suspected,consent?1:0)
      assert.equal(approved.data.rounds.length,consent?1:2)
      assert.equal(approved.data.presets.length,3)
      assert.equal(applyBackup(target,reload(source),'merge',true),i===0&&target===old)
      assert.deepEqual(target,approved.data)
    }
  }
})

test('a legacy draft and a renamed final return to the final owner with an explicit choice, regardless of order',()=>{
  const {remote}=devices()
  const final=remote.rounds[0]
  const draft=structuredClone(final)
  delete draft.final
  draft.scores[1][0]=null
  const alias={...structuredClone(final),id:'round~1'}
  for(const pair of [[draft,alias],[alias,draft]]){
    const legacy=reload({...remote,rounds:pair})
    const before=reload(remote)
    const normal=mergeBackup(remote,legacy)
    assert.deepEqual(normal.suspectedRounds,[alias])
    assert.equal(normal.added,2)
    assert.equal(finalRoundsForStats(normal.data.rounds).length,2)
    const approved=mergeBackup(remote,legacy,true)
    assert.deepEqual(approved.suspectedRounds,[alias])
    assert.equal(approved.added,1)
    assert.deepEqual(finalRoundsForStats(approved.data.rounds),[final])
    assert.equal(approved.data.rounds[1].id,'round~2')
    assert.deepEqual(approved.data.rounds[1].scores,draft.scores)
    assert.deepEqual(remote,before)
    for(const keep of [false,true]){
      const combined=mergeBackup(remote,legacy,keep).data
      assert.equal(mergeBackup(reload(combined),legacy,keep).added,0)
      const sender=reload(legacy)
      for(let i=0;i<3;i++)for(const [target,source] of [[sender,combined],[combined,sender]]){
        applyBackup(target,reload(source),'merge',true)
        assert.equal(finalRoundsForStats(target.rounds).length,keep?1:2)
        assert.equal(target.rounds.length,keep?2:3)
      }
    }
    const reverse=mergeBackup(legacy,remote,true)
    assert.deepEqual(reverse.suspectedRounds,[final])
    assert.equal(reverse.added,0)
    const distinct=reload(legacy)
    distinct.rounds.find(r=>r.id===alias.id).events[0].source='다른 입력'
    const different=mergeBackup(remote,distinct,true)
    assert.equal(different.suspected,0)
    assert.equal(different.added,2)
  }
  // Neither a trailing number alone nor a duplicate with its own exact
  // match may consume the original, even under blanket consent.
  for(const pair of [[alias],[alias,final],[final,alias]]){
    const checked=mergeBackup(remote,reload({...remote,rounds:pair}),true)
    assert.equal(checked.suspected,0)
    assert.equal(checked.data.rounds.length,2)
  }
})

test('an old reader comparing whole records sees its own preset and round payloads after a conflict',()=>{
  const {local,remote}=devices()
  local.rounds.push({...structuredClone(remote.rounds[0]),title:'내 경기'})
  const merged=mergeBackup(local,remote).data
  assert.equal(merged.presets[1].mergeSourceId,'rule')
  assert.equal(merged.rounds[1].mergeSourceId,'round')
  const persisted=JSON.parse(exportBackup(merged)).data
  const {presets,rounds}=persisted
  assert.deepEqual(presets[1],{...remote.presets[0],id:'rule~1'})
  assert.deepEqual(rounds[1],{...remote.rounds[0],id:'round~1',preset:{id:'rule~1',version:1}})
  assert.deepEqual(persisted.mergeOrigins,[
    {kind:'preset',id:'rule~1',sourceId:'rule'},
    {kind:'round',id:'round~1',sourceId:'round'}
  ])
  assert.deepEqual(reload(merged),merged)
  // A 0.4.2 inline archive still works, with a clean payload on re-export.
  const inline=parseBackup(JSON.stringify({format:'golf-ledger',schemaVersion:1,data:merged}))
  assert.deepEqual(inline,merged)
  assert.deepEqual(JSON.parse(exportBackup(inline)).data,persisted)
  for(const corrupt of [
    hints=>hints.push({...hints[0]}),
    hints=>hints[1].sourceId='different',
    hints=>hints[1].kind='unknown'
  ]){
    const damaged=structuredClone(persisted)
    corrupt(damaged.mergeOrigins)
    const recovered=parseBackup(JSON.stringify({format:'golf-ledger',schemaVersion:1,data:damaged}))
    assert.deepEqual(recovered.rounds,rounds)
    assert.deepEqual(recovered.presets,presets)
    assert.equal(mergeBackup(recovered,remote).suspected,1)
  }
  // Old versions may replace records while leaving unrelated envelope
  // extensions behind. A stale index must not lend provenance to new IDs.
  persisted.revision++
  const returned=parseBackup(JSON.stringify({format:'golf-ledger',schemaVersion:1,data:persisted}))
  assert.equal(returned.presets[1].mergeSourceId,undefined)
  assert.equal(returned.rounds[1].mergeSourceId,undefined)
  assert.equal(mergeBackup(returned,remote).suspected,1)
})

test('large provenance pages stream back intact and stay below the legacy extension limit',async()=>{
  const {remote}=devices()
  const item=remote.presets[0]
  const db=empty()
  for(let i=0;i<2100;i++){
    const sourceId=String(i).padStart(200,'a')
    const suffix='~'+(i+1)
    db.presets.push({...item,id:sourceId.slice(0,200-suffix.length)+suffix,mergeSourceId:sourceId})
  }
  const raw=exportBackup(db)
  const pages=Object.entries(JSON.parse(raw).data).filter(([key])=>key.startsWith('mergeOrigins'))
  assert.ok(pages.length>1)
  for(const [,entries] of pages)assert.ok(JSON.stringify(entries,null,2).length<1_000_000)
  const file=new Blob([raw])
  const restored=await readBackupSelection({size:20_000_001,stream:()=>file.stream()},empty(),()=>true)
  assert.deepEqual(restored,db)
  assert.deepEqual(parseBackup(raw),db)
})

test('a legacy final with both IDs renamed stays single after repeated approved exchanges',()=>{
  const {local,remote}=devices()
  const draft=structuredClone(remote.rounds[0])
  delete draft.final
  draft.scores[1][0]=null
  local.rounds.push(draft)
  const old=mergeBackup(local,remote).data
  for(const record of [...old.presets,...old.rounds])delete record.mergeSourceId
  edit(remote,20)
  for(let i=0;i<3;i++)for(const [target,source] of [[remote,old],[old,remote]]){
    const preview=mergeBackup(reload(target),reload(source),true)
    assert.equal(preview.suspected,1)
    assert.equal(applyBackup(target,reload(source),'merge',true),i===0)
    assert.deepEqual(target,preview.data)
    assert.equal(target.presets.length,3)
    assert.equal(target.rounds.length,2)
    assert.deepEqual(finalRoundsForStats(target.rounds).map(r=>r.final.totals),[[9,-9]])
  }
})
