import {sameJson,type Library,type Saved} from './records.ts'
import {storedRoundReport} from './range-recovery.ts'
import {matchSettlementPending,playerLabels,signedPoints,type RoundReport} from './result-share-data.ts'
import {correctionTips,roundFamilies} from './statistics.ts'
import {priceFields} from './quick-rates.ts'

// Never use just a revision: a restored backup can reuse both the ID and revision.
// A newly created correction is a separate round and leaves its parent untouched.
export function shareVersion(db:Library,id:string):ShareVersion|undefined{
  const family=roundFamilies(db.rounds).find(group=>group.some(round=>round.id===id))
  if(!family)return
  const index=family.findIndex(round=>round.id===id)
  const tips=correctionTips(family)
  // Storage order identifies descendants only when the history is linear.
  // Keep every comparison card in the snapshot, including non-current tips.
  if(tips.length>1)return {round:family[index],newer:[],branches:tips,original:family.at(-1)}
  return {round:family[index],newer:family.slice(0,index),branches:[]}
}
export type ShareVersion={round:Saved,newer:Saved[],branches:Saved[],original?:Saved}
export const needsShareReview=(v:ShareVersion)=>v.branches.length>0||v.newer.length>0

export function shareBalances(round:Saved,report:RoundReport,includeNames:boolean){
  const names=includeNames?playerLabels(round):round.players.map((_,i)=>'참가자 '+(i+1))
  const result=round.final??report
  const pending=round.quick?result.through===0:!!matchSettlementPending(round,result)&&!result.entries.length
  return names.map((name,i)=>{
    if(pending)return name+' 정산 대기'
    const converted=!round.quick&&round.rules.rate!==1?' (환산 '+signedPoints(result.converted[i])+')':''
    return name+' '+signedPoints(result.totals[i])+(round.quick?'원':' P')+converted
  })
}

// Compare every option to the same original. Never expose a title, date, raw
// identifier, player name or untrusted event text in this neutral summary.
export function shareDifferences(original:Saved,round:Saved){
  const lines:string[]=[]
  const q=round.quick,prev=original.quick
  if(q&&prev){
    for(const [key,label] of priceFields){
      if(q[key]!==prev[key])lines.push(label+' '+prev[key].toLocaleString('ko-KR')+'원 → '+q[key].toLocaleString('ko-KR')+'원')
    }
    if(q.applied!==prev.applied)lines.push('경기 후 핸디캡 '+(q.applied?'적용':'해제'))
    if(!sameJson(q.nearest,prev.nearest))lines.push('니어리스트 변경')
  }
  const holes=round.scores.flatMap((row,i)=>sameJson(row,original.scores[i])?[]:[i+1])
  if(holes.length)lines.push('타수 변경 · '+holes.join(', ')+'번 홀')
  if(round.title!==original.title)lines.push('코스명 변경')
  if(!sameJson(round.holes,original.holes))lines.push('코스 설정 변경')
  if(!sameJson(round.players,original.players))lines.push('선수 정보 변경')
  const rate=round.rules.rate
  if(rate!==original.rules.rate)lines.push('환산 기준 1 P × '+original.rules.rate.toLocaleString('ko-KR')+' → '+rate.toLocaleString('ko-KR'))
  if(!sameJson(round.rules,{...original.rules,rate}))lines.push('정산 규칙 변경')
  if(!sameJson(round.concessions,original.concessions))lines.push('컨시드 변경')
  return lines
}

// Never infer a match between seats in different versions, correction branches,
// incomplete ledgers or replacement backups that reuse a revision.
export function shareAmountChanges(before:Saved|undefined,after:Saved,report:RoundReport,includeNames:boolean){
  if(!before||before.final||after.final||before.previous||after.previous||
    before.id!==after.id||before.revision>=after.revision||before.engine!==after.engine||
    before.title!==after.title||before.date!==after.date||before.environment!==after.environment||
    !!before.quick!==!!after.quick||!sameJson(before.players,after.players)||
    !sameJson(before.holes,after.holes)||!sameJson(before.rules,after.rules)||
    !report.complete||report.through!==after.holes.length)return
  const earlier=storedRoundReport(before)
  if(!earlier?.complete||earlier.through!==report.through||sameJson(earlier.totals,report.totals))return
  const names=includeNames?playerLabels(after):after.players.map((_,i)=>'참가자 '+(i+1))
  const unit=after.quick?'원':' P'
  return names.map((name,i)=>({name,before:signedPoints(earlier.totals[i])+unit,after:signedPoints(report.totals[i])+unit}))
}

// This signal is only a hint. No player, course or settlement data leaves IDB.
export const resultSignal='notch-result-changed'
export function announceResultChange(){
  try{localStorage.setItem(resultSignal,crypto.randomUUID())}
  catch{ /* Storage may be disabled. Every share action still checks IndexedDB. */ }
}
