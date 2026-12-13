import assert from 'node:assert/strict'
import test from 'node:test'
import {defaults,calculate,validateRules,ENGINE} from '../src/engine.ts'
import {finalize} from '../src/records.ts'
import {entryReason,matchSettlementPending,resultShareText} from '../src/result-share-data.ts'
import {activeRuleNotes,bonusTargetSummary,eighteenReason,gameSummary} from '../src/setup-summary.ts'
import {ruleSummary} from '../src/ux-improvements.ts'
import {resizeCourse} from '../src/ux.ts'

function round(count=9){
  return {id:'advanced-041',engine:ENGINE,date:'2026-12-13',title:'고급 경기',revision:0,events:[],
    players:['가람','하나'].map((name,i)=>({id:'player-'+i,name,handicap:0})),
    holes:Array.from({length:count},(_,i)=>({par:4,si:i+1})),
    scores:Array.from({length:count},()=>[4,4]),rules:defaults()}
}
function conceded(){
  const r=round()
  r.rules.games=[{id:'match-internal',type:'match',pair:[0,1],unit:10}]
  r.scores=r.holes.map(()=>[null,null])
  r.concessions={'match-internal':{1:0,2:0,3:0,4:0,5:0}}
  return r
}

test('a conceded match is distinct from a settled draw while bonus scores are missing',()=>{
  const r=conceded()
  r.rules.bonus.birdie=1
  const before=structuredClone(r),pending=calculate(r)
  assert.equal(pending.complete,false)
  assert.equal(pending.through,0)
  const share=resultShareText(r,pending,false)
  assert.match(share,/매치 5번 홀 종료/)
  assert.match(share,/매치 종료 · 보너스 정산 대기/)
  assert.match(share,/1번 홀부터 비어 있는 선수별 타수/)
  assert.match(share,/참가자 1 · 타수 미입력 · 정산 대기/)
  assert.doesNotMatch(share,/주고받을 포인트가 없습니다| · 0 P|가람|하나|match-internal/)
  assert.deepEqual(r,before)
  r.scores[0]=[3,4]
  const partial=resultShareText(r,calculate(r))
  assert.match(partial,/2번 홀부터 비어 있는 선수별 타수/)
  assert.match(partial,/현재 반영분만 집계/)
  assert.match(partial,/하나 → 가람: 1 P/)
  r.scores=r.holes.map(()=>[4,4])
  finalize(r)
  assert.equal(matchSettlementPending(r,pending),'')
  assert.match(resultShareText(r,pending),/하나 → 가람: 10 P/)
  const draw=conceded()
  draw.concessions={}
  draw.scores=draw.holes.map(()=>[4,4])
  finalize(draw)
  const summary=resultShareText(draw,draw.final)
  assert.doesNotMatch(summary,/정산 대기/)
  assert.match(summary,/주고받을 포인트가 없습니다/)
  assert.match(summary,/가람 · 36타 \(9\/9홀 입력\) · 0 P/)
})

test('open matches distinguish the next match hole from the first gap for score-dependent points',()=>{
  const r=conceded()
  r.concessions={'match-internal':{2:0}}
  r.scores[0]=[3,4]
  r.scores[2]=[4,3]
  r.rules.bonus.birdie=1
  const partial=calculate(r)
  assert.equal(partial.through,1)
  assert.deepEqual(partial.totals,[1,-1])
  const text=resultShareText(r,partial)
  assert.match(text,/매치 3번 홀 진행 중/)
  assert.match(text,/매치 진행 중 · 보너스 정산 대기. 2번 홀부터 비어 있는 선수별 타수/)
  assert.match(text,/순포인트는 1번 홀만 반영합니다/)
  assert.match(text,/하나 → 가람: 1 P/)
  r.scores[0]=[null,null]
  r.concessions['match-internal'][1]=0
  const waiting=resultShareText(r,calculate(r))
  assert.match(waiting,/매치 진행 중 · 보너스 정산 대기. 1번 홀부터 비어 있는 선수별 타수/)
  assert.doesNotMatch(waiting,/4번 홀부터| · 0 P|상대별 장부/)
  r.rules.bonus.targets=[]
  const plain=resultShareText(r,calculate(r))
  assert.match(plain,/4번 홀부터 매치의 타수나 컨시드 승자를 입력하세요/)
  assert.doesNotMatch(plain,/보너스 정산 대기|1번 홀부터 비어 있는 선수별 타수/)
})

