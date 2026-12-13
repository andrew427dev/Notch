import {sameJson,type Library,type Saved} from './records.ts'
import {storedRoundReport} from './range-recovery.ts'
import {playerLabels,signedPoints,type RoundReport} from './result-share-data.ts'
import {roundFamilies} from './statistics.ts'

// Never use just a revision: a restored backup can reuse both the ID and revision.
// A newly created correction is a separate round and leaves its parent untouched.
export function shareVersion(db:Library,id:string){
  const family=roundFamilies(db.rounds).find(group=>group.some(round=>round.id===id))
  if(!family)return
  const index=family.findIndex(round=>round.id===id)
  return {round:family[index],newer:family.slice(0,index)}
}
export type ShareVersion={round:Saved,newer:Saved[]}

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
