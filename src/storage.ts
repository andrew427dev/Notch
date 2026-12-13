import {empty,forStorage,fromStorage,sameJson,type Library} from './records.ts'
let dbPromise:Promise<IDBDatabase>|undefined
function open(){
  if(!dbPromise)dbPromise=new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('golf-ledger',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('library')
    req.onsuccess=()=>{req.result.onversionchange=()=>{req.result.close();dbPromise=undefined};resolve(req.result)}
    req.onerror=()=>reject(req.error)
  }).catch(error=>{dbPromise=undefined;throw error})
  return dbPromise
}
export async function read():Promise<Library>{
  const db=await open()
  return new Promise((resolve,reject)=>{
    const req=db.transaction('library').objectStore('library').get('current')
    req.onsuccess=()=>resolve(fromStorage(req.result??empty()))
    req.onerror=()=>reject(req.error)
  })
}
export type RestorePoint={data:Library,createdAt:string}
function unpackPoint(point:RestorePoint|undefined){
  return point?.data?{...point,data:fromStorage(point.data)}:point
}
export async function readRestorePoint():Promise<RestorePoint|undefined>{
  const db=await open()
  return new Promise((resolve,reject)=>{const req=db.transaction('library').objectStore('library').get('before-restore');req.onsuccess=()=>resolve(unpackPoint(req.result));req.onerror=()=>reject(req.error)})
}
export type RestoreSnapshot={current:Library,point?:RestorePoint}
export type Checkpoint=boolean|RestoreSnapshot
export const restoreConflict='다른 탭에서 기록 또는 복원 전 보관본이 바뀌었습니다. 최신 내용을 확인하고 복원할 자료를 다시 선택하세요.'
// Both reads must observe the same committed replacement. Existing recovery
// copies have no persistent ID, so compare the complete point, including its
// timestamp and source records. A timestamp alone can collide.
export function sameRestoreSnapshot(a:RestoreSnapshot,b:RestoreSnapshot){
  return a.current.revision===b.current.revision&&sameJson(a.point,b.point)&&sameJson(a.current,b.current)
}
export async function readRestoreSnapshot():Promise<RestoreSnapshot>{
  const db=await open()
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('library'),store=tx.objectStore('library')
    const current=store.get('current'),point=store.get('before-restore')
    tx.oncomplete=()=>resolve({current:fromStorage(current.result??empty()),point:unpackPoint(point.result)})
    tx.onabort=()=>reject(tx.error??new Error('복원 전 기록을 확인할 수 없습니다. 백업 화면을 다시 열어 주세요.'))
  })
}
export async function write(expected:number,mutate:(draft:Library)=>unknown,checkpoint:Checkpoint=false):Promise<Library>{
  const db=await open()
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('library','readwrite'),store=tx.objectStore('library'),req=store.get('current')
    // When a preview is provided, use that exact pair even if the in-memory
    // library was refreshed by a focus event while this write was queued.
    const reviewed=typeof checkpoint==='object'?checkpoint:undefined
    const point=reviewed?store.get('before-restore'):undefined
    let draft:Library, cause:unknown
    function save(){
      try{
        draft=fromStorage(req.result??empty())
        if(reviewed){
          if(draft.revision!==expected||!sameRestoreSnapshot(reviewed,{current:draft,point:unpackPoint(point!.result)}))throw Error(restoreConflict)
        }else if(draft.revision!==expected)throw Error('다른 탭에서 기록이 바뀌었습니다. 최신 기록을 확인하고 다시 적용하세요.')
        // A replacement and its recovery copy either both commit or both abort.
        const previous=checkpoint?structuredClone(draft):undefined
        if(mutate(draft)===false)return
        if(previous)store.put({data:forStorage(previous),createdAt:new Date().toISOString()},'before-restore')
        draft.revision=expected+1;store.put(forStorage(draft),'current')
      }catch(e){cause=e;tx.abort()}
    }
    // IndexedDB dispatches requests in creation order, within the same transaction.
    if(point)point.onsuccess=save
    else req.onsuccess=save
    tx.oncomplete=()=>resolve(draft)
    // A request error may bubble before the transaction receives its abort reason.
    tx.onabort=()=>reject(cause??tx.error??new Error('기기에 기록을 저장하지 못했습니다. 입력한 내용을 확인하고 다시 시도하세요.'))
  })
}
export function download(name:string,data:string){
  const url=URL.createObjectURL(new Blob([data],{type:'application/json'}))
  const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
