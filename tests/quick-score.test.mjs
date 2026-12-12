import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults} from '../src/engine.ts'
import {QUICK_ENGINE,quickReport} from '../src/quick-engine.ts'
import {editQuickValue,holeDraft,previewQuick,quickScope,saveQuickHole,scoreLabel,stepQuickValue,updateQuickPar,validValue} from '../src/quick-score.ts'
import {normalizedName} from '../src/player-names.ts'
import {opponentBalances,playerLabels} from '../src/result-share-data.ts'
import {correction,finalize,setScore} from '../src/records.ts'

function card() {
  return {
    id:'quick-live-test',title:'연습 경기',date:'2026-12-12',revision:0,events:[],
    engine:QUICK_ENGINE,rules:defaults(),
    quick:{unit:1000,birdie:5000,near:5000,handicap:500,applied:false,nearest:{},blocked:{},autoPar:{}},
    players:['A','B','C','D'].map(name=>({name,id:'id-'+name,handicap:0})),
    holes:[4,3,5].map((par,h)=>({par,si:h+1})),
    scores:Array.from({length:3},()=>[null,null,null,null])
  }
}
function fullCard() {
  const r=card()
  saveQuickHole(r,0,{par:4,nearest:'',values:['3','E','E','E']})
  saveQuickHole(r,1,{par:3,nearest:'id-B',values:['E','E','E','5']})
  saveQuickHole(r,2,{par:5,nearest:'',values:['E','6','E','E']})
  return r
}

test('quick score: actual strokes drive labels, with hole-in-one and double par taking priority',()=>{
  for(const par of [3,4,5]){
    assert.equal(scoreLabel(par,1),'홀인원')
    assert.equal(scoreLabel(par,par-1),'버디')
    assert.equal(scoreLabel(par,par),'파')
    assert.equal(scoreLabel(par,par+1),'보기')
    assert.equal(scoreLabel(par,par+2),'더블 보기')
    assert.equal(scoreLabel(par,2*par),'더블 파')
  }
  assert.equal(scoreLabel(5,2),'알바트로스')
  assert.equal(scoreLabel(4,2),'이글')
  assert.equal(scoreLabel(4,7),'트리플 보기')
  assert.equal(scoreLabel(5,9),'쿼드러플 보기')
  assert.equal(scoreLabel(5,99),'94오버파')
  const r=fullCard()
  assert.equal(quickReport(r).audit[0].net[0],2)
  assert.equal(scoreLabel(r.holes[0].par,r.scores[0][0]),'버디')
})

test('quick score: default E follows par while a manually confirmed par stays fixed',()=>{
  const r=card()
  const d=holeDraft(r,0)
  assert.deepEqual(d.values,['E','E','E','E'])
  assert.deepEqual(r.scores[0],[null,null,null,null])
  d.values[1]='4'
  saveQuickHole(r,0,d)
  assert.deepEqual(r.scores[0],[4,4,4,4])
  assert.deepEqual(holeDraft(r,0),d)
  updateQuickPar(r,0,5)
  assert.deepEqual(r.scores[0],[5,4,5,5])
  assert.deepEqual(holeDraft(r,0).values,['E','4','E','E'])
  assert.deepEqual(quickReport(r).totals,[-7000,21000,-7000,-7000])
  const manual=holeDraft(r,0)
  manual.values[0]='5'
  manual.values[1]='E'
  saveQuickHole(r,0,manual)
  updateQuickPar(r,0,3)
  assert.deepEqual(r.scores[0],[5,3,3,3])
  assert.deepEqual(holeDraft(r,0).values,['5','E','E','E'])
  const unchanged=structuredClone(r)
  saveQuickHole(r,0,holeDraft(r,0))
  assert.deepEqual(r,unchanged)
})

test('quick score: switching E and the same manual total changes revision exactly once per cell',()=>{
  const r=card()
  saveQuickHole(r,0,holeDraft(r,0))
  assert.equal(r.revision,4)
  const manual=holeDraft(r,0)
  manual.values[3]='4'
  saveQuickHole(r,0,manual)
  assert.equal(r.revision,5)
  assert.deepEqual(holeDraft(r,0),manual)
  const auto=holeDraft(r,0)
  auto.values[3]='E'
  saveQuickHole(r,0,auto)
  assert.equal(r.revision,6)
  assert.deepEqual(holeDraft(r,0),auto)
  assert.deepEqual(r.scores[0],[4,4,4,4])
})

