import type {Rules} from './engine.ts'
import type {Saved} from './records.ts'

import {games as names} from './game-labels.ts'
export function nextPlayerName(players:Pick<Saved['players'][number],'name'>[]){const used=new Set(players.map(p=>p.name));let n=1;while(used.has('선수 '+n))n++;return '선수 '+n}
export function scoreSubtotal(scores:Saved['scores'],seat:number){const entered=scores.flatMap(row=>row[seat]===null?[]:[row[seat]]);return entered.length?entered.reduce((a,b)=>a+b,0):null}
export function removeSetupPlayer<T extends Pick<Saved,'players'|'scores'|'rules'|'preset'>>(draft:T,seat:number):T{
 if(draft.players.length<=2||!draft.players[seat])throw Error('선수는 2명 이상이어야 합니다.')
 if(draft.rules.games.some(g=>g.pair?.includes(seat)))throw Error('대결에 지정된 선수입니다. 룰 편집에서 대결 선수를 먼저 바꾸세요.')
 const next=structuredClone(draft);next.players.splice(seat,1);next.scores.forEach(row=>row.splice(seat,1))
 next.rules.games.forEach(g=>{if(g.pair)g.pair=g.pair.map(s=>s>seat?s-1:s) as [number,number]})
 next.rules.after.bySeat.splice(seat,1);delete next.preset;return next
}
export function ruleSummary(r:Rules){
 const target=(ids:string[]|undefined,base=r.games)=>base.filter(g=>!ids||ids.includes(g.id)).map(g=>names[g.type]).join(' · ')||'없음'
 const owner=r.games.find(g=>!r.bonus.targets||r.bonus.targets.includes(g.id))
 const after=r.after.mode==='off'?'후핸디 없음':r.after.mode==='fixed'?`${r.after.start}홀부터 자리별 ${r.after.bySeat.join(' / ')||0}타 차감`:r.after.mode==='front'?`전반 차이 ${r.after.percent}%를 후반 배정 · 최대 ${r.after.cap}타`:`최종 총타 차이 × ${r.after.totalRate} P 반환`
 return [r.basis==='net'?'Net 기준 · 플레이 핸디 차감':'Gross 기준 · 플레이 핸디 차감 없음',after,
 ...r.factors.map(f=>`${{lowTie:'공동 최저',allTie:'전원 동타',threeTie:'3명 이상 동타',birdie:'버디 이하',double:'더블보기 이상',triple:'트리플보기 이상',manual:`지정 홀 ${f.holes?.join(', ')}`}[f.trigger]} · ${f.basis==='net'?'보정 타수':'총타'} → ${f.timing==='next'?'다음':'현재'} 홀 ${target(f.targets,f.targets?r.games:r.games.filter(g=>['stroke','skins'].includes(g.type)))} ×${f.factor}`),
 `중복 배수 ${r.combine==='max'?'최댓값':'곱하기'} · 최대 ${r.maxFactor}배`,
 `버디 ${r.bonus.birdie} / 이글 ${r.bonus.eagle} / 알바트로스 이하 ${r.bonus.better} P · ${r.bonus.basis==='gross'?'총타':'보정 타수'} 판정`,
 `보너스 대상 ${target(r.bonus.targets)} · 첫 대상 ${owner?names[owner.type]:'없음'}에서 1회 처리 · 게임별로 중복 지급하지 않습니다. 배수 ${r.bonus.scale?'적용':'미적용'}`,
 ...(r.games.some(g=>g.type==='skins')?[`스킨스 동점 ${{carry:'이월',void:'소멸',split:'분배'}[r.tie]} · 마지막 홀 ${{void:'소멸',split:'분배'}[r.last]}`]:[]),
 `선수쌍 홀 한도 ${r.holeCap===null?'없음':r.holeCap+' P'} · 선수쌍 라운드 한도 ${r.roundCap===null?'없음':r.roundCap+' P'}`,
 `선수 전체 순포인트 한도 ${r.playerCap==null?'없음':r.playerCap+' P'} · 1 P당 환산값 ${r.rate}`]
}
export function photoImpact(round:Pick<Saved,'scores'|'holes'>,values:Record<string,string>,pars:Map<number,Set<number>>,usePars:boolean){
 const cells=Object.entries(values).flatMap(([key,value])=>{if(!/^[1-9]\d?$/.test(value))return [];const [hole,seat]=key.split('-').map(Number);const before=round.scores[hole]?.[seat];return before===undefined?[]:[{key,hole,seat,before,after:+value}]})
 const parChanges=[...pars].flatMap(([hole,options])=>{const after=[...options][0],before=round.holes[hole]?.par;return usePars&&options.size===1&&before!==undefined&&before!==after?[{hole,before,after}]:[]})
 return {cells,parChanges,added:cells.filter(c=>c.before===null).length,changed:cells.filter(c=>c.before!==null&&c.before!==c.after).length,unchanged:cells.filter(c=>c.before===c.after).length}
}
