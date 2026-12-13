import test from 'node:test'
import assert from 'node:assert/strict'
import {calculate,defaults,ENGINE} from '../src/engine.ts'
import {QUICK_ENGINE,quickReport} from '../src/quick-engine.ts'
import {correction,finalize} from '../src/records.ts'
import {opponentBalances,playerLabels,resultShareText,resultShareFilename} from '../src/result-share-data.ts'

function quickRound(){
  return {
    id:'q',engine:QUICK_ENGINE,title:'2026-12-13 라운드 1',date:'2026-12-13',revision:0,events:[],
    players:['민재','나영','지민','경민'].map((name,i)=>({name,id:'p'+i,handicap:0})),
    holes:[4,3,5].map((par,i)=>({par,si:i+1})),scores:[[3,4,4,4],[3,3,3,4],[5,6,5,5]],rules:defaults(),
    quick:{unit:1000,birdie:5000,near:5000,handicap:500,applied:false,nearest:{1:'p1'},autoPar:{},blocked:{}}
  }
}
function pointsRound(){
  const {quick,...round}=quickRound()
  round.engine=ENGINE
  round.players=round.players.slice(0,2)
  round.holes=Array.from({length:9},(_,i)=>({par:4,si:i+1}))
  round.scores=round.holes.map(()=>[4,5])
  return round
}

test('quick sharing uses KRW throughout, includes only applied adjustments, and honors the frozen report',()=>{
  const round=quickRound()
  const before=quickReport(round)
  const initial=resultShareText(round,before)
  assert.match(initial,/정산 반영 3\/3홀 · 간편 정산/)
  assert.match(initial,/경기 후 핸디캡 적용 전 · 1타당 500원/)
  assert.match(initial,/민재 · 11타 \(3\/3홀 입력\) · \+19,000원/)
  assert.doesNotMatch(initial,/ P|조정|환산/)
  round.quick.applied=true
  finalize(round)
  const frozen=structuredClone(round)
  const final=resultShareText(round,before)
  assert.match(final,/확정 결과/)
  assert.match(final,/경기 후 핸디캡 적용 후/)
  assert.match(final,/민재 · 11타 \(3\/3홀 입력\) · \+16,500원/)
  assert.match(final,/적용 전 \+19,000원 · 조정 -2,500원/)
  assert.match(final,/나영 · 13타 \(3\/3홀 입력\) · \+8,500원/)
  assert.match(final,/나영 → 민재: 2,000원/)
  assert.doesNotMatch(final,/ P|환산/)
  for(let i=0;i<4;i++){
    const pairs=opponentBalances(round.final.entries,i)
    assert.equal(pairs.reduce((sum,p)=>sum+p.points,0),round.final.totals[i])
  }
  const amended=correction(round)
  amended.quick.applied=false
  assert.match(resultShareText(amended,quickReport(amended)),/잠정 결과 · 정정판/)
  assert.deepEqual(round,frozen)
})

test('quick sharing separates all entered strokes from the contiguous settlement',()=>{
  const round=quickRound()
  round.scores[1][0]=null
  const text=resultShareText(round,quickReport(round))
  assert.match(text,/정산 반영 1\/3홀/)
  assert.match(text,/경기 종료 후 선택/)
  assert.match(text,/민재 · 8타 \(2\/3홀 입력\) · \+21,000원/)
  assert.match(text,/나영 · 13타 \(3\/3홀 입력\) · -7,000원/)
  assert.doesNotMatch(text,/적용 후|조정/)
})

test('sharing can independently omit names, course and date in both previews and downloads',()=>{
  const round=quickRound()
  const report=quickReport(round)
  assert.doesNotMatch(resultShareText(round,report,true,{includeDate:false}),/2026-12-13/)
  assert.doesNotMatch(resultShareFilename(round,'png',{includeDate:false}),/2026-12-13/)
  round.title='민재의 비공개 코스'
  const hide={includeDate:false,includeTitle:false}
  const text=resultShareText(round,report,false,hide)
  assert.doesNotMatch(text,/민재|나영|지민|경민|비공개|2026-12-13/)
  assert.match(text,/참가자 2 → 참가자 1/)
  assert.equal(resultShareFilename(round,'png',hide),'Notch-잠정.png')
  assert.match(resultShareText(round,report,false,{includeTitle:false}),/2026-12-13/)
})