test('quick score: photo gaps and cleared fields stay blank through par edits, skip and retry',()=>{
  const r=card()
  setScore(r,0,0,4,'ocr:example')
  setScore(r,0,1,null,'unreviewed')
  setScore(r,0,2,5,'manual')
  setScore(r,0,2,null,'manual')
  updateQuickPar(r,0,5)
  const draft=holeDraft(r,0)
  assert.deepEqual(draft.values,['4','','','E'])
  const before=structuredClone(r)
  assert.equal(previewQuick(r,0,draft),null)
  assert.throws(()=>saveQuickHole(r,0,draft))
  assert.deepEqual(r,before)
  saveQuickHole(r,0,draft,true)
  assert.deepEqual(r.scores[0],[4,null,null,null])
  assert.deepEqual(holeDraft(r,0).values,['4','','',''])
  assert.equal(quickReport(r).through,0)
  saveQuickHole(r,0,{...draft,values:['4','E','5','E']})
  assert.deepEqual(r.quick.blocked,{})
  assert.deepEqual(r.scores[0],[4,5,5,5])
  updateQuickPar(r,0,4)
  assert.deepEqual(r.scores[0],[4,4,5,4])
})

test('quick score: skipped holes hold back later previews until the earlier hole is resolved',()=>{
  const r=card()
  saveQuickHole(r,0,{par:4,nearest:'',values:['3','E','','4']},true)
  assert.deepEqual(holeDraft(r,0).values,['3','','','4'])
  assert.equal(previewQuick(r,1,holeDraft(r,1)),null)
  saveQuickHole(r,1,holeDraft(r,1))
  assert.equal(quickReport(r).through,0)
  saveQuickHole(r,0,{par:4,nearest:'',values:['3','E','E','4']})
  const out=quickReport(r)
  assert.equal(out.through,2)
  assert.deepEqual(out.audit.map(a=>a.factor),[1,2])
  assert.deepEqual(holeDraft(r,1).values,['E','E','E','E'])
})

test('quick score: cancelling a par or nearest preview preserves the old card and final adjustment state',()=>{
  const r=fullCard()
  r.quick.applied=true
  const old=structuredClone(r)
  const d=holeDraft(r,1)
  d.par=4
  const preview=previewQuick(r,1,d)
  assert.deepEqual(preview.audit.net,[4,4,4,5])
  assert.equal(preview.report.entries.some(e=>e.game==='near'),false)
  assert.equal(preview.report.entries.some(e=>e.game==='after'),false)
  assert.deepEqual(preview.delta,[2000,2000,2000,-6000])
  assert.deepEqual(r,old)
  const last=previewQuick(r,2,holeDraft(r,2))
  assert.ok(last.report.entries.some(e=>e.game==='after'))
  assert.ok(last.entries.every(e=>e.hole===3 && e.game!=='after'))
  assert.deepEqual(last.delta,[2000,-6000,2000,2000])
  assert.deepEqual(r,old)
  saveQuickHole(r,1,d)
  assert.deepEqual(r.quick.nearest,{})
  assert.equal(r.quick.applied,false)
  assert.deepEqual(quickReport(r),preview.report)
  updateQuickPar(r,1,3)
  assert.equal(holeDraft(r,1).nearest,'')
})

test('quick score: selecting, replacing and removing nearest always leaves at most one recipient',()=>{
  const r=card()
  saveQuickHole(r,0,holeDraft(r,0))
  for(const id of ['id-A','id-C','']){
    const d={...holeDraft(r,1),nearest:id}
    const previous=r.quick.nearest[1]
    const preview=previewQuick(r,1,d)
    assert.deepEqual(preview.delta,r.players.map(p=>id?p.id===id?15000:-5000:0))
    assert.equal(r.quick.nearest[1],previous)
    saveQuickHole(r,1,d)
    assert.deepEqual(r.quick.nearest,id?{1:id}:{})
    assert.deepEqual(quickReport(r).totals,preview.delta)
  }
})

test('quick score: repeated corrections preserve each finalized edition and re-evaluate the following multiplier',()=>{
  const r=fullCard()
  r.quick.applied=true
  finalize(r)
  const original=structuredClone(r)
  assert.throws(()=>saveQuickHole(r,1,holeDraft(r,1)))
  assert.throws(()=>updateQuickPar(r,1,4))
  const c=correction(r)
  const edit=holeDraft(c,1)
  edit.values[3]='4'
  const preview=previewQuick(c,1,edit)
  assert.deepEqual(preview.report.before,[19000,7000,-9000,-17000])
  assert.equal(preview.report.audit[2].factor,1)
  assert.equal(quickReport(c).audit[2].factor,2)
  saveQuickHole(c,1,edit)
  assert.equal(c.quick.applied,false)
  c.quick.applied=true
  finalize(c)
  assert.deepEqual(c.final.totals,[16500,8500,-9500,-15500])
  const firstCopy=structuredClone(c)
  const next=correction(c)
  saveQuickHole(next,1,holeDraft(r,1))
  assert.equal(next.previous,c.id)
  assert.equal(next.quick.applied,false)
  next.quick.applied=true
  finalize(next)
  assert.deepEqual(next.final,r.final)
  assert.deepEqual(r,original)
  assert.deepEqual(c,firstCopy)
})

