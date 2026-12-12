import type {Saved} from './records.ts'
import {setScore} from './records.ts'
import {quickReport} from './quick-engine.ts'

export function scoreLabel(par:number,strokes:number) {
  if(strokes===1)return '홀인원'
  if(strokes===2*par)return '더블 파'
  const n=strokes-par
  return ['콘도르','알바트로스','이글','버디','파','보기','더블 보기','트리플 보기','쿼드러플 보기'][n+4]??(n>0?n+'오버파':-n+'언더파')
}
// A default E and an explicitly selected E both follow par. Only the latter
// counts as confirmed during a partial save. The marker lives in the draft only.
export type HoleDraft={par:number,nearest:string,values:string[],confirmedE?:number[]}

export function editQuickValue(d:HoleDraft,seat:number,value:string,unsaved:boolean):HoleDraft {
  const next={...d,values:d.values.map((v,i)=>i===seat?value:v)}
  const confirmed=(d.confirmedE??[]).filter(i=>i!==seat)
  if(unsaved&&value==='E')confirmed.push(seat)
  if(confirmed.length)next.confirmedE=confirmed
  else delete next.confirmedE
  return next
}

export function stepQuickValue(d:HoleDraft,seat:number,delta:1|-1):HoleDraft {
  const v=d.values[seat]
  if(!validValue(v))return d
  const strokes=(v==='E'?d.par:Number(v))+delta
  if(strokes<1||strokes>99)return d
  return editQuickValue(d,seat,String(strokes),false)
}

export function holeDraft(r:Saved,h:number):HoleDraft {
  const q=r.quick!
  return {par:r.holes[h].par,nearest:q.nearest[h]??'',values:r.scores[h].map((v,s)=>{
    const key=h+'-'+s
    return q.blocked[key]?'':v===null||q.autoPar[key]?'E':String(v)
  })}
}
export function validValue(value:string){
  return value==='E'||/^[1-9]\d?$/.test(value)
}

export function updateQuickPar(r:Saved,h:number,par:number){
  if(r.final||!r.quick||![3,4,5].includes(par)||!r.holes[h])throw Error('변경할 홀과 파를 확인하세요.')
  if(r.holes[h].par===par)return
  r.holes[h].par=par
  if(par!==3)delete r.quick.nearest[h]
  r.quick.applied=false
  r.revision++
  r.players.forEach((_,i)=>{
    const key=h+'-'+i
    if(r.quick!.autoPar[key]){
      setScore(r,h,i,par,'auto-par-change')
      r.quick!.autoPar[key]=true
    }
  })
}
// Apply a whole hole to a cloned preview or to the active IndexedDB transaction.
// A photo gap and an explicitly cleared field never get filled by an ordinary save.
export function saveQuickHole(r:Saved,h:number,draft:HoleDraft,skip=false){
  if(!r.quick||r.final||!r.scores[h]||draft.values.length!==r.players.length)throw Error('수정할 수 없는 라운드입니다.')
  const q=r.quick
  if(draft.values.some(s=>!validValue(s)&&!(skip&&s==='')))throw Error('비어 있는 타수를 입력하거나 E를 선택하세요.')
  updateQuickPar(r,h,draft.par)
  const nearest=draft.par===3?draft.nearest:''
  if(nearest!==(q.nearest[h]??'')){
    if(nearest)q.nearest[h]=nearest
    else delete q.nearest[h]
    r.revision++
  }
  draft.values.forEach((v,s)=>{
    const key=h+'-'+s
    // A formerly blocked field starts blank, so E there was always deliberate,
    // including session drafts from before confirmedE was introduced.
    const untouched=v==='E'&&r.scores[h][s]===null&&!q.blocked[key]&&!draft.confirmedE?.includes(s)
    if(skip&&(v===''||untouched)){
      setScore(r,h,s,null,'skipped')
      if(!q.blocked[key]){q.blocked[key]=true;r.revision++}
    }else{
      const auto=v==='E'
      const sameManual=!q.autoPar[key]&&r.scores[h][s]===draft.par
      setScore(r,h,s,auto?draft.par:Number(v),auto?'default-par':'manual')
      if(auto)q.autoPar[key]=true
      if(sameManual&&auto)r.revision++
    }
  })
}
export function previewQuick(r:Saved,h:number,draft:HoleDraft) {
  if(draft.values.some(v=>!validValue(v)))return null
  const copy=structuredClone(r)
  saveQuickHole(copy,h,draft)
  const report=quickReport(copy)
  const audit=report.audit[h]
  if(!audit)return null
  const entries=report.entries.filter(e=>e.hole===h+1&&e.game!=='after')
  const delta=r.players.map((_,i)=>entries.reduce((n,e)=>n+(e.to===i?e.points:e.from===i?-e.points:0),0))
  return {report,audit,delta,entries,applied:copy.quick!.applied}
}

export type QuickScope='hole'|'through'|'total'
// Keep the amount and the rows explaining it together. The final handicap
// belongs to the whole round, never to an individual hole or partial sum.
export function quickScope(preview:NonNullable<ReturnType<typeof previewQuick>>,scope:QuickScope){
  const {report,audit}=preview
  const entries=scope==='hole'?preview.entries:scope==='total'?report.entries:
    report.entries.filter(e=>e.hole<=audit.hole&&e.game!=='after')
  const amounts=report.totals.map(()=>0)
  for(const {from,to,points} of entries){
    amounts[from]-=points
    amounts[to]+=points
  }
  const label=scope==='hole'?audit.hole+'번 홀':scope==='through'?audit.hole+'번 홀까지':
    '정산된 '+report.through+'홀 전체'+(preview.applied?' · 핸디캡 적용 후':'')
  return {entries,amounts,label}
}
