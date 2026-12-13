import {parseBackup,validateBackup,type BackupRepairNotice,type Library} from './records.ts'

import {backupDecoder,readLargeBackup} from './backup-reader.ts'
import {PHOTO_LIMITS,type PhotoSize} from './photo-limits.ts'

function check(current:()=>boolean){if(!current())throw new DOMException('선택이 취소되거나 바뀌었습니다.','AbortError')}
export async function readBackupSelection(file:Pick<File,'size'|'arrayBuffer'>&Partial<Pick<Blob,'stream'>>, _db:Library,current:()=>boolean,onRepair?:BackupRepairNotice){
  check(current)
  if(file.size>20_000_000&&typeof file.stream==='function'){
    const envelope=await readLargeBackup({stream:()=>file.stream!()},current)
    check(current)
    return validateBackup(envelope,onRepair)
  }
  const bytes=await file.arrayBuffer()
  check(current)
  const decode=backupDecoder()
  return parseBackup(decode(bytes),onRepair)
}
export async function readPhotoSelection<T extends Pick<File,'size'|'arrayBuffer'>>(files:T[],existingHashes:string[],current:()=>boolean,canPreview:(file:T)=>Promise<boolean>,budget:{bytes?:number,pixels?:number,dimensions?:(bytes:ArrayBuffer)=>PhotoSize}={}){
  check(current)
  const hashes=new Set(existingHashes),selected:{index:number,hash:string,pixels?:number}[]=[]
  const unreadable:number[]=[]
  let duplicates=0,totalBytes=budget.bytes??0,totalPixels=budget.pixels??0
  for(const [index,file] of files.entries()){
    if(file.size>PHOTO_LIMITS.fileBytes)throw Error('사진당 16MB 이하, 최대 12장까지 선택하세요.')
    const bytes=await file.arrayBuffer()
    check(current)
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
    check(current)
    if(hashes.has(hash)){duplicates++;continue}
    if(hashes.size>=PHOTO_LIMITS.count)throw Error('사진당 16MB 이하, 최대 12장까지 선택하세요.')
    if(totalBytes+file.size>PHOTO_LIMITS.totalBytes)throw Error('선택한 사진의 합계가 48MB를 넘습니다. 사진을 줄이거나 나누어 가져오세요.')
    let size:PhotoSize|undefined
    try{size=budget.dimensions?.(bytes)}catch(e){if((e as Error).name==='NotSupportedError'){unreadable.push(index);continue}throw e}
    const pixels=size?size.width*size.height:undefined
    if(pixels!==undefined&&totalPixels+pixels>PHOTO_LIMITS.totalPixels)throw Error('선택한 사진의 합계가 4,800만 화소를 넘습니다. 사진을 줄이거나 나누어 가져오세요.')
    const readable=await canPreview(file)
    check(current)
    if(!readable){unreadable.push(index);continue}
    totalBytes+=file.size;totalPixels+=pixels??0
    hashes.add(hash);selected.push({index,hash,...pixels===undefined?{}:{pixels}})
  }
  return {selected,duplicates,unreadable}
}
