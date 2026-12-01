import {parseBackup,validateBackup,type BackupRepairNotice,type Library} from './records.ts'

import {readLargeBackup} from './backup-reader.ts'

function check(current:()=>boolean){if(!current())throw new DOMException('선택이 취소되거나 바뀌었습니다.','AbortError')}
export async function readBackupSelection(file:Pick<File,'size'|'text'>&Partial<Pick<Blob,'stream'>>, _db:Library,current:()=>boolean,onRepair?:BackupRepairNotice){
  check(current)
  if(file.size>20_000_000&&typeof file.stream==='function'){
    const envelope=await readLargeBackup({stream:()=>file.stream!()},current)
    check(current)
    return validateBackup(envelope,onRepair)
  }
  const raw=await file.text()
  check(current)
  return parseBackup(raw,onRepair)
}
export async function readPhotoSelection<T extends Pick<File,'size'|'arrayBuffer'>>(files:T[],existingHashes:string[],current:()=>boolean,canPreview:(file:T)=>Promise<boolean>){
  check(current)
  const hashes=new Set(existingHashes),selected:{index:number,hash:string}[]=[]
  const unreadable:number[]=[]
  let duplicates=0
  for(const [index,file] of files.entries()){
    if(file.size>16*1024*1024)throw Error('사진당 16MB 이하, 최대 12장까지 선택하세요.')
    const bytes=await file.arrayBuffer()
    check(current)
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
    check(current)
    if(hashes.has(hash)){duplicates++;continue}
    const readable=await canPreview(file)
    check(current)
    if(!readable){unreadable.push(index);continue}
    if(hashes.size>=12)throw Error('사진당 16MB 이하, 최대 12장까지 선택하세요.')
    hashes.add(hash);selected.push({index,hash})
  }
  return {selected,duplicates,unreadable}
}
