import {empty, type Library} from './records'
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
    req.onsuccess=()=>resolve(req.result??empty())
    req.onerror=()=>reject(req.error)
  })
}
export type RestorePoint={data:Library,createdAt:string}
export async function readRestorePoint():Promise<RestorePoint|undefined>{
  const db=await open()
  return new Promise((resolve,reject)=>{const req=db.transaction('library').objectStore('library').get('before-restore');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})
}
export async function write(expected:number,mutate:(draft:Library)=>unknown,checkpoint=false):Promise<Library>{
  const db=await open()
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('library','readwrite'),store=tx.objectStore('library'),req=store.get('current')
    let draft:Library, cause:unknown
    req.onsuccess=()=>{
      try{
        draft=req.result??empty()
        if(draft.revision!==expected)throw Error('다른 탭에서 기록이 바뀌었습니다. 최신 기록을 확인하고 다시 적용하세요.')
        // A replacement and its recovery copy either both commit or both abort.
        const previous=checkpoint?structuredClone(draft):undefined
        if(mutate(draft)===false)return
        if(previous)store.put({data:previous,createdAt:new Date().toISOString()},'before-restore')
        draft.revision=expected+1;store.put(draft,'current')
      }catch(e){cause=e;tx.abort()}
    }
    tx.oncomplete=()=>resolve(draft)
    // A request error may bubble before the transaction receives its abort reason.
    tx.onabort=()=>reject(cause??tx.error??new Error('기기에 기록을 저장하지 못했습니다. 입력한 내용을 확인하고 다시 시도하세요.'))
  })
}
export function download(name:string,data:string){
  const url=URL.createObjectURL(new Blob([data],{type:'application/json'}))
  const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
