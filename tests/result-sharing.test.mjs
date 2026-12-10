import test from 'node:test'
import assert from 'node:assert/strict'
import {calculate,defaults,ENGINE} from '../src/engine.ts'
import {finalize,correction} from '../src/records.ts'
import {resultShareText,resultShareFilename,opponentBalances,labeledReason,wrapShareLines} from '../src/result-share-data.ts'

function round(players=4,holes=9){
  return {id:'sharing',engine:ENGINE,title:'한빛 코스',date:'2026-12-10',environment:'screen',revision:0,events:[],
    players:Array.from({length:players},(_,seat)=>({id:'p'+seat,name:'참가 선수 '+(seat+1),handicap:0})),
    holes:Array.from({length:holes},(_,index)=>({par:4,si:index+1})),scores:Array.from({length:holes},(_,index)=>Array.from({length:players},(_,seat)=>index===0?4+seat:null)),rules:defaults()}
}

test('result sharing describes provisional score coverage, exact balances and rate without mutating the round',()=>{
  const source=round();source.rules.rate=100;const before=structuredClone(source),report=calculate(source)
  const text=resultShareText(source,report)
  assert.match(text,/잠정 결과/);assert.match(text,/정산 반영 1\/9홀/)
  assert.match(text,/참가 선수 1 · 4타 \(1\/9홀 입력\) · \+6 P · 환산 \+600/)
  assert.match(text,/참가 선수 4 → 참가 선수 1: 3 P/)
  assert.match(text,/실제 송금·지급 상태를 뜻하지 않습니다/)
  for(let seat=0;seat<4;seat++)assert.equal(opponentBalances(report.entries,seat).reduce((sum,item)=>sum+item.points,0),report.totals[seat])
  assert.deepEqual(source,before)
})

test('final and corrected shares keep frozen reports, anonymize all names, and do not expose IDs',()=>{
  const source=round(2,18);source.scores=source.scores.map(()=>[4,5]);finalize(source)
  const before=structuredClone(source),different=calculate({...source,scores:source.scores.map(()=>[5,4])})
  const text=resultShareText(source,different,false)
  assert.match(text,/확정 결과/);assert.match(text,/참가자 1 · 72타 \(18\/18홀 입력\) · \+18 P/)
  for(const player of source.players)assert.ok(!text.includes(player.name))
  assert.ok(!text.includes(source.id));assert.deepEqual(source,before)
  const amended=correction(source);amended.scores[0]=[6,4]
  assert.match(resultShareText(amended,calculate(amended)),/잠정 결과 · 정정판/)
  assert.match(resultShareFilename(amended,'png'),/잠정-정정\.png$/)
})

test('share separates stableford points, includes missing players and preserves zero values',()=>{
  const source=round(2);source.rules.games=[{id:'stable',type:'stableford',unit:0}]
  source.scores[0]=[3,4]
  const text=resultShareText(source,calculate(source))
  assert.match(text,/스테이블포드 경기점수 · 게임 1/)
  assert.match(text,/참가 선수 1: 3점/);assert.match(text,/참가 선수 2: 2점/)
  assert.match(text,/0 P/);assert.match(text,/주고받을 포인트가 없습니다/)
  source.scores=source.scores.map(()=>[null,null])
  assert.match(resultShareText(source,calculate(source)),/타수 미입력 \(0\/9홀 입력\)/)
})

test('shared image layout wraps 2/4/8 long Korean names and pair ledgers without discarding text',()=>{
  for(const players of [2,4,8])for(const holes of [9,18]){
    const source=round(players,holes)
    source.title='매우 긴 코스 이름 '.repeat(5)
    source.players.forEach((player,seat)=>{player.name='긴 한국어 이름 😀'.repeat(4)+seat})
    const text=resultShareText(source,calculate(source))
    const width=60,measure=value=>Array.from(value).length
    const lines=wrapShareLines(text,width,measure)
    assert.ok(lines.every(line=>measure(line)<=width))
    assert.equal(lines.join('').replaceAll('\n',''),text.replaceAll('\n',''))
    for(const player of source.players)assert.ok(text.includes(player.name))
  }
})

test('share filename neutralizes unsafe characters and labels only known stroke operands',()=>{
  const source=round();source.title='코스/../<svg>\n"*?'
  assert.ok(!/[<>:"/\\|?*\u0000-\u001f]/.test(resultShareFilename(source,'png')))
  assert.equal(labeledReason('타차 2 × 10 × 3',source.rules),'타차 2 × 기준 10 P × 배수 3')
  assert.equal(labeledReason('선수 전체 한도',source.rules),'선수 전체 한도')
  assert.equal(labeledReason('최종 총타 차이 × 0.5',source.rules),'최종 총타 차이 × 0.5')
})

test('long image paragraphs keep canvas font measurement work bounded',()=>{
  const text='긴 이름 '.repeat(200)
  let calls=0
  const lines=wrapShareLines(text,60,value=>{calls++;return Array.from(value).length})
  assert.equal(lines.join(''),text)
  assert.ok(lines.every(line=>Array.from(line).length<=60))
  assert.ok(calls<300,`font shaping called ${calls} times`)
})
