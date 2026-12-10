import {useEffect,useState} from 'react'
import type {Library} from './records'
import {read as readLibrary} from './storage'
import {backupCoverage,backupFingerprint,parseBackupActivity,type BackupActivityState} from './backup-state'
const key='notch:backup-activity',event='notch-backup-activity'
function read():BackupActivityState{try{return parseBackupActivity(localStorage.getItem(key))}catch{return {}}}
export async function recordBackupActivity(kind:'exportRequested'|'restored',db?:Library){
  const requestedAt=new Date().toISOString()
  let fingerprint:string|undefined
  if(kind==='exportRequested'&&db)try{fingerprint=await backupFingerprint(db)}catch{/* The request remains visible even if hashing is unavailable. */}
  try{
    const previous=read()
    // A slower old request must not replace a newer request from another tab.
    const previousTime=previous[kind]
    if(previousTime&&previousTime>requestedAt)return
    const next={...previous,[kind]:requestedAt}
    if(kind==='exportRequested')next.exportFingerprint=fingerprint
    localStorage.setItem(key,JSON.stringify(next));dispatchEvent(new Event(event))
  }catch{/* Informational metadata must never block export or restore. */}
}
export function BackupActivity({db}:{db:Library}){
  const [activity,setActivity]=useState(read),[fingerprint,setFingerprint]=useState<string>()
  useEffect(()=>{
    let generation=0
    const update=()=>{
      const selected=++generation;setActivity(read());setFingerprint(undefined)
      // Compare the same persisted source used by export, including another tab.
      void readLibrary().then(backupFingerprint).then(value=>{if(selected===generation)setFingerprint(value)}).catch(()=>{})
    }
    update();addEventListener(event,update);addEventListener('storage',update);addEventListener('focus',update);document.addEventListener('visibilitychange',update)
    return()=>{generation++;removeEventListener(event,update);removeEventListener('storage',update);removeEventListener('focus',update);document.removeEventListener('visibilitychange',update)}
  },[db])
  const coverage=backupCoverage(activity,fingerprint)
  return <div className="backup-activity"><p>마지막 내보내기 요청 · {activity.exportRequested?new Date(activity.exportRequested).toLocaleString('ko-KR'):'이 브라우저에 기록 없음'}</p><p role="status">{coverage==='changed'?'내보내기 이후 기록이 변경됐습니다. 다시 백업하세요.':coverage==='current'?'현재 기록은 마지막 내보내기 요청 내용과 같습니다.':coverage==='none'?'아직 내보내기를 요청하지 않았습니다.':'마지막 내보내기 내용과 비교할 수 없습니다. 필요하면 다시 백업하세요.'}</p><p>마지막 복원 완료 · {activity.restored?new Date(activity.restored).toLocaleString('ko-KR'):'이 브라우저에 기록 없음'}</p><small>내보내기는 다운로드 요청 시각입니다. 실제 파일 저장 여부는 다운로드 목록에서 확인하세요. 이 활동 표시는 백업 파일에 포함되지 않습니다.</small></div>
}
