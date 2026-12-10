import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults} from '../src/engine.ts'
import {activeRuleNotes,gameSummary} from '../src/setup-summary.ts'

test('setup summary exposes every effective advanced rule including a zero cap',()=>{
  const rules=defaults();rules.holeCap=0;rules.roundCap=200;rules.playerCap=300;rules.rate=100
  rules.after={...rules.after,mode:'fixed',start:2,bySeat:[1,0]}
  rules.factors=[{id:'factor',trigger:'birdie',basis:'net',timing:'next',factor:2}]
  rules.bonus.birdie=10;rules.bonus.scale=true
  const before=structuredClone(rules),text=activeRuleNotes(rules).join('\n')
  for(const pattern of [/2홀부터 후핸디/,/다음 홀 스트로크 ×2/,/보정 타수 기준/,/최대 8배/,/버디 10/,/배수 적용/,/선수쌍 홀 한도 0 P/,/선수쌍 라운드 한도 200/,/선수 전체 한도 300/,/환산값 100/])assert.match(text,pattern)
  assert.deepEqual(rules,before)
})

test('summary omits inactive advanced controls and identifies special game amounts',()=>{
  const rules=defaults();assert.deepEqual(activeRuleNotes(rules),[])
  assert.equal(gameSummary(rules),'스트로크 · 1 P')
  rules.games=[{id:'s',type:'skins',unit:5},{id:'n',type:'nassau',unit:1,pair:[0,1],segments:[3,4,5],mode:'stroke'},{id:'f',type:'stableford',unit:1}]
  assert.match(activeRuleNotes(rules).join(' '),/스킨스 동점 이월 · 마지막 홀 소멸/)
  assert.match(gameSummary(rules),/전반\/후반\/전체 3\/4\/5 P/)
  assert.match(gameSummary(rules),/스테이블포드$/)
  rules.rate=NaN;assert.match(activeRuleNotes(rules).join(' '),/환산값 확인 필요/)
})
