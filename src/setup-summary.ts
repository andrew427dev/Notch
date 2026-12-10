import type {Rules} from './engine.ts'
import {games} from './game-labels.ts'

const value=(n:number)=>Number.isFinite(n)?n.toLocaleString('ko-KR'):'확인 필요'

// Keep effective advanced rules visible even when their editing controls are closed.
export function activeRuleNotes(r:Rules):string[]{
  const notes:string[]=[]
  if(r.after.mode!=='off')notes.push(r.after.mode==='fixed'?`${r.after.start}홀부터 후핸디 · 자리별 ${r.after.bySeat.map(value).join(' / ')||'0'}타`:r.after.mode==='front'?`전반 차이 ${value(r.after.percent)}% 후반 배정 · 최대 ${value(r.after.cap)}타`:`최종 타차당 ${value(r.after.totalRate??1)} P 반환`)
  for(const f of r.factors){
    const condition={lowTie:'공동 최저타',allTie:'전원 동타',threeTie:'같은 타수 3명',birdie:'버디 이하',double:'더블보기 이상',triple:'트리플보기 이상',manual:`지정 홀 ${f.holes?.join(', ')??''}`}[f.trigger]
    const target=r.games.filter(g=>f.targets?f.targets.includes(g.id):g.type==='stroke'||g.type==='skins').map(g=>games[g.type]).join('·')||'대상 없음'
    notes.push(`${condition} · ${f.basis==='net'?'보정 타수':'총타'} 기준 → ${f.timing==='next'?'다음':'현재'} 홀 ${target} ×${value(f.factor)}`)
  }
  if(r.factors.length)notes.push(`배수 ${r.combine==='max'?'최댓값':'곱하기'} · 최대 ${value(r.maxFactor)}배`)
  if(r.bonus.birdie!==0||r.bonus.eagle!==0||r.bonus.better!==0){
    const target=r.games.filter(g=>!r.bonus.targets||r.bonus.targets.includes(g.id)).map(g=>games[g.type]).join('·')||'대상 없음'
    notes.push(`버디 ${value(r.bonus.birdie)} · 이글 ${value(r.bonus.eagle)} · 알바트로스 이하 ${value(r.bonus.better)} P 보너스 · ${r.bonus.basis==='net'?'보정 타수':'총타'} · ${target}${r.bonus.scale?' · 배수 적용':''}`)
  }
  if(r.games.some(g=>g.type==='skins'))notes.push(`스킨스 동점 ${{carry:'이월',void:'소멸',split:'분배'}[r.tie]} · 마지막 홀 ${{void:'소멸',split:'분배'}[r.last]}`)
  for(const [key,label] of [['holeCap','선수쌍 홀'],['roundCap','선수쌍 라운드'],['playerCap','선수 전체']] as const)if(r[key]!=null)notes.push(`${label} 한도 ${value(r[key]!)} P`)
  if(r.rate!==1)notes.push(`1 P당 환산값 ${value(r.rate)}`)
  return notes
}

export function gameSummary(r:Rules){
  return r.games.map(g=>games[g.type]+(g.type==='stableford'?'':g.type==='nassau'?` · 전반/후반/전체 ${g.segments?.map(value).join('/')} P`:` · ${value(g.unit)} P`)).join(' + ')
}
