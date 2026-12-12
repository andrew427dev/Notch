import type {Saved} from './records.ts'
import {setScore} from './records.ts'
import {quickReport} from './quick-engine.ts'

export function scoreLabel(par:number,strokes:number) {
  if(strokes===1)return '홀인원'
  if(strokes===2*par)return '더블 파'
  const n=strokes-par
  return ['콘도르','알바트로스','이글','버디','파','보기','더블 보기','트리플 보기','쿼드러플 보기'][n+4]??(n>0?n+'오버파':-n+'언더파')
}
export type HoleDraft={par:number,nearest:string,values:string[]}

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
    if(skip&&(v===''||(v==='E'&&r.scores[h][s]===null))){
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
  return {report,audit,delta,entries}
}