test('a conceded match closing on hole 5 is distinct from zero entered scorecards',()=>{
  const round=pointsRound()
  round.rules.games=[{type:'match',id:'m',pair:[0,1],unit:7}]
  round.scores=round.holes.map(()=>[null,null])
  round.concessions={m:{1:0,2:0,3:0,4:0,5:0}}
  finalize(round)
  const text=resultShareText(round,round.final)
  assert.match(text,/매치 5번 홀 종료/)
  assert.match(text,/컨시드/)
  assert.doesNotMatch(text,/0\/9홀/)
  assert.match(text,/나영 → 민재: 7 P/)
})

test('point sharing disambiguates duplicate names and keeps the overall Stableford game number',()=>{
  const round=pointsRound()
  round.players[1].name='  민재 '
  round.rules.games.push({type:'stableford',id:'s',unit:0})
  assert.deepEqual(playerLabels(round),['1번 민재','2번 민재'])
  const text=resultShareText(round,calculate(round))
  assert.match(text,/2번 민재 → 1번 민재: 9 P/)
  assert.match(text,/스테이블포드 경기점수 · 게임 2/)
  assert.doesNotMatch(text,/스테이블포드 경기점수 · 게임 1/)
})

test('each match reports its own status when one has closed before scores were entered',()=>{
  const round=pointsRound()
  round.players=quickRound().players
  round.rules.games=[{type:'match',id:'m',pair:[0,1],unit:7},{type:'match',id:'q',pair:[2,3],unit:5}]
  round.scores=round.holes.map(()=>[null,null,null,null])
  round.concessions={m:{1:0,2:0,3:0,4:0,5:0}}
  const result=calculate(round)
  assert.equal(result.complete,false)
  const text=resultShareText(round,result)
  assert.match(text,/매치 5번 홀 종료/)
  assert.match(text,/매치 시작 전/)
  assert.doesNotMatch(text,/정산 반영 0\/9홀/)
})

test('an initial gap is pending, a later gap includes real zeroes and a completed tie stays zero',()=>{
  const r=quickRound()
  r.quick.nearest={}
  r.scores=[[null,null,null,null],[2,3,3,3],[5,5,5,5]]
  const pending=resultShareText(r,quickReport(r))
  assert.match(pending,/정산 반영 0\/3홀/)
  assert.match(pending,/1번 홀부터 비어 있는 타수를 입력하세요/)
  assert.match(pending,/민재 · 7타 \(2\/3홀 입력\) · 정산 대기/)
  assert.doesNotMatch(pending,/ · 0원|주고받을 금액이 없습니다|상대별 장부|받을 금액/)
  r.scores[0]=[4,4,4,4]
  r.scores[1][3]=null
  const partial=resultShareText(r,quickReport(r))
  assert.match(partial,/누적 순액은 1번 홀만 반영합니다. 2번 홀부터/)
  assert.match(partial,/민재 · 11타 \(3\/3홀 입력\) · 0원/)
  assert.match(partial,/주고받을 금액이 없습니다/)
  r.scores[1]=[3,3,3,3]
  r.scores[2][0]=null
  assert.match(resultShareText(r,quickReport(r)),/누적 순액은 1~2번 홀만 반영합니다. 3번 홀부터/)
  r.scores[2][0]=5
  finalize(r)
  const complete=resultShareText(r,r.final)
  assert.match(complete,/민재 · 12타 \(3\/3홀 입력\) · 0원/)
  assert.doesNotMatch(complete,/정산 대기|비어 있는 타수/)
})

