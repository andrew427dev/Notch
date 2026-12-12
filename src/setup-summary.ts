import type {Factor, Game, Rules} from './engine.ts'
import {games} from './game-labels.ts'

const value=(n:number)=>Number.isFinite(n)?n.toLocaleString('ko-KR'):'확인 필요'

// Only active rules constrain the course. Disabled controls retain their last
// values in a preset and must not cause a 9-hole draft to expand.
export function eighteenReason(r:Rules):string{
  if(r.games.some(g=>g.type==='nassau'))return '나소'
  if(r.after.mode==='front')return '전후반 후핸디'
  if(r.after.mode==='fixed'&&r.after.start>9)return `${r.after.start}번 홀부터 적용하는 후핸디`
  for(const f of r.factors){
    const back=f.trigger==='manual'&&f.holes?.find(h=>h>9)
    if(back)return `${back}번 홀 지정 배판`
  }
  return ''
}

export function gameLabel(r:Rules,g:Game,names:readonly string[]=[]){
  const index=r.games.findIndex(item=>item.id===g.id)
  const title=(r.games.length>1?`게임 ${index+1} · `:'')+games[g.type]
  const pair=(g.type==='match'||g.type==='nassau')&&g.pair
    ?' · '+g.pair.map(i=>names[i]||(!Number.isInteger(i)||i<0||i>7?'선수 확인 필요':`${i+1}번 선수`)).join(' 대 '):''
  const amount=g.type==='stableford'?'':g.type==='nassau'
    ?` · ${g.mode==='match'?'홀 승차':'타수 합'} · 전반/후반/전체 ${g.segments?.map(value).join('/')??'확인 필요'} P`
    :` · ${value(g.unit)} P`
  return title+pair+amount
}

// Keep target labels compact. Their numbers refer to the complete game list,
// even if the target filter includes only one of two identically named games.
function targetLabel(r:Rules,g:Game){
  if(r.games.length===1)return games[g.type]
  const price=g.type==='nassau'||g.type==='stableford'?'':`(${value(g.unit)} P)`
  return `게임 ${r.games.indexOf(g)+1} ${games[g.type]}${price}`
}

export function factorSummary(r:Rules,f:Factor){
  const condition={lowTie:'공동 최저타',allTie:'전원 동타',threeTie:'같은 타수 3명 이상',birdie:'버디 이하',double:'더블보기 이상',triple:'트리플보기 이상',manual:`지정 홀 ${f.holes?.join(', ')??''}`}[f.trigger]
  const targets=r.games.filter(g=>f.targets?f.targets.includes(g.id):g.type==='stroke'||g.type==='skins')
  const label=targets.map(g=>targetLabel(r,g)).join(', ')||'대상 없음'
  return `${condition} · ${f.basis==='net'?'보정 타수':'총타'} 기준 → ${f.timing==='next'?'다음':'현재'} 홀 ${label} ×${value(f.factor)}`
}

export function bonusTargetSummary(r:Rules,engine=''){
  // Old ledgers applied the shared factor, not a selected game's multiplier.
  if(engine.startsWith('1.')||(engine==='2.0.0'&&r.bonus.targets===undefined)){
    return '보너스 1회 처리 · 공통 배수 '+(r.bonus.scale?'적용':'미적용')
  }
  const selected=r.games.filter(g=>!r.bonus.targets||r.bonus.targets.includes(g.id))
  if(!selected.length)return '보너스 대상 없음 · 지급 안 함'
  const owner=selected.length>1?targetLabel(r,selected[0])+'에서 ':''
  return `보너스 대상 ${selected.map(g=>targetLabel(r,g)).join(', ')} · ${owner}1회 처리 · 배수 ${r.bonus.scale?'적용':'미적용'}`
}

// Keep effective advanced rules visible even when their editing controls are closed.
export function activeRuleNotes(r:Rules,engine=''):string[]{
  const notes:string[]=[]
  if(r.after.mode!=='off')notes.push(r.after.mode==='fixed'?`${r.after.start}홀부터 후핸디 · 자리별 ${r.after.bySeat.map(value).join(' / ')||'0'}타`:r.after.mode==='front'?`전반 차이 ${value(r.after.percent)}% 후반 배정 · 최대 ${value(r.after.cap)}타`:`최종 타차당 ${value(r.after.totalRate??1)} P 반환`)
  for(const f of r.factors)notes.push(factorSummary(r,engine.startsWith('1.')?{...f,targets:undefined}:f))
  if(r.factors.length)notes.push(`배수 ${r.combine==='max'?'최댓값':'곱하기'} · 최대 ${value(r.maxFactor)}배`)
  if(r.bonus.birdie!==0||r.bonus.eagle!==0||r.bonus.better!==0){
    const amounts=[['버디',r.bonus.birdie],['이글',r.bonus.eagle],['알바트로스 이하',r.bonus.better]] as const
    const active=amounts.filter(([,n])=>n!==0).map(([name,n])=>name+' '+value(n)+' P').join(' · ')
    notes.push(`${active} · ${r.bonus.basis==='net'?'보정 타수':'총타'} 기준 · ${bonusTargetSummary(r,engine)}`)
  }
  if(r.games.some(g=>g.type==='skins'))notes.push(`스킨스 동점 ${{carry:'이월',void:'소멸',split:'분배'}[r.tie]} · 마지막 홀 ${{void:'소멸',split:'분배'}[r.last]}`)
  for(const [key,label] of [['holeCap','선수쌍 홀'],['roundCap','선수쌍 라운드'],['playerCap','선수 전체']] as const)if(r[key]!=null)notes.push(`${label} 한도 ${value(r[key]!)} P`)
  if(r.rate!==1)notes.push(`1 P당 환산값 ${value(r.rate)}`)
  return notes
}

export function gameSummary(r:Rules,names:readonly string[]=[]){
  return r.games.map(g=>gameLabel(r,g,names)).join(' + ')
}