test('quick score: invalid inputs do not mutate existing scores, par or nearest on save',()=>{
  const r=fullCard(),old=structuredClone(r)
  for(const good of ['E','1','10','99'])assert.equal(validValue(good),true)
  for(const bad of ['','-1','+1','0','1.5','1e1','100',' 1','1 ','NaN']){
    assert.equal(validValue(bad),false)
    const d={par:4,nearest:'',values:['E','E','E',bad]}
    assert.equal(previewQuick(r,1,d),null)
    assert.throws(()=>saveQuickHole(r,1,d))
    if(bad!=='')assert.throws(()=>saveQuickHole(r,1,d,true))
    assert.deepEqual(r,old)
  }
  for(const par of [2,6,3.5])assert.throws(()=>updateQuickPar(r,0,par))
  assert.deepEqual(r,old)
})

test('partial save distinguishes explicit and untouched E, even after skipping or restoring a draft',()=>{
  for(const alreadySkipped of [true,false]){
    const r=card()
    if(alreadySkipped)saveQuickHole(r,0,holeDraft(r,0),true)
    let d=editQuickValue(holeDraft(r,0),0,'E',true)
    d=editQuickValue(d,1,'4',true)
    d=editQuickValue(d,2,'E',true)
    d=editQuickValue(d,2,'',true)
    assert.deepEqual(d.confirmedE,[0])
    saveQuickHole(r,0,JSON.parse(JSON.stringify(d)),true)
    assert.deepEqual(r.scores[0],[4,4,null,null])
    assert.deepEqual(r.quick.blocked,{'0-2':true,'0-3':true})
    updateQuickPar(r,0,5)
    assert.deepEqual(r.scores[0],[5,4,null,null])
    const legacy=holeDraft(r,0)
    legacy.values[2]='E'
    saveQuickHole(r,0,legacy,true)
    assert.deepEqual(r.scores[0],[5,4,5,null])
  }
})

test('steppers reject invalid values and stop at 1 and 99; E is an explicit reset',()=>{
  for(const v of ['','0','100','-1','1e2','abc']){
    const d=editQuickValue(holeDraft(card(),0),0,v,true)
    assert.equal(stepQuickValue(d,0,-1),d)
    assert.equal(stepQuickValue(d,0,1),d)
    const reset=editQuickValue(d,0,'E',true)
    assert.equal(stepQuickValue(reset,0,-1).values[0],'3')
    assert.equal(stepQuickValue(reset,0,1).confirmedE,undefined)
  }
  for(const [v,step] of [['1',-1],['99',1]]){
    const d=editQuickValue(holeDraft(card(),0),0,v,true)
    assert.equal(stepQuickValue(d,0,step),d)
  }
})

test('nearest-only correction previews the applied handicap; a score or par change previews its removal',()=>{
  const r=card()
  r.players.pop()
  r.scores=[[4,4,4],[3,3,3],[5,5,8]]
  r.quick.applied=true
  const nearest={...holeDraft(r,1),nearest:'id-B'}
  const preview=previewQuick(r,1,nearest)
  assert.equal(preview.applied,true)
  assert.deepEqual(preview.report.before,[-2000,13000,-11000])
  assert.deepEqual(preview.report.totals,[-3500,11500,-8000])
  assert.deepEqual(quickScope(preview,'total').amounts,preview.report.totals)
  assert.deepEqual(quickScope(preview,'through').amounts,[-5000,10000,-5000])
  saveQuickHole(r,1,nearest)
  assert.deepEqual(quickReport(r),preview.report)
  for(const d of [{...nearest,par:4},{...nearest,values:['3','4','3']}]){
    const changed=previewQuick(r,1,d),copy=structuredClone(r)
    assert.equal(changed.applied,false)
    saveQuickHole(copy,1,d)
    assert.deepEqual(changed.report,quickReport(copy))
    assert.deepEqual(changed.report.before,changed.report.totals)
  }
})

test('the selected hole, through-hole and whole-round ledgers each reconcile with every opponent',()=>{
  const r=card()
  r.players.length=2
  r.holes.forEach(h=>h.par=4)
  r.scores=[[4,5],[5,4],[4,6]]
  const preview=previewQuick(r,1,holeDraft(r,1))
  for(const [scope,expected,label] of [['hole',[-1000,1000],'2번 홀'],['through',[0,0],'2번 홀까지'],['total',[2000,-2000],'정산된 3홀 전체']]){
    const view=quickScope(preview,scope)
    assert.deepEqual(view.amounts,expected)
    assert.equal(view.label,label)
    expected.forEach((amount,i)=>assert.equal(opponentBalances(view.entries,i).reduce((n,p)=>n+p.points,0),amount))
  }
})

test('name matching collapses whitespace and Hangul composition differences without rewriting old rounds',()=>{
  const players=[{name:'선수 이름'},{name:'  선수    이름 '.normalize('NFD')}]
  assert.equal(normalizedName(players[0].name),normalizedName(players[1].name))
  assert.deepEqual(playerLabels({players}),['1번 선수 이름','2번 선수 이름'])
})