test('a full match shows the true deciding hole, not later scores or concessions, even in a mixed round',()=>{
  for(const mixed of [false,true]){
    const r=pointsRound()
    const match={type:'match',id:'private-match',pair:[0,1],unit:10}
    r.rules.games=mixed?[...r.rules.games,match]:[match]
    r.scores=r.holes.map(()=>[5,4])
    r.concessions={'private-match':{1:0,2:0,3:0,4:0,5:0,6:1}}
    finalize(r)
    const snapshot=structuredClone(r)
    const text=resultShareText(r,r.final,false)
    assert.match(text,/매치 5번 홀 종료 · 참가자 1 5홀 차 승리 · 컨시드 승자 참가자 1\(1, 2, 3, 4, 5번 홀\)/)
    assert.doesNotMatch(text,/6번 홀|민재|나영|private-match|정산 대기/)
    assert.ok(text.includes('참가자 1 · 45타 (9/9홀 입력) · +'+(mixed?'1':'10')+' P'))
    if(mixed)assert.match(text,/게임 2 · 참가자 1 \/ 참가자 2 · 매치/)
    assert.deepEqual(r,snapshot)
  }
})

test('mixed partial settlement distinguishes an early match from its unposted points and the score gap',()=>{
  const r=pointsRound()
  r.rules.games.push({type:'match',id:'m',pair:[0,1],unit:10})
  r.scores=r.holes.map(()=>[5,4])
  r.scores[2]=[null,null]
  r.concessions={m:{1:0,2:0,3:0,4:0,5:0}}
  const text=resultShareText(r,calculate(r))
  assert.match(text,/정산 반영 2\/9홀/)
  assert.match(text,/매치 5번 홀 종료 · 민재 5홀 차 승리/)
  assert.match(text,/다른 게임 정산 대기. 3번 홀부터/)
  assert.match(text,/민재 → 나영: 2 P/)
  r.scores[0]=[null,null]
  const pending=resultShareText(r,calculate(r))
  assert.match(pending,/1번 홀부터/)
  assert.match(pending,/정산 대기/)
  assert.doesNotMatch(pending,/ · 0 P|주고받을 포인트가 없습니다/)
})

test('a match that is still open or tied lists only concessions reached so far, including both winners',()=>{
  const r=pointsRound()
  r.rules.games=[{type:'match',id:'m',pair:[0,1],unit:10}]
  r.scores=r.holes.map(()=>[4,4])
  r.scores[2]=[null,null]
  r.concessions={m:{1:0,2:1,4:0}}
  const open=resultShareText(r,calculate(r))
  assert.match(open,/매치 2번 홀 진행 중 · 동률 · 컨시드 승자 민재\(1번 홀\), 나영\(2번 홀\)/)
  assert.match(open,/3번 홀부터 매치의 타수나 컨시드 승자를 입력하세요/)
  assert.doesNotMatch(open,/4번 홀| · 0 P|주고받을 포인트가 없습니다/)
  r.scores[2]=[4,4]
  delete r.concessions.m[4]
  const tied=resultShareText(r,calculate(r))
  assert.match(tied,/매치 9번 홀 종료 · 무승부/)
  assert.match(tied,/주고받을 포인트가 없습니다/)
})

test('two Stableford score sets follow the same global game numbers as the multiplier target',()=>{
  const r=pointsRound()
  r.rules.games.push({type:'stableford',id:'s1',unit:0},{type:'stableford',id:'s2',unit:0})
  r.rules.factors=[{id:'double',trigger:'manual',targets:['s2'],basis:'gross',timing:'current',factor:2,holes:[1]}]
  const text=resultShareText(r,calculate(r))
  assert.match(text,/게임 3 스테이블포드 ×2/)
  assert.match(text,/스테이블포드 경기점수 · 게임 2\n민재: 18점\n나영: 9점/)
  assert.match(text,/스테이블포드 경기점수 · 게임 3\n민재: 20점\n나영: 10점/)
  assert.doesNotMatch(text,/스테이블포드 경기점수 · 게임 1/)
})