test('concession status follows effective bonus, factor and after-game requirements',()=>{
  const r=conceded()
  r.rules.bonus.birdie=1
  r.rules.bonus.targets=[]
  assert.equal(matchSettlementPending(r,calculate(r)),'')
  const f={id:'double',targets:['match-internal'],trigger:'birdie',basis:'net',timing:'current',factor:2}
  r.rules.factors=[f]
  assert.match(matchSettlementPending(r,calculate(r)),/배판 정산 대기/)
  f.trigger='manual'
  f.holes=[5]
  assert.equal(matchSettlementPending(r,calculate(r)),'')
  assert.deepEqual(calculate(r).totals,[20,-20])
  r.rules.after.mode='total'
  r.rules.after.totalRate=1
  assert.match(matchSettlementPending(r,calculate(r)),/최종 타차 정산 대기/)
})

test('opposite Nassau outcomes identify the mode, players, and anonymous sharing seats',()=>{
  const r=round(18)
  r.scores.splice(0,3,[4,7],[5,4],[5,4])
  r.rules.games=[{id:'nassau-raw',type:'nassau',pair:[0,1],segments:[10,10,10],unit:1,mode:'stroke'}]
  const stroke=calculate(r)
  assert.deepEqual(stroke.totals,[20,-20])
  assert.match(gameSummary(r.rules),/1번 선수 대 2번 선수 · 타수 합 · 전반\/후반\/전체 10\/10\/10 P/)
  assert.match(resultShareText(r,stroke),/가람 대 하나 · 타수 합/)
  r.rules.games[0].mode='match'
  const match=calculate(r)
  assert.deepEqual(match.totals,[-20,20])
  const anonymous=resultShareText(r,match,false)
  assert.match(anonymous,/참가자 1 대 참가자 2 · 홀 승차/)
  assert.doesNotMatch(anonymous,/가람|하나|nassau-raw/)
})

test('two stroke games use the same game number and price in every factor and bonus summary',()=>{
  const r=round()
  r.rules.games.push({id:'second',type:'stroke',unit:10})
  r.scores[0]=[4,5]
  const f={id:'double',trigger:'manual',targets:['stroke'],basis:'gross',timing:'current',factor:2,holes:[1]}
  r.rules.factors=[f]
  for(const [id,points,expected] of [['stroke',12,'게임 1 스트로크(1 P)'],['second',21,'게임 2 스트로크(10 P)']]){
    f.targets=[id]
    const result=calculate(r)
    assert.deepEqual(result.totals,[points,-points])
    for(const summary of [ruleSummary(r.rules).join('\n'),activeRuleNotes(r.rules).join('\n'),resultShareText(r,result)]){
      assert.ok(summary.includes(expected+' ×2'),summary)
    }
  }
  r.rules.bonus.birdie=1
  r.rules.bonus.targets=['second']
  const owner='보너스 대상 게임 2 스트로크(10 P)'
  assert.ok(bonusTargetSummary(r.rules).includes(owner))
  assert.ok(activeRuleNotes(r.rules).join('\n').includes(owner))
  assert.ok(ruleSummary(r.rules).join('\n').includes(owner))
  r.rules.bonus.targets=['second','stroke']
  assert.match(bonusTargetSummary(r.rules),/게임 1 스트로크\(1 P\)에서 1회 처리/)
  r.rules.bonus.targets=[]
  assert.match(bonusTargetSummary(r.rules),/지급 안 함/)
})

