import type {Saved} from './records.ts'

// This is a per-browser home preference. Backups and frozen ledgers do not
// change when someone puts an unfinished scorecard away.
export const homeArchiveKey='notch-home-archive-v1'

export function archiveSet(raw:string|null):Set<string>{
  if(!raw)return new Set()
  try{
    const ids:unknown=JSON.parse(raw)
    if(Array.isArray(ids))return new Set(ids.filter((id):id is string=>typeof id==='string'&&id.length>0&&id.length<=200))
  }catch { /* Corrupt preferences cannot hide a scorecard. */ }
  return new Set()
}
// The backup screen shares the navigation shell. Corrupt local data may
// reach it before an emergency export, so only render plain string labels.
export function destinationTitle(round?:Saved){
  const title=round?.title
  return typeof title==='string'&&title.trim()?title:undefined
}
export function homeTargets(rounds:Saved[],archived:ReadonlySet<string>){
  let current:Saved|undefined,latest:Saved|undefined,resultRound:Saved|undefined
  for(let i=rounds.length-1;i>=0;i--){
    const r=rounds[i]
    if(!r.final&&archived.has(r.id))continue
    if(!current&&!r.final)current=r
    else latest??=r
    if(!resultRound&&(r.final||r.scores.some(row=>row.some(v=>v!==null))||
      Object.values(r.concessions??{}).some(entries=>Object.keys(entries).length>0)))resultRound=r
    if(current&&latest&&resultRound)break
  }
  return {current,latest,resultRound:resultRound??current}
}
