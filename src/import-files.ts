import {mergeBackup,parseBackup,type Library} from './records.ts'

function check(current:()=>boolean){if(!current())throw new DOMException('선택이 취소되거나 바뀌었습니다.','AbortError')}
export async function readBackupSelection(file:Pick<File,'size'|'text'>,db:Library,current:()=>boolean){
  check(current)
  if(file.size>20_000_000)throw Error('20MB 이하 백업 파일을 선택하세요.')
  const raw=await file.text()
  check(current)
  const data=parseBackup(raw);mergeBackup(db,data)
  return data
}
export async function readPhotoSelection(files:Pick<File,'size'|'arrayBuffer'>[],existingHashes:string[],current:()=>boolean){
  check(current)
  const hashes=new Set(existingHashes),selected:{index:number,hash:string}[]=[]
  let duplicates=0
  for(const [index,file] of files.entries()){
    if(file.size>16*1024*1024)throw Error('사진당 16MB 이하, 최대 12장까지 선택하세요.')
    const bytes=await file.arrayBuffer()
    check(current)
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
    check(current)
    if(hashes.has(hash)){duplicates++;continue}
    if(hashes.size>=12)throw Error('사진당 16MB 이하, 최대 12장까지 선택하세요.')
    hashes.add(hash);selected.push({index,hash})
  }
  return {selected,duplicates}
}
