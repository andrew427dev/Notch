import {useEffect,type RefObject} from 'react'

export type Screen='home'|'setup'|'builder'|'presets'|'live'|'result'|'history'|'backup'|'photo'|'stats'|'help'
type Position={y:number,focus?:string}
type NavigationEvents={
  routeRef:RefObject<string>
  approvedHash:RefObject<string|undefined>
  trail:RefObject<(Position&{route:string})[]>
  returnPosition:RefObject<Position|undefined>
  guardRef:RefObject<()=>Promise<boolean>>
  navRef:RefObject<(screen:Screen,id?:string)=>void>
  photoDirty:RefObject<boolean>
  courseDirty:RefObject<boolean>
  ruleSaveLock:RefObject<boolean>
  draftStorageFailed:RefObject<{setup:boolean,rule:boolean}>
  advanceLock:RefObject<boolean>
  onRouteChange:()=>void
  setRoute:(route:string)=>void
  error:(message:string)=>void
  notice:(message:string)=>void
}

// These are App's existing mutable refs, not snapshots of their current values.
// Navigation policy and score-transition timing remain beside App's DOM locks.
export function useNavigationEvents({routeRef,approvedHash,trail,returnPosition,guardRef,navRef,photoDirty,courseDirty,ruleSaveLock,draftStorageFailed,advanceLock,onRouteChange,setRoute,error,notice}:NavigationEvents){
  useEffect(()=>{
    const hash=async()=>{const next=location.hash,old=routeRef.current
      if(next===old)return
      if(approvedHash.current===next)approvedHash.current=undefined
      else if(!await guardRef.current()){history.replaceState(null,'',old||'#/home');return}
      else if(trail.current.at(-1)?.route===next){const entry=trail.current.pop()!;returnPosition.current={y:entry.y,focus:entry.focus}}
      else trail.current.push({route:old,y:0})
      onRouteChange()
      routeRef.current=next;setRoute(next);error('');notice('')
    }
    const links=(event:MouseEvent)=>{const a=(event.target as Element).closest?.('a[href^="#/"]');if(!a||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();const [s,id]=a.getAttribute('href')!.slice(2).split('/');navRef.current(s as Screen,id)}
    const unload=(event:BeforeUnloadEvent)=>{if(photoDirty.current||courseDirty.current||ruleSaveLock.current||Object.values(draftStorageFailed.current).some(Boolean)||advanceLock.current||document.querySelector('[data-score-input][data-dirty],[data-rule-draft][data-dirty], dialog.qr-rates[open][data-dirty="true"]')){event.preventDefault();event.returnValue=''}}
    addEventListener('hashchange',hash);document.addEventListener('click',links);addEventListener('beforeunload',unload)
    if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>notice('오프라인 사용을 준비하지 못했습니다. 설치·도움말에서 연결 상태를 확인하세요.'))
    return()=>{removeEventListener('hashchange',hash);document.removeEventListener('click',links);removeEventListener('beforeunload',unload)}
  },[])
}