test('only enabled back-nine rules request 18 holes and resizing retains the draft and reserve',()=>{
  const rules=defaults(),preset=structuredClone(rules)
  assert.equal(eighteenReason(rules),'')
  rules.after.start=10
  const f={id:'f',trigger:'birdie',basis:'net',timing:'next',factor:2,holes:[1,12]}
  rules.factors=[f]
  assert.equal(eighteenReason(rules),'')
  f.trigger='manual'
  assert.match(eighteenReason(rules),/12번 홀/)
  assert.throws(()=>validateRules(rules,2,9),/지정 홀/)
  validateRules(rules,2,18)
  f.holes=[1,9]
  assert.equal(eighteenReason(rules),'')
  rules.after.mode='fixed'
  assert.match(eighteenReason(rules),/10번 홀/)
  rules.after.mode='front'
  assert.match(eighteenReason(rules),/전후반/)
  preset.games=[{id:'n',type:'nassau',pair:[0,1],segments:[1,1,1],mode:'stroke',unit:1}]
  assert.match(eighteenReason(preset),/나소/)
  const original=round(18)
  original.holes[11].par=5
  const nine=resizeCourse(original.holes,[],9)
  nine.holes[1].par=3
  const expanded=resizeCourse(nine.holes,nine.reserve,18)
  assert.equal(expanded.holes[1].par,3)
  assert.equal(expanded.holes[11].par,5)
})

test('legacy bonus summaries retain the shared multiplier and never rewrite frozen results',()=>{
  for(const engine of ['1.0.0','1.1.0','2.0.0']){
    const r=round()
    r.engine=engine
    r.rules.bonus.birdie=1
    r.rules.bonus.scale=true
    r.scores[0]=[3,4]
    finalize(r)
    const before=structuredClone(r)
    const text=resultShareText(r,r.final)
    assert.match(text,/공통 배수 적용/)
    assert.doesNotMatch(text,/보너스 대상 스트로크/)
    assert.deepEqual(r,before)
  }
})

test('two matches with the same players keep their absolute game numbers and point units',()=>{
  const r=round()
  r.rules.games.push({id:'first',type:'match',pair:[0,1],unit:1},{id:'second',type:'match',pair:[0,1],unit:10})
  r.concessions={first:{1:0}}
  const report=calculate(r),share=resultShareText(r,report,false)
  assert.deepEqual(report.totals,[1,-1])
  assert.match(share,/게임 2 · 참가자 1 \/ 참가자 2 · 매치 9번 홀 종료 · 참가자 1 1홀 차 승리 · 컨시드 승자 참가자 1\(1번 홀\) · 기준 1 P/)
  assert.match(share,/게임 3 · 참가자 1 \/ 참가자 2 · 매치 9번 홀 종료 · 무승부 · 기준 10 P/)
  assert.doesNotMatch(share,/가람|하나/)
  assert.match(entryReason(report.entries[0],r.rules,['가람','하나']),/^게임 2 · 매치플레이 · 가람 대 하나 · 1 P · /)
  r.concessions={second:{1:0}}
  const other=calculate(r)
  assert.deepEqual(other.totals,[10,-10])
  assert.match(entryReason(other.entries[0],r.rules,['가람','하나']),/^게임 3 · 매치플레이 · 가람 대 하나 · 10 P · /)
})

test('a front-nine handicap needs the missing strokes behind a concession even when hole ten is scored',()=>{
  const r=round(18)
  r.rules.games=[{id:'m',type:'match',pair:[0,1],unit:1}]
  r.rules.after.mode='front'
  r.concessions={m:{1:0}}
  r.scores[0]=[null,4]
  const report=calculate(r),share=resultShareText(r,report,false)
  assert.equal(report.complete,false)
  assert.match(matchSettlementPending(r,report),/전반.*1번 홀.*가람/)
  assert.match(share,/전반.*1번 홀.*참가자 1/)
  assert.doesNotMatch(share,/10번 홀부터|가람|하나/)
  r.scores[0]=[4,4]
  assert.equal(calculate(r).complete,true)
  assert.equal(matchSettlementPending(r,calculate(r)),'')
})

test('a missing front-nine score outside the match pair is identified without revealing names in anonymous results',()=>{
  const r=round(18)
  r.rules.games=[{id:'m',type:'match',pair:[0,1],unit:1}]
  r.rules.after.mode='front'
  r.players.push({id:'third',name:'새봄',handicap:0})
  r.scores.forEach(row=>row.push(4))
  r.scores[7][2]=null
  const report=calculate(r)
  assert.match(matchSettlementPending(r,report),/8번 홀.*새봄/)
  const share=resultShareText(r,report,false)
  assert.match(share,/8번 홀.*참가자 3/)
  assert.doesNotMatch(share,/새봄|가람|하나|10번 홀부터/)
  r.rules.after.mode='off'
  assert.equal(calculate(r).complete,true)
})
