import {useEffect,useState} from 'react'
import type {Saved} from './records'
import {archiveSet,homeArchiveKey} from './home-archive'

function readArchive(){
  try{return archiveSet(localStorage.getItem(homeArchiveKey))}
  catch{return new Set<string>()}
}

export function useHomeArchive(error:(message:string)=>void,notice:(message:string)=>void){
  const [archived,setArchived]=useState(readArchive)
  useEffect(()=>{
    const refresh=(e:StorageEvent)=>{if(e.key===homeArchiveKey||e.key===null)setArchived(readArchive())}
    addEventListener('storage',refresh)
    return ()=>removeEventListener('storage',refresh)
  },[])
  function archive(r:Saved){
    if(r.final)return
    const show=archived.has(r.id)
    if(!show&&!window.confirm('‘'+r.title+'’ 경기를 이 브라우저의 홈에서 숨길까요? 점수는 유지되며 라운드 기록에서 다시 표시할 수 있습니다.'))return
    try{
      const next=archiveSet(localStorage.getItem(homeArchiveKey))
      if(show)next.delete(r.id)
      else next.add(r.id)
      localStorage.setItem(homeArchiveKey,JSON.stringify([...next]))
      setArchived(next)
      error('')
      notice(show?'홈에 다시 표시했습니다.':'홈에서 보관했습니다. 라운드 기록에서 다시 표시할 수 있습니다.')
    }catch{error('이 브라우저에서 홈 표시 설정을 저장하지 못했습니다. 경기 기록은 유지됩니다.')}
  }
  function resetArchive(){
    setArchived(new Set())
    try{localStorage.removeItem(homeArchiveKey)}catch{error('기록은 복원했습니다. 이 브라우저의 홈 표시 설정을 확인하세요.')}
  }
  return {archived,archive,resetArchive}
}
