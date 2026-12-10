import type {Library} from './records.ts'

export type BackupActivityState={exportRequested?:string,restored?:string,exportFingerprint?:string}
const ordered=(value:unknown):unknown=>Array.isArray(value)?value.map(ordered):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b,'en')).map(([key,item])=>[key,ordered(item)])):value
// The storage revision changes on restore; it does not change exported records.
export function backupContent(db:Library){return JSON.stringify(ordered({version:db.version,rounds:db.rounds,presets:db.presets}))}
export async function backupFingerprint(db:Library){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(backupContent(db)))
  return Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('')
}
export function parseBackupActivity(raw:string|null):BackupActivityState{
  try{
    const value=JSON.parse(raw??'{}'),result:BackupActivityState={}
    for(const key of ['exportRequested','restored'] as const)if(typeof value?.[key]==='string'&&Number.isFinite(Date.parse(value[key])))result[key]=value[key]
    if(result.exportRequested&&typeof value?.exportFingerprint==='string'&&/^[a-f0-9]{64}$/.test(value.exportFingerprint))result.exportFingerprint=value.exportFingerprint
    return result
  }catch{return {}}
}
export function backupCoverage(activity:BackupActivityState,current?:string){
  if(!activity.exportRequested)return 'none'
  if(!activity.exportFingerprint||!current)return 'unknown'
  return activity.exportFingerprint===current?'current':'changed'
}
